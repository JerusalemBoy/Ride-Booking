import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'account.dart';
import 'data.dart';
import 'earnings.dart';
import 'gps.dart';
import 'offer.dart';
import 'registration.dart';
import 'trip.dart';

class DriverHome extends ConsumerWidget {
  const DriverHome({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final value = ref.watch(driverProvider);
    if (!value.hasValue) return Scaffold(body: SafeArea(child: Loaded(value, retry: () => ref.invalidate(driverProvider), builder: (_) => const SizedBox())));
    final me = value.requireValue;
    if (me['registered'] != true) return const RegistrationScreen(first: true);
    if (me['verification_status'] != 'approved' && me['live_ride'] == null) return const ApplicationScreen();
    return const _Shell();
  }
}

class _Shell extends ConsumerStatefulWidget {
  const _Shell();
  @override
  ConsumerState<_Shell> createState() => _ShellState();
}

class _ShellState extends ConsumerState<_Shell> {
  int _tab = 0;
  late final Gps _gps;

  @override
  void initState() {
    super.initState();
    final me = ref.read(driverProvider).requireValue;
    final at = (me['location'] ?? me['city_center']) as Json;
    _gps = Gps(ref.read(apiProvider), ref.read(liveProvider), simulated: me['demo_mode'] == true, start: LatLng((at['lat'] as num).toDouble(), (at['lng'] as num).toDouble()));
  }

  @override
  void dispose() {
    _gps.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final me = ref.watch(driverProvider).requireValue;
    final ride = me['live_ride'] == null ? null : Ride.fromJson(me['live_ride'] as Json);
    _gps.update(online: me['is_online'] == true, ride: ride);
    return Scaffold(
      body: IndexedStack(index: _tab, children: [
        ride == null ? _Waiting(me, _gps) : TripScreen(key: ValueKey(ride.id), ride: ride, gps: _gps),
        if (_tab == 1) const EarningsTab() else const SizedBox(),
        if (_tab == 2) const DriverTripsTab() else const SizedBox(),
        if (_tab == 3) const DriverAccountTab() else const SizedBox(),
      ]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.near_me_outlined), selectedIcon: const Icon(Icons.near_me), label: t.navHome),
          NavigationDestination(icon: const Icon(Icons.account_balance_wallet_outlined), selectedIcon: const Icon(Icons.account_balance_wallet), label: t.navEarnings),
          NavigationDestination(icon: const Icon(Icons.receipt_long_outlined), selectedIcon: const Icon(Icons.receipt_long), label: t.navTrips),
          NavigationDestination(icon: const Icon(Icons.person_outline), selectedIcon: const Icon(Icons.person), label: t.navAccount),
        ],
      ),
    );
  }
}

/// Between rides: the online switch, today's earnings and incoming requests.
class _Waiting extends ConsumerWidget {
  const _Waiting(this.me, this.gps);
  final Json me;
  final Gps gps;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final scheme = Theme.of(context).colorScheme;
    final online = me['is_online'] == true;
    final offers = online ? ref.watch(offersProvider).value ?? const <Offer>[] : const <Offer>[];
    final offer = offers.firstOrNull;
    final today = ref.watch(earningsProvider).value;

    Future<void> toggle() async {
      final api = ref.read(apiProvider);
      if (!online && !await gps.locate()) {
        if (context.mounted) toast(context, t.locationDenied);
        return;
      }
      await api.put('/driver/online', {'online': !online, if (!online) 'location': gps.payload});
      ref.invalidate(driverProvider);
      await ref.read(driverProvider.future);
    }

    return ListenableBuilder(
      listenable: gps,
      builder: (context, _) => MapWithPanel(
        actions: const [NotificationBell()],
        mapShare: offer == null ? 50 : 34,
        map: NavukaMap(
          center: gps.position,
          pins: [
            if (offer != null) MapPin(LatLng((offer.raw['pickup_lat'] as num).toDouble(), (offer.raw['pickup_lng'] as num).toDouble()), Icons.person, Brand.marigold),
            MapPin(gps.position, categoryIcon('${((me['vehicle']?['categories'] as List?) ?? const ['economy']).first}'), scheme.primary, size: 42),
          ],
          fit: [if (offer != null) ...[LatLng((offer.raw['pickup_lat'] as num).toDouble(), (offer.raw['pickup_lng'] as num).toDouble()), gps.position]],
          fitKey: offer?.id,
        ),
        panel: offer != null
            ? OfferCard(key: ValueKey(offer.id), offer: offer)
            : ListView(padding: const EdgeInsets.all(16), children: [
                Row(children: [
                  Container(width: 14, height: 14, decoration: BoxDecoration(shape: BoxShape.circle, color: online ? const Color(0xFF1E8E4E) : scheme.outline)),
                  const SizedBox(width: 10),
                  Expanded(child: Semantics(liveRegion: true, header: true, child: Text(online ? t.youAreOnline : t.youAreOffline, style: text.headlineSmall))),
                ]),
                const SizedBox(height: 6),
                Text(online ? t.waitingRequests : t.offlineBody),
                if (gps.simulated) Padding(padding: const EdgeInsets.only(top: 6), child: Text(t.demoGps, style: text.bodySmall!.copyWith(color: scheme.onSurfaceVariant))),
                if ((me['missing'] as List? ?? const []).isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Text(t.vsExpired, style: text.titleMedium),
                  const SizedBox(height: 8),
                  ActionButton(t.openDocuments, () async => open(context, const DocumentsScreen()), quiet: true),
                ],
                const SizedBox(height: 16),
                ActionButton(online ? t.goOffline : t.goOnline, toggle, quiet: online, icon: Icons.power_settings_new),
                if (today != null) ...[
                  const Divider(height: 36),
                  Line(t.today, context.money(today['today_minor'] as num, '${today['currency']}'), strong: true),
                  Text(t.tripsTodayN('${today['trips_today']}')),
                ],
              ]),
      ),
    );
  }
}
