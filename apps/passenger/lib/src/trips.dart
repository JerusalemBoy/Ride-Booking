import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'ride.dart';

class TripsTab extends StatelessWidget {
  const TripsTab({super.key});
  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final tabs = [('active', t.tabActive, t.noTripsActive), ('upcoming', t.tabUpcoming, t.noTripsUpcoming), ('completed', t.tabCompleted, t.noTripsCompleted), ('cancelled', t.tabCancelled, t.noTripsCancelled)];
    return DefaultTabController(
      length: tabs.length,
      initialIndex: 2,
      child: Scaffold(
        appBar: AppBar(title: Text(t.navTrips), bottom: TabBar(isScrollable: true, tabAlignment: TabAlignment.start, tabs: [for (final (_, label, _) in tabs) Tab(text: label)])),
        body: TabBarView(children: [for (final (scope, _, empty) in tabs) PagedList(path: '/rides?scope=$scope', empty: empty, row: (context, j, reload) => _TripRow(Ride.fromJson(j), reload))]),
      ),
    );
  }
}

class _TripRow extends ConsumerWidget {
  const _TripRow(this.r, this.reload);
  final Ride r;
  final VoidCallback reload;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Card(
    margin: const EdgeInsets.only(bottom: 10),
    child: ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      leading: Icon(categoryIcon(r.category)),
      title: Text(r.dropoffAddress, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text('${context.dateTime(r.scheduledFor ?? r.createdAt)}\n${context.rideStatus(r.status)}'),
      isThreeLine: true,
      trailing: r.status == 'cancelled' ? null : Text(context.money(r.total, r.currency), style: Theme.of(context).textTheme.titleMedium),
      onTap: () async {
        await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => RideScreen(r.id)));
        reload();
      },
    ),
  );
}
