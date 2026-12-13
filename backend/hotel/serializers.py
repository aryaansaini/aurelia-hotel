from decimal import Decimal

from rest_framework import serializers

from .models import Guest


class DatesSerializer(serializers.Serializer):
    check_in = serializers.DateField()
    check_out = serializers.DateField()


class SearchSerializer(DatesSerializer):
    guest_count = serializers.IntegerField(min_value=1, max_value=20)


class QuoteSerializer(SearchSerializer):
    room_type = serializers.SlugField(max_length=50)


class GuestSerializer(serializers.ModelSerializer):
    class Meta:
        model = Guest
        fields = ["name", "email", "phone"]


class BookingSerializer(QuoteSerializer):
    guest = GuestSerializer()
    expected_total = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"), required=False)


class LookupSerializer(serializers.Serializer):
    reference = serializers.UUIDField()
    lookup_token = serializers.RegexField(r"\A[0-9a-f]{64}\Z", trim_whitespace=False)


class BlockSerializer(serializers.Serializer):
    room = serializers.CharField(max_length=24)
    start = serializers.DateField()
    end = serializers.DateField()
    reason = serializers.CharField(max_length=200)
