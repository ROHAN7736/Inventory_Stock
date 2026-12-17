from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from accounts import views
from inventory import views as inv

router = DefaultRouter()
router.register("users", views.UserViewSet)
router.register("products", inv.ProductViewSet)
router.register("warehouses", inv.WarehouseViewSet)
router.register("suppliers", inv.SupplierViewSet)
router.register("movements", inv.MovementViewSet)

api = [
    path("auth/signup/", views.SignupView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/invite/", views.InviteView.as_view()),
    path("auth/accept/", views.AcceptInviteView.as_view()),
    path("", include(router.urls)),
    path("reports/stock/", inv.StockSummary.as_view()),
    path("reports/low-stock/", inv.LowStock.as_view()),
    path("reports/valuation/", inv.Valuation.as_view()),
]

urlpatterns = [
    path("api/v1/", include(api)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
]
