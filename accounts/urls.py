from django.urls import path

from .views import (
    CitizenRegistrationView,
    CurrentUserView,
    EmailTokenObtainPairView,
    EmailTokenRefreshView,
    EmailTokenVerifyView,
    ForgotPasswordView,
    LogoutView,
    ResetPasswordView,
    VerifyEmailView,
)


urlpatterns = [
    path("register/", CitizenRegistrationView.as_view(), name="citizen-register"),
    path("verify-email/", VerifyEmailView.as_view(), name="verify-email"),
    path("forgot-password/", ForgotPasswordView.as_view(), name="forgot-password"),
    path("reset-password/", ResetPasswordView.as_view(), name="reset-password"),
    path("login/", EmailTokenObtainPairView.as_view(), name="login"),
    path("token/refresh/", EmailTokenRefreshView.as_view(), name="token-refresh"),
    path("token/verify/", EmailTokenVerifyView.as_view(), name="token-verify"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentUserView.as_view(), name="current-user"),
]
