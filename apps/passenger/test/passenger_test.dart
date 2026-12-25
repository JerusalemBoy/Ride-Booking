import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'package:navuka_passenger/src/fares.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Store implements TokenStore {
  @override
  Future<String?> read(String key) async => 'r';
  @override
  Future<void> write(String key, String? value) async {}
}

Json _fare(int total) => {
  for (final k in ['base', 'distance', 'time', 'minimum_adjustment', 'surge', 'waiting', 'booking_fee', 'discount', 'tax', 'dues', 'credit', 'rounding']) '${k}_minor': k == 'base' ? total : 0,
  'surge_multiplier': 1, 'tax_bps': 500, 'promotion_code': null, 'total_minor': total,
};
Json _option(String code, String name, int total, int? eta) => {
  'category': code, 'name': name, 'service': 'ride', 'seats': 1, 'is_electric': false, 'duration_seconds': 700, 'pickup_eta_seconds': eta, 'fare': _fare(total),
  'charges': {'free_waiting_seconds': 180, 'waiting_minute_minor': 100, 'cancel_grace_seconds': 120, 'cancel_percent': 10, 'cancel_max_minor': 10000},
};

void main() {
  testWidgets('booking sends the quote and the choice, never a price', (tester) async {
    SharedPreferences.setMockInitialValues({'payment_method': 'upi'});
    final preferences = await SharedPreferences.getInstance();
    Json? booked;
    final api = ApiClient(_Store(), client: MockClient((q) async {
      http.Response send(int s, Object b) => http.Response.bytes(utf8.encode(jsonEncode(b)), s);
      if (q.url.path.endsWith('/refresh')) return send(200, {'data': {'access_token': 'a', 'refresh_token': 'r', 'expires_in': 900}});
      if (q.url.path.endsWith('/quotes')) {
        return send(201, {'data': {'id': 'q1', 'expires_at': '2030-01-01T00:00:00Z', 'currency': 'INR', 'distance_metres': 4000, 'route': [[12.97, 77.60], [12.98, 77.64]], 'route_simulated': true, 'promo_code': null, 'options': [_option('bike', 'Bike', 5000, null), _option('economy', 'Car', 11100, 120)]}});
      }
      booked = jsonDecode(q.body) as Json;
      return send(409, {'error': {'code': 'QUOTE_EXPIRED', 'message': 'This fare has expired.'}});
    }));
    await tester.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), liveProvider.overrideWithValue(null), preferencesProvider.overrideWithValue(preferences)],
      child: MaterialApp(localizationsDelegates: const [Strings.delegate], home: const FaresScreen(stops: [Place('MG Road', 'MG Road', LatLng(12.97, 77.60)), Place('Indiranagar', 'Indiranagar', LatLng(12.98, 77.64))])),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    // The car is chosen first, because no bike is free nearby.
    await tester.tap(find.text('Book Car, ₹111'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(booked, {'quote_id': 'q1', 'category': 'economy', 'payment_method': 'upi'});
    expect(find.text('Refresh fares'), findsOneWidget, reason: 'an expired fare cannot be booked again');
    await tester.pumpWidget(const SizedBox());
  });
}
