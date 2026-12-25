import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import 'package:navuka_core/navuka_core.dart';

/// Sends the driver's position while they are online.
///
/// In demonstration mode it moves along the route of the current ride at several times real speed, and marks
/// every position as simulated. Otherwise it follows the phone's GPS.
class Gps extends ChangeNotifier {
  Gps(this._api, this._live, {required this.simulated, required LatLng start}) : _at = start;
  final ApiClient _api;
  final Live? _live;
  final bool simulated;

  static const _tick = Duration(seconds: 1);
  static const _metresPerTick = 55.0; // about 200 km/h, so that a demonstration trip takes a minute or two
  static const _distance = Distance();

  LatLng _at;
  double _heading = 0, _speed = 0;
  LatLng get position => _at;

  Timer? _timer;
  StreamSubscription<Position>? _sub;
  List<LatLng> _path = const [];
  String? _pathKey;
  bool _running = false;

  /// Starts or stops, and in a demonstration sets the way ahead. Safe to call on every rebuild.
  void update({required bool online, Ride? ride}) {
    if (online != _running) {
      _running = online;
      _timer?.cancel();
      _sub?.cancel();
      if (online) {
        _timer = Timer.periodic(simulated ? _tick : const Duration(seconds: 10), (_) => _step());
        if (!simulated) _sub = positionStream().listen(_moved, onError: (_) {});
        _send();
      }
    }
    if (!simulated) return;
    final key = ride == null ? null : ride.toPickup || ride.atPickup ? '${ride.id}:pickup' : ride.onTrip ? '${ride.id}:trip' : null;
    if (key == _pathKey) return;
    _pathKey = key;
    // Joining the route part-way, after a restart, goes on from the nearest point.
    if (key == null) {
      _path = const [];
    } else if (!ride!.onTrip) {
      _path = [LatLng(_at.latitude, ride.pickup.longitude), ride.pickup];
    } else {
      final near = [for (final (i, p) in ride.route.indexed) (i, _distance.distance(_at, p))].reduce((a, b) => b.$2 < a.$2 ? b : a).$1;
      _path = [...ride.route.skip(near + 1), ride.dropoff];
    }
  }

  void _moved(Position p) {
    _at = LatLng(p.latitude, p.longitude);
    _heading = p.heading.isFinite && p.heading >= 0 ? p.heading % 360 : 0;
    _speed = p.speed.isFinite && p.speed >= 0 ? p.speed * 3.6 : 0;
    _send();
    notifyListeners();
  }

  int _still = 0;
  void _step() {
    if (!simulated) return _send(); // keeps the position fresh while parked
    if (_path.isEmpty) {
      _speed = 0;
      if (++_still % 8 == 0) _send();
      return;
    }
    var left = _metresPerTick;
    while (_path.isNotEmpty && left > 0) {
      final next = _path.first;
      final d = _distance.as(LengthUnit.Meter, _at, next);
      if (d <= left) {
        _at = next;
        _path = _path.sublist(1);
        left -= d;
      } else {
        _heading = (_distance.bearing(_at, next) + 360) % 360;
        _at = _distance.offset(_at, left, _heading);
        left = 0;
      }
    }
    _speed = 30;
    _send();
    notifyListeners();
  }

  Json get payload => {
    'lat': _at.latitude,
    'lng': _at.longitude,
    'heading': _heading,
    'speed_kmph': _speed.clamp(0, 250),
    'recorded_at': DateTime.now().toUtc().toIso8601String(),
    'simulated': simulated,
  };

  void _send() {
    if (_live?.connected == true) {
      _live!.sendLocation(payload);
    } else {
      unawaited(_api.post('/driver/location', payload).then((_) {}, onError: (_) {})); // the next position replaces a lost one
    }
  }

  /// Sends the position over the API and waits, for steps that the server checks against it.
  Future<void> flush() => _api.post('/driver/location', payload);

  /// The phone's own position, for going online. Null when location is off.
  Future<bool> locate() async {
    if (simulated) return true;
    final p = await currentPosition();
    if (p == null) return false;
    _at = p;
    notifyListeners();
    return true;
  }

  @override
  void dispose() {
    _timer?.cancel();
    _sub?.cancel();
    super.dispose();
  }
}
