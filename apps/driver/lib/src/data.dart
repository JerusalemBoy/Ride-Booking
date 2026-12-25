import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:navuka_core/navuka_core.dart';

/// Everything the driver's home depends on: approval, documents, online state and the live ride.
final driverProvider = FutureProvider.autoDispose<Json>((ref) async {
  refreshOn(ref, (e) => e.name == 'ride:updated' || e.name == 'notification:new', every: const Duration(seconds: 15));
  return await ref.watch(apiProvider).get('/driver/me') as Json;
});

final offersProvider = FutureProvider.autoDispose<List<Offer>>((ref) async {
  refreshOn(ref, (e) => e.name.startsWith('offer:'), every: const Duration(seconds: 5));
  return [for (final o in await ref.watch(apiProvider).list('/driver/offers')) Offer.fromJson(o)];
});

final earningsProvider = FutureProvider.autoDispose<Json>((ref) async {
  refreshOn(ref, (e) => e.name == 'ride:updated' || e.name == 'notification:new', every: const Duration(seconds: 60));
  return await ref.watch(apiProvider).get('/driver/earnings') as Json;
});

final registrationOptionsProvider = FutureProvider.autoDispose<Json>((ref) async => await ref.watch(apiProvider).get('/driver/registration-options') as Json);
