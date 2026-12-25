import 'package:latlong2/latlong.dart';
import 'api.dart';

double _d(dynamic v) => (v as num).toDouble();
DateTime? _t(dynamic v) => v == null ? null : DateTime.parse(v as String).toLocal();

class Place {
  const Place(this.name, this.address, this.point);
  factory Place.fromJson(Json j) => Place(
    (j['name'] ?? j['label'] ?? j['address']) as String,
    j['address'] as String,
    LatLng(_d(j['lat']), _d(j['lng'])),
  );
  final String name;
  final String address;
  final LatLng point;
  Json toStop() => {'address': name, 'lat': point.latitude, 'lng': point.longitude};
}

List<LatLng> pathFrom(dynamic v) => [for (final p in v as List) LatLng(_d(p[0]), _d(p[1]))];

/// One line of a fare: which charge it is, and its amount in minor units.
typedef FareLine = ({String kind, int minor, String? note});

class Fare {
  const Fare(this.lines, this.total);
  factory Fare.fromJson(Json j) {
    int n(String k) => (j['${k}_minor'] as num).round();
    final all = <FareLine>[
      (kind: 'base', minor: n('base'), note: null),
      (kind: 'distance', minor: n('distance'), note: null),
      (kind: 'time', minor: n('time'), note: null),
      (kind: 'minimum', minor: n('minimum_adjustment'), note: null),
      (kind: 'surge', minor: n('surge'), note: '${j['surge_multiplier']}'),
      (kind: 'waiting', minor: n('waiting'), note: null),
      (kind: 'booking', minor: n('booking_fee'), note: null),
      (kind: 'discount', minor: -n('discount'), note: j['promotion_code'] as String?),
      (kind: 'tax', minor: n('tax'), note: '${(j['tax_bps'] as num) / 100}'.replaceAll('.0', '')),
      (kind: 'dues', minor: n('dues'), note: null),
      (kind: 'credit', minor: -n('credit'), note: null),
      (kind: 'rounding', minor: n('rounding'), note: null),
    ];
    return Fare(all.where((l) => l.minor != 0).toList(), n('total'));
  }
  final List<FareLine> lines;
  final int total;
}

class QuoteOption {
  QuoteOption.fromJson(Json j)
    : category = j['category'] as String,
      name = j['name'] as String,
      service = j['service'] as String,
      seats = j['seats'] as int,
      electric = j['is_electric'] as bool,
      durationSeconds = j['duration_seconds'] as int,
      pickupEtaSeconds = j['pickup_eta_seconds'] as int?,
      fare = Fare.fromJson(j['fare'] as Json),
      charges = j['charges'] as Json;
  final String category, name, service;
  final int seats, durationSeconds;
  final int? pickupEtaSeconds;
  final bool electric;
  final Fare fare;
  final Json charges;
}

class Quote {
  Quote.fromJson(Json j)
    : id = j['id'] as String,
      expiresAt = _t(j['expires_at'])!,
      currency = j['currency'] as String,
      distanceMetres = j['distance_metres'] as int,
      route = pathFrom(j['route']),
      routeSimulated = j['route_simulated'] as bool,
      promoCode = j['promo_code'] as String?,
      options = [for (final o in j['options'] as List) QuoteOption.fromJson(o as Json)];
  final String id, currency;
  final DateTime expiresAt;
  final int distanceMetres;
  final List<LatLng> route;
  final bool routeSimulated;
  final String? promoCode;
  final List<QuoteOption> options;
}

class DriverInfo {
  DriverInfo.fromJson(Json j)
    : id = j['id'] as String,
      name = j['name'] as String,
      rating = (j['rating'] as num?)?.toDouble(),
      plate = (j['vehicle'] as Json)['registration_no'] as String,
      vehicle = ['colour', 'make', 'model'].map((k) => (j['vehicle'] as Json)[k]).join(' '),
      position = j['location'] == null ? null : LatLng(_d(j['location']['lat']), _d(j['location']['lng'])),
      heading = ((j['location']?['heading']) as num?)?.toDouble() ?? 0;
  final String id, name, plate, vehicle;
  final double? rating;
  final LatLng? position;
  final double heading;
}

class Ride {
  Ride.fromJson(this.raw)
    : id = raw['id'] as String,
      code = raw['code'] as String,
      status = raw['status'] as String,
      category = raw['category_code'] as String,
      categoryName = raw['category_name'] as String,
      pickupAddress = raw['pickup_address'] as String,
      dropoffAddress = raw['dropoff_address'] as String,
      pickup = LatLng(_d(raw['pickup_lat']), _d(raw['pickup_lng'])),
      dropoff = LatLng(_d(raw['dropoff_lat']), _d(raw['dropoff_lng'])),
      stops = [for (final s in raw['stops'] as List) Place.fromJson(s as Json)],
      route = pathFrom(raw['route']),
      currency = raw['currency'] as String,
      total = raw['total_minor'] as int,
      method = raw['payment_method'] as String,
      otp = raw['otp'] as String?,
      driver = raw['driver'] == null ? null : DriverInfo.fromJson(raw['driver'] as Json),
      payment = raw['payment'] as Json?,
      myRating = raw['my_rating'] as int?,
      scheduledFor = _t(raw['scheduled_for']),
      arrivedAt = _t(raw['arrived_at']),
      createdAt = _t(raw['created_at'])!;
  final Json raw;
  final String id, code, status, category, categoryName, pickupAddress, dropoffAddress, currency, method;
  final LatLng pickup, dropoff;
  final List<Place> stops;
  final List<LatLng> route;
  final int total;
  final String? otp;
  final DriverInfo? driver;
  final Json? payment;
  final int? myRating;
  final DateTime? scheduledFor, arrivedAt;
  final DateTime createdAt;

  bool get searching => status == 'searching';
  bool get toPickup => status == 'driver_assigned' || status == 'driver_approaching';
  bool get atPickup => status == 'driver_arrived' || status == 'otp_verified';
  bool get onTrip => status == 'ride_started' || status == 'in_progress';
  bool get withDriver => toPickup || atPickup || onTrip;
  bool get finished => const {'completed', 'payment_pending', 'payment_completed', 'disputed', 'refunded'}.contains(status);
  bool get canCancel => status == 'requested' || searching || toPickup || status == 'driver_arrived';
  bool get isParcel => raw['parcel'] != null;
}

class Offer {
  Offer.fromJson(this.raw)
    : id = raw['id'] as String,
      // Counted from arrival on this device, so a wrong device clock does not matter.
      endsAt = DateTime.now().add(Duration(milliseconds: (_d(raw['seconds_left']) * 1000).round()));
  final Json raw;
  final String id;
  final DateTime endsAt;
}
