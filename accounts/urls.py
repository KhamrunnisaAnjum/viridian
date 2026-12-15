from django.urls import path

from .views import (
    CitizenRegistrationView,
    CurrentUserView,
    EmailTokenObtainPairView,
    EmailTokenRefreshView,
    EmailTokenVerifyView,
    LogoutView,
)


urlpatterns = [
    path("register/", CitizenRegistrationView.as_view(), name="citizen-register"),
    path("login/", EmailTokenObtainPairView.as_view(), name="login"),
    path("token/refresh/", EmailTokenRefreshView.as_view(), name="token-refresh"),
    path("token/verify/", EmailTokenVerifyView.as_view(), name="token-verify"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentUserView.as_view(), name="current-user"),
]
