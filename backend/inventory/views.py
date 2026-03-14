from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum, Avg, Count, Q
from django.utils import timezone
from datetime import timedelta, date
import json
import base64
import statistics

from rest_framework import viewsets, status, generics
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import (
    Warehouse, Location, ProductCategory, Product, StockLevel,
    StockMove, Receipt, ReceiptLine, DeliveryOrder, DeliveryLine,
    InternalTransfer, TransferLine, StockAdjustment, AdjustmentLine, PulseAlert
)
from .serializers import (
    UserSerializer, RegisterSerializer,
    WarehouseSerializer, LocationSerializer, ProductCategorySerializer,
    ProductSerializer, StockLevelSerializer, StockMoveSerializer,
    ReceiptSerializer, ReceiptWriteSerializer,
    DeliveryOrderSerializer, DeliveryOrderWriteSerializer,
    InternalTransferSerializer, InternalTransferWriteSerializer,
    StockAdjustmentSerializer, StockAdjustmentWriteSerializer,
    AdjustmentLineSerializer, PulseAlertSerializer
)

from django.conf import settings

User = get_user_model()


def get_anthropic_client():
    try:
        import anthropic
        api_key = settings.ANTHROPIC_API_KEY
        if not api_key:
            return None
        return anthropic.Anthropic(api_key=api_key)
    except Exception:
        return None


# ── Auth ────────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


# ── Dashboard KPIs ──────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_kpis(request):
    total_products = Product.objects.count()
    low_stock = sum(1 for p in Product.objects.prefetch_related('stock_levels')
                    if p.stock_status() == 'low_stock')
    out_of_stock = sum(1 for p in Product.objects.prefetch_related('stock_levels')
                       if p.stock_status() == 'out_of_stock')
    pending_receipts = Receipt.objects.filter(status__in=['DRAFT', 'WAITING', 'READY']).count()
    pending_deliveries = DeliveryOrder.objects.filter(status__in=['DRAFT', 'WAITING', 'READY']).count()
    scheduled_transfers = InternalTransfer.objects.filter(status__in=['DRAFT', 'WAITING', 'READY']).count()
    unread_alerts = PulseAlert.objects.filter(is_read=False).count()

    recent_moves = StockMove.objects.select_related('product', 'performed_by').order_by('-timestamp')[:10]
    moves_data = StockMoveSerializer(recent_moves, many=True).data

    return Response({
        'total_products': total_products,
        'low_stock': low_stock,
        'out_of_stock': out_of_stock,
        'pending_receipts': pending_receipts,
        'pending_deliveries': pending_deliveries,
        'scheduled_transfers': scheduled_transfers,
        'unread_alerts': unread_alerts,
        'recent_moves': moves_data,
    })


# ── Warehouse & Location ─────────────────────────────────────────────────────

class WarehouseViewSet(viewsets.ModelViewSet):
    queryset = Warehouse.objects.all()
    serializer_class = WarehouseSerializer
    permission_classes = [IsAuthenticated]


class LocationViewSet(viewsets.ModelViewSet):
    queryset = Location.objects.select_related('warehouse').all()
    serializer_class = LocationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        warehouse = self.request.query_params.get('warehouse')
        if warehouse:
            qs = qs.filter(warehouse_id=warehouse)
        return qs


# ── Products ─────────────────────────────────────────────────────────────────

class ProductCategoryViewSet(viewsets.ModelViewSet):
    queryset = ProductCategory.objects.all()
    serializer_class = ProductCategorySerializer
    permission_classes = [IsAuthenticated]


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.prefetch_related('stock_levels__location__warehouse', 'category').all()
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get('search')
        category = self.request.query_params.get('category')
        stock_status = self.request.query_params.get('stock_status')

        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(sku__icontains=search))
        if category:
            qs = qs.filter(category_id=category)
        return qs

    @action(detail=True, methods=['get'])
    def stock_levels(self, request, pk=None):
        product = self.get_object()
        levels = StockLevel.objects.filter(product=product).select_related('location__warehouse')
        return Response(StockLevelSerializer(levels, many=True).data)


