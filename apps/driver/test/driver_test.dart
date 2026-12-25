import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'package:navuka_driver/src/gps.dart';
import 'package:navuka_driver/src/offer.dart';

class _Store implements TokenStore {
  String? _value = 'r';
  @override
  Future<String?> read(String key) async => _value;
  @override
  Future<void> write(String key, String? value) async => _value = value;
}

final calls = <String>[];
ApiClient fakeApi() => ApiClient(_Store(), client: MockClient((q) async {
  calls.add(q.url.path);
  final data = q.url.path.endsWith('/refresh') ? {'access_token': 'a', 'refresh_token': 'r', 'expires_in': 900} : <Object>[];
  return http.Response(jsonEncode({'data': data}), 200);
}));

Json ride(String status) => {
  'id': 'x', 'code': 'NV1', 'status': status, 'category_code': 'economy', 'category_name': 'Car', 'pickup_address': 'A', 'dropoff_address': 'B',
  'pickup_lat': 12.98, 'pickup_lng': 77.60, 'dropoff_lat': 12.98, 'dropoff_lng': 77.61, 'stops': [], 'route': [[12.98, 77.60], [12.98, 77.61]],
  'currency': 'INR', 'total_minor': 9500, 'payment_method': 'cash', 'created_at': '2026-01-01T00:00:00Z',
};

void main() {
  setUp(calls.clear);

  testWidgets('a request shows what the driver earns, and closes when its time runs out', (tester) async {
    final offer = Offer.fromJson({
      'id': 'o1', 'seconds_left': 0.6, 'category_code': 'economy', 'category_name': 'Car', 'net_minor': 7650, 'currency': 'INR', 'payment_method': 'upi',
      'pickup_distance_metres': 1400, 'pickup_eta_seconds': 340, 'distance_metres': 2000, 'pickup_address': 'MG Road', 'dropoff_address': 'Cubbon Park',
    });
    await tester.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(fakeApi()), liveProvider.overrideWithValue(null)],
      child: MaterialApp(localizationsDelegates: const [Strings.delegate], home: Scaffold(body: OfferCard(offer: offer))),
    ));
    await tester.pump();
    expect(find.text('You earn ₹76.50'), findsOneWidget);
    expect(tester.widget<FilledButton>(find.byType(FilledButton)).onPressed, isNotNull);
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 700)));
    await tester.pump(const Duration(milliseconds: 300));
    expect(tester.widget<FilledButton>(find.byType(FilledButton)).onPressed, isNull);
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 6));
  });

  testWidgets('demonstration positions go to the pickup point, then along the route, and are marked simulated', (tester) async {
    final gps = Gps(fakeApi(), null, simulated: true, start: const LatLng(12.975, 77.60));
    addTearDown(gps.dispose);
    expect(gps.payload['simulated'], true);
    gps.update(online: true, ride: Ride.fromJson(ride('driver_approaching')));
    await tester.pump(const Duration(seconds: 1));
    expect(const Distance().distance(gps.position, const LatLng(12.975, 77.60)), closeTo(55, 3));
    for (var i = 0; i < 20; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(gps.position, const LatLng(12.98, 77.60));
    gps.update(online: true, ride: Ride.fromJson(ride('in_progress')));
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(gps.position, const LatLng(12.98, 77.61));
    gps.update(online: false);
    final sent = calls.length;
    await tester.pump(const Duration(seconds: 20));
    expect(calls.length, sent, reason: 'no position leaves the phone while offline');
  });
}
