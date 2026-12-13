import hashlib
import secrets
from datetime import timedelta

from django.contrib.auth import authenticate
from django.utils import timezone
from django.utils.crypto import constant_time_compare
from rest_framework import serializers
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.throttling import AnonRateThrottle

from .models import StaffMembership, StaffSession


def token_digest(token):
    return hashlib.sha256(token).hexdigest()


class StaffTokenAuthentication(BaseAuthentication):
    def authenticate(self, request):
        header = get_authorization_header(request).split()
        if not header:
            return None
        if len(header) != 2 or header[0].lower() != b"bearer" or len(header[1]) != 43:
            raise AuthenticationFailed("Invalid staff session.")
        session = StaffSession.objects.select_related("membership__user").filter(
            token_hash=token_digest(header[1]), expires_at__gt=timezone.now(),
        ).first()
        if session is None:
            raise AuthenticationFailed("Staff session expired. Sign in again.")
        user = session.membership.user
        if not user.is_active or not constant_time_compare(session.credential_hash, user.get_session_auth_hash()):
            raise AuthenticationFailed("Staff session expired. Sign in again.")
        return user, session

    def authenticate_header(self, request):
        return "Bearer"


class LoginThrottle(AnonRateThrottle):
    rate = "10/minute"


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(max_length=256, trim_whitespace=False, write_only=True)


def issue_staff_session(request, property, credentials):
    user = authenticate(request, **credentials)
    membership = (
        StaffMembership.objects.filter(property=property, user=user, role__in=StaffMembership.Role.values).first()
        if user is not None else None
    )
    if membership is None:
        raise AuthenticationFailed("Invalid username or password.")
    now = timezone.now()
    StaffSession.objects.filter(membership=membership, expires_at__lte=now).delete()
    token = secrets.token_urlsafe(32)
    StaffSession.objects.create(
        membership=membership, token_hash=token_digest(token.encode()),
        credential_hash=user.get_session_auth_hash(), expires_at=now + timedelta(hours=4),
    )
    return token
