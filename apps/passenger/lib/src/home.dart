import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'account.dart';
import 'data.dart';
import 'fares.dart';
import 'places.dart';
import 'ride.dart';
import 'trips.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;
  @override
  Widget build(BuildContext context) => Scaffold(
    body: IndexedStack(index: _tab, children: [const HomeTab(), if (_tab == 1) const TripsTab() else const SizedBox(), if (_tab == 2) const AccountTab() else const SizedBox()]),
    bottomNavigationBar: NavigationBar(
      selectedIndex: _tab,
      onDestinationSelected: (i) => setState(() => _tab = i),
      destinations: [
        NavigationDestination(icon: const Icon(Icons.near_me_outlined), selectedIcon: const Icon(Icons.near_me), label: context.t.navHome),
        NavigationDestination(icon: const Icon(Icons.receipt_long_outlined), selectedIcon: const Icon(Icons.receipt_long), label: context.t.navTrips),
        NavigationDestination(icon: const Icon(Icons.person_outline), selectedIcon: const Icon(Icons.person), label: context.t.navAccount),
      ],
    ),
  );
}

class HomeTab extends ConsumerStatefulWidget {
  const HomeTab({super.key});
  @override
  ConsumerState<HomeTab> createState() => _HomeTabState();
}

class _HomeTabState extends ConsumerState<HomeTab> {
  Place? _pickup;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    final api = ref.read(apiProvider);
    try {
      // Uses the location only if it was allowed before. The button asks for permission.
      final here = await currentPosition(ask: false);
      final served = here != null && (await api.get('/service-area?lat=${here.latitude}&lng=${here.longitude}', auth: false) as Json)['served'] == true;
      final place = await placeAt(api, served ? here : cityCentre);
      if (mounted && _pickup == null) setState(() => _pickup = place);
    } on ApiException {
      // The pickup row stays empty and can be filled by hand.
    }
  }

  Future<void> _choosePickup() async {
    final p = await pickPlace(context, title: context.t.pickup, near: _pickup?.point);
    if (p != null && mounted) setState(() => _pickup = p);
  }

  Future<void> _go([Place? to]) async {
    final from = _pickup ?? await pickPlace(context, title: context.t.pickup);
    if (from == null || !mounted) return;
    setState(() => _pickup = from);
    final dest = to ?? await pickPlace(context, title: context.t.whereTo, near: from.point);
    if (dest != null && mounted) open(context, FaresScreen(stops: [from, dest]));
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final scheme = Theme.of(context).colorScheme;
    final at = _pickup?.point ?? cityCentre;
    final nearby = ref.watch(nearbyProvider(at)).value ?? const [];
    final active = ref.watch(activeRidesProvider).value ?? const [];
    final saved = ref.watch(savedPlacesProvider).value ?? const [];
    final recent = ref.watch(recentPlacesProvider).value ?? const [];

    final map = NavukaMap(
      center: at,
      pins: [
        for (final d in nearby) MapPin(Place.fromJson({...d, 'address': ''}).point, categoryIcon('${d['category']}'), scheme.primary, size: 28),
        MapPin(at, Icons.person, Brand.marigold, size: 38),
      ],
    );
    final panel = ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      children: [
        for (final r in active)
          Card(
            color: scheme.primary,
            margin: const EdgeInsets.only(bottom: 12),
            child: ListTile(
              textColor: scheme.onPrimary,
              iconColor: scheme.onPrimary,
              leading: Icon(categoryIcon(r.category)),
              title: Text(context.rideStatus(r.status), style: const TextStyle(fontWeight: FontWeight.w600)),
              subtitle: Text(r.dropoffAddress, maxLines: 1, overflow: TextOverflow.ellipsis),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => open(context, RideScreen(r.id)),
            ),
          ),
        Material(
          color: scheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(14),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: _go,
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Row(children: [const Icon(Icons.search), const SizedBox(width: 12), Expanded(child: Text(t.whereTo, style: text.titleLarge))]),
            ),
          ),
        ),
        ListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 6),
          leading: Icon(Icons.trip_origin, color: scheme.primary, size: 20),
          title: Text(t.pickupFrom, style: text.bodySmall),
          subtitle: Text(_pickup?.name ?? t.searchPlace, style: text.titleMedium),
          trailing: const Icon(Icons.edit_outlined, size: 20),
          onTap: _choosePickup,
        ),
        const Divider(),
        for (final p in saved)
          _PlaceRow(icon: p['label'] == 'Home' ? Icons.home_outlined : p['label'] == 'Work' ? Icons.work_outline : Icons.star_outline, title: '${p['label']}', subtitle: '${p['address']}', onTap: () => _go(Place('${p['address']}', '${p['address']}', Place.fromJson(p).point))),
        for (final p in recent) _PlaceRow(icon: Icons.history, title: p.name, onTap: () => _go(p)),
        if (nearby.isNotEmpty) Padding(padding: const EdgeInsets.fromLTRB(6, 10, 6, 0), child: Text(t.nearbyVehicles(nearby.length), style: text.bodySmall!.copyWith(color: scheme.onSurfaceVariant))),
      ],
    );
    return MapWithPanel(map: map, panel: panel, actions: const [NotificationBell()]);
  }
}

class _PlaceRow extends StatelessWidget {
  const _PlaceRow({required this.icon, required this.title, this.subtitle, required this.onTap});
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 6),
    leading: Icon(icon),
    title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
    subtitle: subtitle == null ? null : Text(subtitle!, maxLines: 1, overflow: TextOverflow.ellipsis),
    onTap: onTap,
  );
}
