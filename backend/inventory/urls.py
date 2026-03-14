from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register(r'warehouses', views.WarehouseViewSet)
router.register(r'locations', views.LocationViewSet)
router.register(r'categories', views.ProductCategoryViewSet)
router.register(r'products', views.ProductViewSet)
router.register(r'stock-moves', views.StockMoveViewSet)
router.register(r'receipts', views.ReceiptViewSet)
router.register(r'deliveries', views.DeliveryOrderViewSet)
router.register(r'transfers', views.InternalTransferViewSet)
router.register(r'adjustments', views.StockAdjustmentViewSet)
router.register(r'pulse-alerts', views.PulseAlertViewSet)

urlpatterns = [
    # Auth
    path('auth/login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/register/', views.register, name='register'),
    path('auth/me/', views.me, name='me'),

    # Dashboard
    path('dashboard/kpis/', views.dashboard_kpis, name='dashboard_kpis'),

    # Pulse Engine
    path('pulse/run/', views.run_pulse_engine, name='run_pulse'),

    # AI
    path('ai/stockmind/', views.stockmind_chat, name='stockmind'),
    path('ai/smartscan/', views.smartscan, name='smartscan'),
    path('ai/invoice-ocr/', views.invoice_ocr, name='invoice_ocr'),

    # Router
    path('', include(router.urls)),
]
