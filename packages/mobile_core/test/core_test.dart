import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';

class MemoryStore implements TokenStore {
  MemoryStore([this.refresh]);
  String? refresh;
  @override
  Future<String?> read(String key) async => refresh;
  @override
  Future<void> write(String key, String? value) async => refresh = value;
}

http.Response reply(int status, Object body) => http.Response.bytes(utf8.encode(jsonEncode(body)), status);
Json tokens(int n) => {'data': {'access_token': 'a$n', 'refresh_token': 'r$n', 'expires_in': 900}};

void main() {
  test('calls made together share one refresh, because a refresh token works once', () async {
    var refreshes = 0;
    final api = ApiClient(MemoryStore('r0'), client: MockClient((q) async {
      if (q.url.path.endsWith('/auth/refresh')) return reply(200, tokens(++refreshes));
      return q.headers['authorization'] == 'Bearer a1' ? reply(200, {'data': []}) : reply(401, {'error': {'code': 'UNAUTHENTICATED', 'message': ''}});
    }));
    await Future.wait([api.list('/a'), api.list('/b'), api.list('/c')]);
    expect(refreshes, 1);
  });

  test('a session ended by the server signs the person out', () async {
    final store = MemoryStore('r0');
    var signedOut = false;
    final api = ApiClient(store, client: MockClient((_) async => reply(401, {'error': {'code': 'SESSION_ENDED', 'message': 'x'}})))..onSignedOut = () => signedOut = true;
    await expectLater(api.get('/me'), throwsA(isA<ApiException>()));
    expect((signedOut, store.refresh), (true, null));
  });

  test('losing the connection keeps the session', () async {
    final store = MemoryStore('r0');
    final api = ApiClient(store, client: MockClient((_) async => throw const SocketException('down')));
    await expectLater(api.get('/me'), throwsA(isA<ApiException>().having((e) => e.offline, 'offline', true)));
    expect(store.refresh, 'r0');
  });

  test('fare lines leave out zero charges, show discounts as negative and add up to the total', () {
    final fare = Fare.fromJson({
      'base_minor': 2000, 'distance_minor': 2138, 'time_minor': 584, 'minimum_adjustment_minor': 0, 'surge_minor': 0, 'surge_multiplier': 1, 'waiting_minor': 0, 'booking_fee_minor': 0,
      'discount_minor': 2361, 'promotion_code': 'WELCOME50', 'tax_minor': 118, 'tax_bps': 500, 'dues_minor': 0, 'credit_minor': 0, 'rounding_minor': 21, 'total_minor': 2500,
    });
    expect(fare.lines.map((l) => l.kind), ['base', 'distance', 'time', 'discount', 'tax', 'rounding']);
    expect(fare.lines.fold(0, (s, l) => s + l.minor), fare.total);
  });

  test('English and Hindi have the same texts, with the same placeholders', () {
    Json read(String l) => jsonDecode(File('lib/l10n/$l.arb').readAsStringSync()) as Json;
    final (en, hi) = (read('en'), read('hi'));
    final keys = en.keys.where((k) => !k.startsWith('@')).toSet();
    expect(hi.keys.where((k) => !k.startsWith('@')).toSet(), keys);
    Set<String> holes(Object? s) => RegExp(r'\{(\w+)[},]').allMatches('$s').map((m) => m[1]!).toSet();
    for (final k in keys) {
      expect(holes(hi[k]), holes(en[k]), reason: k);
    }
  });

  testWidgets('an action runs once however often it is tapped, and reports a failure', (tester) async {
    var runs = 0;
    await tester.pumpWidget(MaterialApp(
      localizationsDelegates: const [Strings.delegate],
      home: Scaffold(body: ActionButton('Go', () async {
        runs++;
        await Future<void>.delayed(const Duration(seconds: 1));
        throw const ApiException('RIDE_TAKEN', 'This ride has gone to another driver.');
      })),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Go'));
    await tester.pump();
    await tester.tap(find.text('Go'), warnIfMissed: false);
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(runs, 1);
    expect(find.text('This ride has gone to another driver.'), findsOneWidget);
  });
}
