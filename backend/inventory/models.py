from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
import uuid


class User(AbstractUser):
    ROLE_CHOICES = [('manager', 'Manager'), ('staff', 'Staff')]
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='staff')
    warehouse_access = models.ManyToManyField('Warehouse', blank=True, related_name='users')

    def __str__(self):
        return self.email or self.username


class Warehouse(models.Model):
    name = models.CharField(max_length=200)
    address = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Location(models.Model):
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE, related_name='locations')
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=50)

    def __str__(self):
        return f"{self.warehouse.name} - {self.code}"


class ProductCategory(models.Model):
    name = models.CharField(max_length=200)
    color_code = models.CharField(max_length=7, default='#6366F1')

    def __str__(self):
        return self.name

    class Meta:
        verbose_name_plural = 'Product Categories'


class Product(models.Model):
    name = models.CharField(max_length=300)
    sku = models.CharField(max_length=100, unique=True)
    category = models.ForeignKey(ProductCategory, on_delete=models.SET_NULL, null=True, blank=True)
    uom = models.CharField(max_length=50, default='Units')
    reorder_min = models.IntegerField(default=10)
    reorder_qty = models.IntegerField(default=50)
    preferred_supplier = models.CharField(max_length=200, blank=True)
    image = models.ImageField(upload_to='products/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.sku})"

    def total_stock(self):
        return sum(sl.quantity for sl in self.stock_levels.all())

    def stock_status(self):
        total = self.total_stock()
        if total == 0:
            return 'out_of_stock'
        elif total <= self.reorder_min:
            return 'low_stock'
        return 'in_stock'

    def save(self, *args, **kwargs):
        if not self.sku:
            self.sku = f"SKU-{uuid.uuid4().hex[:8].upper()}"
        super().save(*args, **kwargs)


class StockLevel(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='stock_levels')
    location = models.ForeignKey(Location, on_delete=models.CASCADE, related_name='stock_levels')
    quantity = models.IntegerField(default=0)

    class Meta:
        unique_together = ('product', 'location')

    def __str__(self):
        return f"{self.product.name} @ {self.location.code}: {self.quantity}"


class StockMove(models.Model):
    MOVE_TYPES = [
        ('RECEIPT', 'Receipt'),
        ('DELIVERY', 'Delivery'),
        ('TRANSFER', 'Transfer'),
        ('ADJUSTMENT', 'Adjustment'),
    ]
    move_type = models.CharField(max_length=20, choices=MOVE_TYPES)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='moves')
    from_location = models.ForeignKey(Location, on_delete=models.SET_NULL, null=True, blank=True, related_name='moves_out')
    to_location = models.ForeignKey(Location, on_delete=models.SET_NULL, null=True, blank=True, related_name='moves_in')
    quantity = models.IntegerField()
    timestamp = models.DateTimeField(default=timezone.now)
    performed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    note = models.TextField(blank=True)
    operation_ref = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return f"{self.move_type} - {self.product.name} x{self.quantity}"

    class Meta:
        ordering = ['-timestamp']


# ── Receipts ────────────────────────────────────────────────────────────────

class Receipt(models.Model):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'), ('WAITING', 'Waiting'),
        ('READY', 'Ready'), ('DONE', 'Done'), ('CANCELED', 'Canceled'),
    ]
    supplier_name = models.CharField(max_length=300)
    supplier_contact = models.CharField(max_length=200, blank=True)
    scheduled_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"REC-{self.pk:04d} | {self.supplier_name}"


class ReceiptLine(models.Model):
    receipt = models.ForeignKey(Receipt, on_delete=models.CASCADE, related_name='lines')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity_expected = models.IntegerField(default=0)
    quantity_received = models.IntegerField(default=0)
    destination_location = models.ForeignKey(Location, on_delete=models.SET_NULL, null=True, blank=True)


# ── Delivery Orders ──────────────────────────────────────────────────────────

class DeliveryOrder(models.Model):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'), ('WAITING', 'Waiting'),
        ('READY', 'Ready'), ('DONE', 'Done'), ('CANCELED', 'Canceled'),
    ]
    customer_ref = models.CharField(max_length=300)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    source_warehouse = models.ForeignKey(Warehouse, on_delete=models.SET_NULL, null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"DEL-{self.pk:04d} | {self.customer_ref}"


class DeliveryLine(models.Model):
    delivery = models.ForeignKey(DeliveryOrder, on_delete=models.CASCADE, related_name='lines')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity_ordered = models.IntegerField(default=0)
    source_location = models.ForeignKey(Location, on_delete=models.SET_NULL, null=True, blank=True)
    is_picked = models.BooleanField(default=False)
    is_packed = models.BooleanField(default=False)


# ── Internal Transfers ───────────────────────────────────────────────────────

class InternalTransfer(models.Model):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'), ('WAITING', 'Waiting'),
        ('READY', 'Ready'), ('DONE', 'Done'), ('CANCELED', 'Canceled'),
    ]
    from_location = models.ForeignKey(Location, on_delete=models.CASCADE, related_name='transfers_out')
    to_location = models.ForeignKey(Location, on_delete=models.CASCADE, related_name='transfers_in')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    scheduled_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"TRF-{self.pk:04d} | {self.from_location.code} → {self.to_location.code}"


class TransferLine(models.Model):
    transfer = models.ForeignKey(InternalTransfer, on_delete=models.CASCADE, related_name='lines')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.IntegerField(default=0)


# ── Stock Adjustments ────────────────────────────────────────────────────────

class StockAdjustment(models.Model):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'), ('DONE', 'Done'),
    ]
    location = models.ForeignKey(Location, on_delete=models.CASCADE)
    adjustment_date = models.DateField(default=timezone.now)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"ADJ-{self.pk:04d} | {self.location.code}"


class AdjustmentLine(models.Model):
    adjustment = models.ForeignKey(StockAdjustment, on_delete=models.CASCADE, related_name='lines')
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    system_qty = models.IntegerField(default=0)
    counted_qty = models.IntegerField(default=0)
    ai_suggested_cause = models.TextField(blank=True)

    @property
    def difference(self):
        return self.counted_qty - self.system_qty


# ── Pulse Alerts ─────────────────────────────────────────────────────────────

class PulseAlert(models.Model):
    ALERT_TYPES = [
        ('STOCKOUT', 'Stockout Prediction'),
        ('ANOMALY', 'Anomaly Detected'),
        ('PO_SUGGESTION', 'PO Suggestion'),
    ]
    SEVERITY = [('LOW', 'Low'), ('MEDIUM', 'Medium'), ('HIGH', 'High')]

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='pulse_alerts')
    location = models.ForeignKey(Location, on_delete=models.SET_NULL, null=True, blank=True)
    alert_type = models.CharField(max_length=20, choices=ALERT_TYPES)
    message = models.TextField()
    days_remaining = models.IntegerField(null=True, blank=True)
    severity = models.CharField(max_length=10, choices=SEVERITY, default='MEDIUM')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.alert_type} - {self.product.name}"
