from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import *

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['username', 'email', 'role', 'is_staff']
    fieldsets = BaseUserAdmin.fieldsets + (
        ('CoreInventory', {'fields': ('role', 'warehouse_access')}),
    )

admin.site.register(Warehouse)
admin.site.register(Location)
admin.site.register(ProductCategory)
admin.site.register(Product)
admin.site.register(StockLevel)
admin.site.register(StockMove)
admin.site.register(Receipt)
admin.site.register(ReceiptLine)
admin.site.register(DeliveryOrder)
admin.site.register(DeliveryLine)
admin.site.register(InternalTransfer)
admin.site.register(TransferLine)
admin.site.register(StockAdjustment)
admin.site.register(AdjustmentLine)
admin.site.register(PulseAlert)
