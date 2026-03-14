from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import (
    Warehouse, Location, ProductCategory, Product, StockLevel,
    StockMove, Receipt, ReceiptLine, DeliveryOrder, DeliveryLine,
    InternalTransfer, TransferLine, StockAdjustment, AdjustmentLine, PulseAlert
)

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name', 'role']

    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        return user


class WarehouseSerializer(serializers.ModelSerializer):
    location_count = serializers.SerializerMethodField()

    class Meta:
        model = Warehouse
        fields = '__all__'

    def get_location_count(self, obj):
        return obj.locations.count()


class LocationSerializer(serializers.ModelSerializer):
    warehouse_name = serializers.CharField(source='warehouse.name', read_only=True)

    class Meta:
        model = Location
        fields = '__all__'


class ProductCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductCategory
        fields = '__all__'


class StockLevelSerializer(serializers.ModelSerializer):
    location_name = serializers.CharField(source='location.name', read_only=True)
    location_code = serializers.CharField(source='location.code', read_only=True)
    warehouse_name = serializers.CharField(source='location.warehouse.name', read_only=True)

    class Meta:
        model = StockLevel
        fields = '__all__'


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_color = serializers.CharField(source='category.color_code', read_only=True)
    total_stock = serializers.SerializerMethodField()
    stock_status = serializers.SerializerMethodField()
    stock_levels = StockLevelSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = '__all__'

    def get_total_stock(self, obj):
        return obj.total_stock()

    def get_stock_status(self, obj):
        return obj.stock_status()


class StockMoveSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    from_location_name = serializers.CharField(source='from_location.code', read_only=True)
    to_location_name = serializers.CharField(source='to_location.code', read_only=True)
    performed_by_name = serializers.CharField(source='performed_by.username', read_only=True)

    class Meta:
        model = StockMove
        fields = '__all__'


# ── Receipt Serializers ────────────────────────────────────────────────────

class ReceiptLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    destination_location_name = serializers.CharField(source='destination_location.code', read_only=True)

    class Meta:
        model = ReceiptLine
        fields = '__all__'


class ReceiptSerializer(serializers.ModelSerializer):
    lines = ReceiptLineSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Receipt
        fields = '__all__'


class ReceiptWriteSerializer(serializers.ModelSerializer):
    lines = ReceiptLineSerializer(many=True)

    class Meta:
        model = Receipt
        fields = '__all__'
        read_only_fields = ['created_by']

    def create(self, validated_data):
        lines_data = validated_data.pop('lines', [])
        receipt = Receipt.objects.create(**validated_data)
        for line_data in lines_data:
            ReceiptLine.objects.create(receipt=receipt, **line_data)
        return receipt

    def update(self, instance, validated_data):
        lines_data = validated_data.pop('lines', [])
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        instance.lines.all().delete()
        for line_data in lines_data:
            ReceiptLine.objects.create(receipt=instance, **line_data)
        return instance


# ── Delivery Serializers ───────────────────────────────────────────────────

class DeliveryLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    source_location_name = serializers.CharField(source='source_location.code', read_only=True)

    class Meta:
        model = DeliveryLine
        fields = '__all__'


class DeliveryOrderSerializer(serializers.ModelSerializer):
    lines = DeliveryLineSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)
    source_warehouse_name = serializers.CharField(source='source_warehouse.name', read_only=True)

    class Meta:
        model = DeliveryOrder
        fields = '__all__'


class DeliveryOrderWriteSerializer(serializers.ModelSerializer):
    lines = DeliveryLineSerializer(many=True)

    class Meta:
        model = DeliveryOrder
        fields = '__all__'
        read_only_fields = ['created_by']

    def create(self, validated_data):
        lines_data = validated_data.pop('lines', [])
        delivery = DeliveryOrder.objects.create(**validated_data)
        for line_data in lines_data:
            DeliveryLine.objects.create(delivery=delivery, **line_data)
        return delivery

    def update(self, instance, validated_data):
        lines_data = validated_data.pop('lines', [])
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        instance.lines.all().delete()
        for line_data in lines_data:
            DeliveryLine.objects.create(delivery=instance, **line_data)
        return instance


# ── Transfer Serializers ───────────────────────────────────────────────────

class TransferLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)

    class Meta:
        model = TransferLine
        fields = '__all__'


class InternalTransferSerializer(serializers.ModelSerializer):
    lines = TransferLineSerializer(many=True, read_only=True)
    from_location_name = serializers.CharField(source='from_location.code', read_only=True)
    to_location_name = serializers.CharField(source='to_location.code', read_only=True)
    from_warehouse = serializers.CharField(source='from_location.warehouse.name', read_only=True)
    to_warehouse = serializers.CharField(source='to_location.warehouse.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = InternalTransfer
        fields = '__all__'


class InternalTransferWriteSerializer(serializers.ModelSerializer):
    lines = TransferLineSerializer(many=True)

    class Meta:
        model = InternalTransfer
        fields = '__all__'
        read_only_fields = ['created_by']

    def create(self, validated_data):
        lines_data = validated_data.pop('lines', [])
        transfer = InternalTransfer.objects.create(**validated_data)
        for line_data in lines_data:
            TransferLine.objects.create(transfer=transfer, **line_data)
        return transfer

    def update(self, instance, validated_data):
        lines_data = validated_data.pop('lines', [])
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        instance.lines.all().delete()
        for line_data in lines_data:
            TransferLine.objects.create(transfer=instance, **line_data)
        return instance


# ── Adjustment Serializers ─────────────────────────────────────────────────

class AdjustmentLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    difference = serializers.SerializerMethodField()

    class Meta:
        model = AdjustmentLine
        fields = '__all__'

    def get_difference(self, obj):
        return obj.difference


class StockAdjustmentSerializer(serializers.ModelSerializer):
    lines = AdjustmentLineSerializer(many=True, read_only=True)
    location_name = serializers.CharField(source='location.code', read_only=True)
    warehouse_name = serializers.CharField(source='location.warehouse.name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = StockAdjustment
        fields = '__all__'


class StockAdjustmentWriteSerializer(serializers.ModelSerializer):
    lines = AdjustmentLineSerializer(many=True)

    class Meta:
        model = StockAdjustment
        fields = '__all__'
        read_only_fields = ['created_by']

    def create(self, validated_data):
        lines_data = validated_data.pop('lines', [])
        adj = StockAdjustment.objects.create(**validated_data)
        for line_data in lines_data:
            # Auto-fill system_qty from current stock
            product = line_data.get('product')
            location = adj.location
            sl = StockLevel.objects.filter(product=product, location=location).first()
            line_data['system_qty'] = sl.quantity if sl else 0
            AdjustmentLine.objects.create(adjustment=adj, **line_data)
        return adj


class PulseAlertSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    location_name = serializers.CharField(source='location.code', read_only=True)

    class Meta:
        model = PulseAlert
        fields = '__all__'
