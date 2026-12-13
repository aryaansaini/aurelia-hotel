import hashlib
import secrets
from datetime import timedelta

from django.contrib.auth import authenticate
from django.db import transaction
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


@transaction.atomic
def record_login_attempt(property, username):
    membership = StaffMembership.objects.select_for_update().filter(
        property=property, user__username=username, user__is_active=True,
    ).first()
    if membership is None:
        return None
    now = timezone.now()
    duration = timedelta(minutes=5)
    if membership.login_window_started_at and now - membership.login_window_started_at < duration:
        if membership.login_attempts >= 8:
            raise AuthenticationFailed("Invalid username or password.")
        membership.login_attempts += 1
    else:
        membership.login_window_started_at = now
        membership.login_attempts = 1
    membership.save(update_fields=["login_window_started_at", "login_attempts"])
    return membership.pk


def issue_staff_session(request, property, credentials):
    member_id = record_login_attempt(property, credentials["username"])
    user = authenticate(request, **credentials)
    if user is None or member_id is None:
        raise AuthenticationFailed("Invalid username or password.")

    with transaction.atomic():
        membership = StaffMembership.objects.select_for_update().filter(
            pk=member_id, property=property, user=user, user__is_active=True, role__in=StaffMembership.Role.values,
        ).first()
        if membership is None:
            raise AuthenticationFailed("Invalid username or password.")
        membership.login_window_started_at = None
        membership.login_attempts = 0
        membership.save(update_fields=["login_window_started_at", "login_attempts"])
        now = timezone.now()
        StaffSession.objects.filter(membership=membership, expires_at__lte=now).delete()
        token = secrets.token_urlsafe(32)
        StaffSession.objects.create(
            membership=membership, token_hash=token_digest(token.encode()),
            credential_hash=user.get_session_auth_hash(), expires_at=now + timedelta(hours=4),
        )
    return token
