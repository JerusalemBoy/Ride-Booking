import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:navuka_core/navuka_core.dart';

const cityCentre = LatLng(12.9755, 77.6068);

final savedPlacesProvider = FutureProvider.autoDispose<List<Json>>((ref) => ref.watch(apiProvider).list('/me/places'));

/// Destinations of finished rides, newest first, without repeats.
final recentPlacesProvider = FutureProvider.autoDispose<List<Place>>((ref) async {
  final rides = await ref.watch(apiProvider).list('/rides?scope=completed&per_page=20');
  final seen = <String>{};
  return [
    for (final r in rides.map(Ride.fromJson))
      if (seen.add(r.dropoffAddress)) Place(r.dropoffAddress, r.dropoffAddress, r.dropoff),
  ].take(4).toList();
});

final activeRidesProvider = FutureProvider.autoDispose<List<Ride>>((ref) async {
  refreshOn(ref, (e) => e.name == 'ride:updated', every: const Duration(seconds: 20));
  return [for (final r in await ref.watch(apiProvider).list('/rides?scope=active')) Ride.fromJson(r)];
});

final rideProvider = FutureProvider.autoDispose.family<Ride, String>((ref, id) async {
  refreshOn(ref, (e) => e.name == 'ride:updated' && e.data['ride_id'] == id, every: const Duration(seconds: 8));
  return Ride.fromJson(await ref.watch(apiProvider).get('/rides/$id') as Json);
});

final nearbyProvider = FutureProvider.autoDispose.family<List<Json>, LatLng>((ref, at) {
  refreshOn(ref, (_) => false, every: const Duration(seconds: 15));
  return ref.watch(apiProvider).list('/drivers/nearby?lat=${at.latitude}&lng=${at.longitude}');
});

Future<Place> placeAt(ApiClient api, LatLng at) async =>
    Place.fromJson(await api.get('/places/reverse?lat=${at.latitude}&lng=${at.longitude}') as Json);
