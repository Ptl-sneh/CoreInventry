from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone
from datetime import timedelta, date
import random

from inventory.models import (
    Warehouse, Location, ProductCategory, Product, StockLevel,
    StockMove, Receipt, ReceiptLine, DeliveryOrder, DeliveryLine,
    InternalTransfer, TransferLine, StockAdjustment, AdjustmentLine, PulseAlert
)

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed demo data for CoreInventory'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding CoreInventory demo data...')

        # Users
        admin, _ = User.objects.get_or_create(
            username='admin',
            defaults={
                'email': 'admin@coreinventory.com',
                'first_name': 'Rajan',
                'last_name': 'Mehta',
                'role': 'manager',
                'is_staff': True,
                'is_superuser': True,
            }
        )
        admin.set_password('admin123')
        admin.save()

        staff, _ = User.objects.get_or_create(
            username='staff',
            defaults={
                'email': 'staff@coreinventory.com',
                'first_name': 'Priya',
                'last_name': 'Sharma',
                'role': 'staff',
            }
        )
        staff.set_password('staff123')
        staff.save()

        # Warehouses
        wh1, _ = Warehouse.objects.get_or_create(name='Main Warehouse', defaults={'address': 'Plot 12, GIDC, Ahmedabad, Gujarat'})
        wh2, _ = Warehouse.objects.get_or_create(name='Production Floor', defaults={'address': 'Unit 5, Industrial Area, Vadodara, Gujarat'})

        admin.warehouse_access.set([wh1, wh2])
        staff.warehouse_access.set([wh1])

        # Locations
        loc_data = [
            (wh1, 'Rack A', 'WH1-RACK-A'),
            (wh1, 'Rack B', 'WH1-RACK-B'),
            (wh1, 'Cold Storage', 'WH1-COLD'),
            (wh1, 'Receiving Bay', 'WH1-RECV'),
            (wh1, 'Dispatch Bay', 'WH1-DISP'),
            (wh2, 'Production Line 1', 'PF-LINE-1'),
            (wh2, 'Production Line 2', 'PF-LINE-2'),
            (wh2, 'Finished Goods Store', 'PF-FGS'),
            (wh2, 'Tool Room', 'PF-TOOLS'),
            (wh2, 'Quality Lab', 'PF-QLAB'),
        ]
        locs = {}
        for wh, name, code in loc_data:
            loc, _ = Location.objects.get_or_create(warehouse=wh, code=code, defaults={'name': name})
            locs[code] = loc

        # Categories
        cats = {}
        cat_data = [
            ('Raw Materials', '#EF4444'),
            ('Packaging', '#F59E0B'),
            ('Finished Goods', '#10B981'),
            ('Consumables', '#6366F1'),
            ('Machinery Parts', '#8B5CF6'),
        ]
        for name, color in cat_data:
            cat, _ = ProductCategory.objects.get_or_create(name=name, defaults={'color_code': color})
            cats[name] = cat

        # Products
        product_data = [
            ('Steel Rod 12mm', 'SKU-SR12MM', 'Raw Materials', 'Kg', 50, 200, 'Sharma Metals'),
            ('Steel Rod 16mm', 'SKU-SR16MM', 'Raw Materials', 'Kg', 50, 150, 'Sharma Metals'),
            ('Aluminium Sheet 2mm', 'SKU-AL2MM', 'Raw Materials', 'Units', 20, 100, 'Gupta Aluminium'),
            ('Copper Wire 1.5mm', 'SKU-CW15', 'Raw Materials', 'Meters', 100, 500, 'Patel Wires'),
            ('Hydraulic Oil 15W40', 'SKU-HO15W', 'Consumables', 'Liters', 30, 100, 'IndOil'),
            ('Cutting Wheel 4inch', 'SKU-CW4IN', 'Consumables', 'Units', 20, 100, 'Local Supplier'),
            ('Safety Gloves L', 'SKU-SGL', 'Consumables', 'Pairs', 15, 50, 'SafetyFirst'),
            ('Cardboard Box 12x8', 'SKU-CB12', 'Packaging', 'Units', 100, 500, 'PackRight'),
            ('Bubble Wrap Roll', 'SKU-BWR', 'Packaging', 'Meters', 50, 200, 'PackRight'),
            ('Steel Frame Assembly', 'SKU-SFA01', 'Finished Goods', 'Units', 10, 50, None),
            ('Aluminium Bracket', 'SKU-ALB01', 'Finished Goods', 'Units', 15, 75, None),
            ('Welding Rod E6013', 'SKU-WR6013', 'Consumables', 'Kg', 10, 50, 'WeldTech'),
            ('Lubricant Spray', 'SKU-LUBSP', 'Consumables', 'Units', 5, 25, 'IndOil'),
            ('PVC Pipe 1inch', 'SKU-PVC1', 'Raw Materials', 'Meters', 30, 150, 'Nilkamal'),
            ('Nut Bolt M10', 'SKU-NBM10', 'Raw Materials', 'Units', 200, 1000, 'FastenerKing'),
            ('Sandpaper 80 Grit', 'SKU-SP80', 'Consumables', 'Sheets', 50, 200, 'Abrasive Co'),
            ('Motor Bearing 6205', 'SKU-MB6205', 'Machinery Parts', 'Units', 5, 20, 'Perfect Bearing'),
            ('V-Belt A45', 'SKU-VBA45', 'Machinery Parts', 'Units', 3, 15, 'Belt Mart'),
            ('Zinc Sheet 0.5mm', 'SKU-ZS05', 'Raw Materials', 'Units', 10, 50, 'MetalMart'),
            ('Foam Padding 10mm', 'SKU-FP10', 'Packaging', 'Meters', 20, 100, 'PackRight'),
        ]

        products = {}
        for name, sku, cat_name, uom, reorder_min, reorder_qty, supplier in product_data:
            prod, _ = Product.objects.get_or_create(
                sku=sku,
                defaults={
                    'name': name,
                    'category': cats[cat_name],
                    'uom': uom,
                    'reorder_min': reorder_min,
                    'reorder_qty': reorder_qty,
                    'preferred_supplier': supplier or '',
                }
            )
            products[sku] = prod

        # Stock levels
        stock_assignments = [
            ('SKU-SR12MM', 'WH1-RACK-A', 350),
            ('SKU-SR16MM', 'WH1-RACK-A', 180),
            ('SKU-AL2MM', 'WH1-RACK-B', 8),   # low stock
            ('SKU-CW15', 'WH1-RACK-B', 1200),
            ('SKU-HO15W', 'WH1-COLD', 85),
            ('SKU-CW4IN', 'WH1-RACK-A', 0),   # out of stock
            ('SKU-SGL', 'WH1-RACK-B', 5),     # low stock
            ('SKU-CB12', 'WH1-RECV', 620),
            ('SKU-BWR', 'WH1-RACK-B', 340),
            ('SKU-SFA01', 'PF-FGS', 45),
            ('SKU-ALB01', 'PF-FGS', 30),
            ('SKU-WR6013', 'WH1-RACK-A', 3),  # low stock
            ('SKU-LUBSP', 'WH1-RACK-A', 18),
            ('SKU-PVC1', 'WH1-RACK-B', 90),
            ('SKU-NBM10', 'WH1-RACK-A', 4500),
            ('SKU-SP80', 'PF-LINE-1', 60),
            ('SKU-MB6205', 'PF-TOOLS', 2),    # low stock
            ('SKU-VBA45', 'PF-TOOLS', 1),     # low stock
            ('SKU-ZS05', 'WH1-RACK-B', 22),
            ('SKU-FP10', 'WH1-RECV', 155),
        ]

        for sku, loc_code, qty in stock_assignments:
            StockLevel.objects.update_or_create(
                product=products[sku],
                location=locs[loc_code],
                defaults={'quantity': qty}
            )

        # Historical stock moves (last 30 days)
        StockMove.objects.all().delete()
        move_data = [
            ('RECEIPT', 'SKU-SR12MM', None, 'WH1-RACK-A', 500, 28),
            ('RECEIPT', 'SKU-AL2MM', None, 'WH1-RACK-B', 50, 25),
            ('RECEIPT', 'SKU-CB12', None, 'WH1-RECV', 800, 22),
            ('RECEIPT', 'SKU-HO15W', None, 'WH1-COLD', 150, 20),
            ('DELIVERY', 'SKU-SR12MM', 'WH1-RACK-A', None, 80, 24),
            ('DELIVERY', 'SKU-SR12MM', 'WH1-RACK-A', None, 50, 18),
            ('DELIVERY', 'SKU-SR12MM', 'WH1-RACK-A', None, 20, 10),
            ('DELIVERY', 'SKU-AL2MM', 'WH1-RACK-B', None, 42, 22),
            ('DELIVERY', 'SKU-SFA01', 'PF-FGS', None, 20, 15),
            ('DELIVERY', 'SKU-CB12', 'WH1-RECV', None, 180, 20),
            ('TRANSFER', 'SKU-SR16MM', 'WH1-RACK-A', 'PF-LINE-1', 100, 20),
            ('TRANSFER', 'SKU-WR6013', 'WH1-RACK-A', 'PF-LINE-2', 15, 15),
            ('ADJUSTMENT', 'SKU-CW4IN', 'WH1-RACK-A', None, 12, 12),
            ('ADJUSTMENT', 'SKU-SGL', 'WH1-RACK-B', None, 5, 7),
        ]

        for move_type, sku, from_code, to_code, qty, days_ago in move_data:
            StockMove.objects.create(
                move_type=move_type,
                product=products[sku],
                from_location=locs[from_code] if from_code else None,
                to_location=locs[to_code] if to_code else None,
                quantity=qty,
                timestamp=timezone.now() - timedelta(days=days_ago),
                performed_by=random.choice([admin, staff]),
                operation_ref=f"SEED-{move_type[:3]}-{days_ago:02d}",
                note='Seeded demo data',
            )

        # Pending Receipt
        rec = Receipt.objects.create(
            supplier_name='Sharma Metals',
            supplier_contact='sharma@metals.in',
            scheduled_date=date.today() + timedelta(days=2),
            status='WAITING',
            created_by=admin,
            notes='Monthly steel order',
        )
        ReceiptLine.objects.create(
            receipt=rec, product=products['SKU-SR12MM'],
            quantity_expected=200, quantity_received=200,
            destination_location=locs['WH1-RACK-A']
        )
        ReceiptLine.objects.create(
            receipt=rec, product=products['SKU-SR16MM'],
            quantity_expected=100, quantity_received=100,
            destination_location=locs['WH1-RACK-A']
        )

        # Pending Delivery
        deli = DeliveryOrder.objects.create(
            customer_ref='Rajesh Engineering Works - Order #892',
            status='READY',
            source_warehouse=wh1,
            created_by=admin,
        )
        DeliveryLine.objects.create(
            delivery=deli, product=products['SKU-SFA01'],
            quantity_ordered=10, source_location=locs['PF-FGS'],
            is_picked=True, is_packed=False
        )

        # Pulse Alerts
        PulseAlert.objects.all().delete()
        PulseAlert.objects.create(
            product=products['SKU-AL2MM'],
            location=locs['WH1-RACK-B'],
            alert_type='STOCKOUT',
            message='Aluminium Sheet 2mm will stockout in approximately 3 day(s) at current consumption rate.',
            days_remaining=3,
            severity='HIGH',
        )
        PulseAlert.objects.create(
            product=products['SKU-AL2MM'],
            location=locs['WH1-RACK-B'],
            alert_type='PO_SUGGESTION',
            message='Purchase 100 Units of Aluminium Sheet 2mm from Gupta Aluminium to avoid stockout.',
            days_remaining=3,
            severity='HIGH',
        )
        PulseAlert.objects.create(
            product=products['SKU-CW4IN'],
            alert_type='STOCKOUT',
            message='Cutting Wheel 4inch is out of stock. Immediate action required.',
            days_remaining=0,
            severity='HIGH',
        )
        PulseAlert.objects.create(
            product=products['SKU-MB6205'],
            alert_type='ANOMALY',
            message='Motor Bearing 6205 stock is critically low (2 units). Usage pattern suggests these are consumed faster than recorded.',
            severity='MEDIUM',
        )
        PulseAlert.objects.create(
            product=products['SKU-SR12MM'],
            location=locs['WH1-RACK-A'],
            alert_type='ANOMALY',
            message='Unusually high consumption of Steel Rod 12mm in the last 3 days: 150 Kg consumed vs avg 30 Kg/day. Verify delivery records.',
            severity='MEDIUM',
        )

        self.stdout.write(self.style.SUCCESS('''
✅ CoreInventory demo data seeded successfully!

Credentials:
  Manager:  admin / admin123   →  admin@coreinventory.com
  Staff:    staff / staff123   →  staff@coreinventory.com

Seeded:
  2 Warehouses, 10 Locations
  5 Categories, 20 Products
  Various Stock Levels (some low/out)
  14 Historical Stock Moves
  1 Pending Receipt, 1 Pending Delivery
  5 Pulse Alerts

Ready to run! 🚀
'''))