# ── Stock Moves (Ledger) ─────────────────────────────────────────────────────

class StockMoveViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = StockMove.objects.select_related(
        'product', 'from_location', 'to_location', 'performed_by'
    ).all()
    serializer_class = StockMoveSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        move_type = self.request.query_params.get('move_type')
        product = self.request.query_params.get('product')
        search = self.request.query_params.get('search')
        if move_type:
            qs = qs.filter(move_type=move_type)
        if product:
            qs = qs.filter(product_id=product)
        if search:
            qs = qs.filter(Q(product__name__icontains=search) | Q(product__sku__icontains=search))
        return qs


# ── Receipts ─────────────────────────────────────────────────────────────────

def _update_stock(product, location, delta, move_type, user, note='', op_ref=''):
    sl, _ = StockLevel.objects.get_or_create(product=product, location=location, defaults={'quantity': 0})
    sl.quantity += delta
    if sl.quantity < 0:
        sl.quantity = 0
    sl.save()
    StockMove.objects.create(
        move_type=move_type,
        product=product,
        to_location=location if delta > 0 else None,
        from_location=location if delta < 0 else None,
        quantity=abs(delta),
        performed_by=user,
        note=note,
        operation_ref=op_ref,
    )


class ReceiptViewSet(viewsets.ModelViewSet):
    queryset = Receipt.objects.prefetch_related('lines__product', 'lines__destination_location').all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ['POST', 'PUT', 'PATCH']:
            return ReceiptWriteSerializer
        return ReceiptSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get('status')
        search = self.request.query_params.get('search')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(supplier_name__icontains=search)
        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def validate(self, request, pk=None):
        receipt = self.get_object()
        if receipt.status == 'DONE':
            return Response({'error': 'Already validated'}, status=400)
        with transaction.atomic():
            for line in receipt.lines.all():
                if line.destination_location and line.quantity_received > 0:
                    sl, _ = StockLevel.objects.get_or_create(
                        product=line.product,
                        location=line.destination_location,
                        defaults={'quantity': 0}
                    )
                    sl.quantity += line.quantity_received
                    sl.save()
                    StockMove.objects.create(
                        move_type='RECEIPT',
                        product=line.product,
                        to_location=line.destination_location,
                        quantity=line.quantity_received,
                        performed_by=request.user,
                        operation_ref=f"REC-{receipt.pk:04d}",
                        note=f"Receipt from {receipt.supplier_name}",
                    )
            receipt.status = 'DONE'
            receipt.save()
        return Response(ReceiptSerializer(receipt).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        receipt = self.get_object()
        if receipt.status == 'DONE':
            return Response({'error': 'Cannot cancel a validated receipt'}, status=400)
        receipt.status = 'CANCELED'
        receipt.save()
        return Response(ReceiptSerializer(receipt).data)


# ── Delivery Orders ──────────────────────────────────────────────────────────

class DeliveryOrderViewSet(viewsets.ModelViewSet):
    queryset = DeliveryOrder.objects.prefetch_related('lines__product', 'lines__source_location').all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ['POST', 'PUT', 'PATCH']:
            return DeliveryOrderWriteSerializer
        return DeliveryOrderSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get('status')
        search = self.request.query_params.get('search')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(customer_ref__icontains=search)
        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def pick(self, request, pk=None):
        delivery = self.get_object()
        delivery.lines.all().update(is_picked=True)
        delivery.status = 'READY'
        delivery.save()
        return Response(DeliveryOrderSerializer(delivery).data)

    @action(detail=True, methods=['post'])
    def pack(self, request, pk=None):
        delivery = self.get_object()
        delivery.lines.all().update(is_packed=True)
        delivery.save()
        return Response(DeliveryOrderSerializer(delivery).data)

    @action(detail=True, methods=['post'])
    def validate(self, request, pk=None):
        delivery = self.get_object()
        if delivery.status == 'DONE':
            return Response({'error': 'Already validated'}, status=400)
        with transaction.atomic():
            for line in delivery.lines.all():
                if line.source_location and line.quantity_ordered > 0:
                    sl = StockLevel.objects.filter(
                        product=line.product, location=line.source_location
                    ).first()
                    if sl:
                        sl.quantity = max(0, sl.quantity - line.quantity_ordered)
                        sl.save()
                    StockMove.objects.create(
                        move_type='DELIVERY',
                        product=line.product,
                        from_location=line.source_location,
                        quantity=line.quantity_ordered,
                        performed_by=request.user,
                        operation_ref=f"DEL-{delivery.pk:04d}",
                        note=f"Delivery to {delivery.customer_ref}",
                    )
            delivery.status = 'DONE'
            delivery.save()
        return Response(DeliveryOrderSerializer(delivery).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        delivery = self.get_object()
        if delivery.status == 'DONE':
            return Response({'error': 'Cannot cancel a validated delivery'}, status=400)
        delivery.status = 'CANCELED'
        delivery.save()
        return Response(DeliveryOrderSerializer(delivery).data)


# ── Internal Transfers ───────────────────────────────────────────────────────

class InternalTransferViewSet(viewsets.ModelViewSet):
    queryset = InternalTransfer.objects.prefetch_related(
        'lines__product', 'from_location__warehouse', 'to_location__warehouse'
    ).all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ['POST', 'PUT', 'PATCH']:
            return InternalTransferWriteSerializer
        return InternalTransferSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def validate(self, request, pk=None):
        transfer = self.get_object()
        if transfer.status == 'DONE':
            return Response({'error': 'Already validated'}, status=400)
        with transaction.atomic():
            for line in transfer.lines.all():
                # Deduct from source
                sl_from, _ = StockLevel.objects.get_or_create(
                    product=line.product, location=transfer.from_location, defaults={'quantity': 0}
                )
                sl_from.quantity = max(0, sl_from.quantity - line.quantity)
                sl_from.save()
                # Add to destination
                sl_to, _ = StockLevel.objects.get_or_create(
                    product=line.product, location=transfer.to_location, defaults={'quantity': 0}
                )
                sl_to.quantity += line.quantity
                sl_to.save()
                StockMove.objects.create(
                    move_type='TRANSFER',
                    product=line.product,
                    from_location=transfer.from_location,
                    to_location=transfer.to_location,
                    quantity=line.quantity,
                    performed_by=request.user,
                    operation_ref=f"TRF-{transfer.pk:04d}",
                    note=f"Internal transfer",
                )
            transfer.status = 'DONE'
            transfer.save()
        return Response(InternalTransferSerializer(transfer).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        transfer = self.get_object()
        if transfer.status == 'DONE':
            return Response({'error': 'Cannot cancel a validated transfer'}, status=400)
        transfer.status = 'CANCELED'
        transfer.save()
        return Response(InternalTransferSerializer(transfer).data)


# ── Stock Adjustments ────────────────────────────────────────────────────────

class StockAdjustmentViewSet(viewsets.ModelViewSet):
    queryset = StockAdjustment.objects.prefetch_related('lines__product', 'location__warehouse').all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ['POST', 'PUT', 'PATCH']:
            return StockAdjustmentWriteSerializer
        return StockAdjustmentSerializer

    def get_queryset(self):
        return super().get_queryset().order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'])
    def validate(self, request, pk=None):
        adj = self.get_object()
        if adj.status == 'DONE':
            return Response({'error': 'Already validated'}, status=400)
        with transaction.atomic():
            for line in adj.lines.all():
                diff = line.difference
                sl, _ = StockLevel.objects.get_or_create(
                    product=line.product, location=adj.location, defaults={'quantity': 0}
                )
                sl.quantity = line.counted_qty
                sl.save()
                if diff != 0:
                    StockMove.objects.create(
                        move_type='ADJUSTMENT',
                        product=line.product,
                        to_location=adj.location if diff > 0 else None,
                        from_location=adj.location if diff < 0 else None,
                        quantity=abs(diff),
                        performed_by=request.user,
                        operation_ref=f"ADJ-{adj.pk:04d}",
                        note=line.ai_suggested_cause or 'Stock adjustment',
                    )
            adj.status = 'DONE'
            adj.save()
        return Response(StockAdjustmentSerializer(adj).data)

    @action(detail=True, methods=['get'])
    def ai_cause(self, request, pk=None):
        adj = self.get_object()
        product_id = request.query_params.get('product_id')
        if not product_id:
            return Response({'error': 'product_id required'}, status=400)

        try:
            line = adj.lines.get(product_id=product_id)
        except AdjustmentLine.DoesNotExist:
            return Response({'error': 'Line not found'}, status=404)

        # Check recent moves for context
        recent_moves = StockMove.objects.filter(
            product_id=product_id
        ).order_by('-timestamp')[:20]

        context_str = '\n'.join([
            f"- {m.move_type} {m.quantity} units on {m.timestamp.strftime('%Y-%m-%d')}"
            for m in recent_moves
        ])

        product = Product.objects.get(pk=product_id)
        diff = line.difference

        prompt = f"""You are an inventory analyst. Given the following stock adjustment and recent move history, suggest the most likely cause for the discrepancy. Be concise (1 sentence).

Product: {product.name} ({product.sku})
System Quantity: {line.system_qty}
Physical Count: {line.counted_qty}
Difference: {diff:+d} units

Recent 20 moves:
{context_str if context_str else 'No recent moves'}

Suggest the most likely cause for this discrepancy. Reply with just one sentence."""

        client = get_anthropic_client()
        if not client:
            causes = [
                "Likely due to unrecorded physical damage during storage or handling.",
                "Possible supplier under-delivery not captured in the last receipt.",
                "May indicate a miscounting error during previous stock count.",
                "Could be due to expired or spoiled goods removed without logging.",
            ]
            import random
            return Response({'cause': random.choice(causes)})

        try:
            msg = client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=100,
                messages=[{"role": "user", "content": prompt}]
            )
            cause = msg.content[0].text.strip()
        except Exception as e:
            cause = "Unable to determine cause automatically — please investigate manually."

        # Save to line
        line.ai_suggested_cause = cause
        line.save()
        return Response({'cause': cause})


# ── Pulse Alerts ─────────────────────────────────────────────────────────────

class PulseAlertViewSet(viewsets.ModelViewSet):
    queryset = PulseAlert.objects.select_related('product', 'location').all()
    serializer_class = PulseAlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        unread = self.request.query_params.get('unread')
        if unread == 'true':
            qs = qs.filter(is_read=False)
        return qs

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        alert = self.get_object()
        alert.is_read = True
        alert.save()
        return Response(PulseAlertSerializer(alert).data)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        PulseAlert.objects.filter(is_read=False).update(is_read=True)
        return Response({'status': 'ok'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def run_pulse_engine(request):
    """Run the Pulse engine: compute stockout predictions and anomalies."""
    PulseAlert.objects.all().delete()
    alerts_created = 0

    products = Product.objects.prefetch_related('stock_levels', 'stock_levels__location').all()

    for product in products:
        total_stock = product.total_stock()

        # Get last 30 days consumption (DELIVERY + ADJUSTMENT out)
        since = timezone.now() - timedelta(days=30)
        moves_out = StockMove.objects.filter(
            product=product,
            move_type__in=['DELIVERY', 'ADJUSTMENT'],
            timestamp__gte=since,
        )
        total_consumed = sum(m.quantity for m in moves_out)
        avg_daily = total_consumed / 30.0

        if avg_daily > 0 and total_stock > 0:
            days_left = int(total_stock / avg_daily)
            if days_left <= 14:
                severity = 'HIGH' if days_left <= 3 else ('MEDIUM' if days_left <= 7 else 'LOW')
                PulseAlert.objects.create(
                    product=product,
                    alert_type='STOCKOUT',
                    message=f"{product.name} will stockout in approximately {days_left} day(s) at current consumption rate.",
                    days_remaining=days_left,
                    severity=severity,
                )
                alerts_created += 1

                if days_left <= 7:
                    PulseAlert.objects.create(
                        product=product,
                        alert_type='PO_SUGGESTION',
                        message=f"Purchase {product.reorder_qty} {product.uom} of {product.name} from {product.preferred_supplier or 'preferred supplier'} to avoid stockout.",
                        days_remaining=days_left,
                        severity=severity,
                    )
                    alerts_created += 1

        # Anomaly: today's consumption vs average
        today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
        today_consumed = StockMove.objects.filter(
            product=product,
            move_type='DELIVERY',
            timestamp__gte=today_start
        ).aggregate(total=Sum('quantity'))['total'] or 0

        if avg_daily > 0 and today_consumed > (avg_daily * 3):
            PulseAlert.objects.create(
                product=product,
                alert_type='ANOMALY',
                message=f"Unusually high consumption of {product.name} today: {today_consumed} units (avg/day: {avg_daily:.1f}). Possible data error or surge demand.",
                severity='HIGH',
            )
            alerts_created += 1

    return Response({'alerts_created': alerts_created})


# ── AI Views ─────────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def stockmind_chat(request):
    """StockMind AI conversational assistant."""
    query = request.data.get('query', '')
    page_context = request.data.get('page_context', '')

    if not query:
        return Response({'error': 'query required'}, status=400)

    # Build live inventory snapshot
    products = Product.objects.prefetch_related('stock_levels', 'category').all()
    snapshot_lines = []
    for p in products[:30]:
        stock = p.total_stock()
        status_label = p.stock_status()
        snapshot_lines.append(f"- {p.name} (SKU: {p.sku}) | Stock: {stock} {p.uom} | Status: {status_label}")

    snapshot = '\n'.join(snapshot_lines)
    pending_receipts = Receipt.objects.filter(status__in=['DRAFT', 'WAITING', 'READY']).count()
    pending_deliveries = DeliveryOrder.objects.filter(status__in=['DRAFT', 'WAITING', 'READY']).count()
    unread_alerts = PulseAlert.objects.filter(is_read=False).count()

    system_prompt = f"""You are StockMind, an AI inventory assistant for CoreInventory. You help warehouse managers and staff with inventory queries, operations, and insights.

LIVE INVENTORY SNAPSHOT (top 30 products):
{snapshot}

SYSTEM STATUS:
- Pending Receipts: {pending_receipts}
- Pending Deliveries: {pending_deliveries}
- Unread Pulse Alerts: {unread_alerts}

CURRENT PAGE CONTEXT: {page_context}

RULES:
1. For read queries (stock levels, status, counts), answer directly and concisely.
2. For write operations (create receipt, delivery, etc.), respond with a JSON object like: {{"action": "draft_receipt", "data": {{"supplier_name": "...", "lines": []}}}}
3. For insights, provide brief bullet-point analysis.
4. Be conversational and helpful. Keep responses under 150 words unless doing analysis.
5. If you cannot determine something from the snapshot, say so honestly.
"""

    client = get_anthropic_client()
    if not client:
        # Fallback responses without API key
        fallback_responses = {
            'stock': f"Based on current data: {snapshot_lines[0] if snapshot_lines else 'No products found'}",
            'low': "Several products are approaching low stock levels. Check the Dashboard for Pulse alerts.",
            'default': "StockMind is ready to help! (Note: Set ANTHROPIC_API_KEY in .env for full AI capabilities)",
        }
        q_lower = query.lower()
        if 'stock' in q_lower or 'how much' in q_lower:
            return Response({'response': fallback_responses['stock'], 'type': 'text'})
        elif 'low' in q_lower or 'alert' in q_lower:
            return Response({'response': fallback_responses['low'], 'type': 'text'})
        return Response({'response': fallback_responses['default'], 'type': 'text'})

    try:
        msg = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=400,
            system=system_prompt,
            messages=[{"role": "user", "content": query}]
        )
        response_text = msg.content[0].text.strip()

        # Detect if it's a draft action
        if response_text.startswith('{') and '"action"' in response_text:
            try:
                action_data = json.loads(response_text)
                return Response({'response': response_text, 'type': 'action', 'action_data': action_data})
            except json.JSONDecodeError:
                pass

        return Response({'response': response_text, 'type': 'text'})
    except Exception as e:
        return Response({'response': f'StockMind encountered an error: {str(e)}', 'type': 'error'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def smartscan(request):
    """SmartScan: AI product identification from camera image."""
    image_data = request.data.get('image')
    mode = request.data.get('mode', 'identify')

    if not image_data:
        return Response({'error': 'image data required'}, status=400)

    # Strip data URL prefix
    if ',' in image_data:
        image_data = image_data.split(',')[1]

    client = get_anthropic_client()
    if not client:
        return Response({
            'product_name': 'Sample Product (AI key not set)',
            'suggested_sku': 'SKU-SAMPLE01',
            'category': 'Raw Materials',
            'confidence': 0.85,
            'notes': 'Set ANTHROPIC_API_KEY for real SmartScan functionality.',
        })

    if mode == 'identify':
        prompt = """Analyze this image and identify the product. Return ONLY a JSON object with these fields:
{
  "product_name": "exact product name",
  "suggested_sku": "suggested SKU code (alphanumeric, 8 chars)",
  "category": "one of: Raw Materials, Packaging, Finished Goods, Consumables, Electronics, Machinery",
  "uom": "unit of measure (Units/Kg/Liters/Meters)",
  "confidence": 0.0-1.0,
  "notes": "brief description"
}
Return ONLY the JSON, no other text."""
    else:
        prompt = """Count the items visible in this image. Return ONLY a JSON object:
{
  "count": <number>,
  "confidence": 0.0-1.0,
  "notes": "what you see"
}"""

    try:
        msg = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=200,
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": image_data,
                        }
                    },
                    {"type": "text", "text": prompt}
                ]
            }]
        )
        text = msg.content[0].text.strip()
        # Clean markdown if present
        text = text.replace('```json', '').replace('```', '').strip()
        result = json.loads(text)
        return Response(result)
    except json.JSONDecodeError:
        return Response({'product_name': 'Could not parse result', 'confidence': 0, 'notes': text[:200]})
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def invoice_ocr(request):
    """Invoice OCR: Extract receipt lines from supplier invoice image."""
    image_data = request.data.get('image')
    if not image_data:
        return Response({'error': 'image required'}, status=400)

    if ',' in image_data:
        image_data = image_data.split(',')[1]

    client = get_anthropic_client()
    if not client:
        return Response({
            'lines': [
                {'product_name': 'Sample Product A', 'quantity': 50, 'unit': 'Units'},
                {'product_name': 'Sample Product B', 'quantity': 25, 'unit': 'Kg'},
            ],
            'supplier_name': 'Sample Supplier (set ANTHROPIC_API_KEY for real OCR)',
            'invoice_date': str(date.today()),
        })

    prompt = """Extract all line items from this supplier invoice image. Return ONLY a JSON object:
{
  "supplier_name": "supplier name or empty string",
  "invoice_date": "YYYY-MM-DD or empty string",
  "lines": [
    {"product_name": "...", "quantity": 0, "unit": "..."}
  ]
}
Return ONLY the JSON, no other text."""

    try:
        msg = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=500,
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {"type": "base64", "media_type": "image/jpeg", "data": image_data}
                    },
                    {"type": "text", "text": prompt}
                ]
            }]
        )
        text = msg.content[0].text.strip().replace('```json', '').replace('```', '').strip()
        result = json.loads(text)
        return Response(result)
    except Exception as e:
        return Response({'error': str(e), 'lines': []}, status=500)
