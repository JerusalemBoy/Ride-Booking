import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

/// Asks for permission only when a person uses a feature that needs it. Null means refused, off or timed out.
/// With [ask] off it only uses permission that was already given.
Future<LatLng?> currentPosition({bool ask = true}) async {
  try {
    if (!await Geolocator.isLocationServiceEnabled()) return null;
    var p = await Geolocator.checkPermission();
    if (p == LocationPermission.denied && ask) p = await Geolocator.requestPermission();
    if (p == LocationPermission.denied || p == LocationPermission.deniedForever) return null;
    final at = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(timeLimit: Duration(seconds: 12)));
    return LatLng(at.latitude, at.longitude);
  } on Exception {
    return null;
  }
}

Stream<Position> positionStream() =>
    Geolocator.getPositionStream(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, distanceFilter: 10));
