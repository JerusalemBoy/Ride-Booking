import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';

class EarningsTab extends ConsumerWidget {
  const EarningsTab({super.key});

  String _kind(BuildContext c, Object? k) => switch (k) {
    'fare' => c.t.kFare,
    'commission' => c.t.kCommission,
    'cash_collected' => c.t.kCash,
    'cancellation_fee' => c.t.kCancelFee,
    'bonus' => c.t.kBonus,
    'subscription' => c.t.kSubscription,
    'payout' => c.t.kPayout,
    _ => c.t.kAdjustment,
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(t.navEarnings)),
      body: PagedList(
        path: '/driver/transactions',
        empty: t.noTransactions,
        header: Loaded(
          ref.watch(earningsProvider),
          retry: () => ref.invalidate(earningsProvider),
          builder: (e) {
            final currency = '${e['currency']}';
            final balance = e['balance_minor'] as num;
            final open = e['open_payout'] as Json?;
            final linked = ref.watch(driverProvider).value?['payout_linked'] == true;
            return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Panel(children: [
                Text(t.today),
                Text(context.money(e['today_minor'] as num, currency), style: text.displaySmall!.copyWith(fontWeight: FontWeight.w700)),
                Text(t.tripsTodayN('${e['trips_today']}')),
                const Divider(height: 24),
                Line(t.thisWeek, context.money(e['week_minor'] as num, currency)),
                Line(t.thisMonth, context.money(e['month_minor'] as num, currency)),
              ]),
              Panel(title: t.last7Days, children: [DailyBars((e['daily'] as List).cast<Json>(), currency)]),
              Panel(children: [
                Line(t.balance, context.money(balance, currency), strong: true),
                Text(t.balanceBody, style: text.bodySmall),
                const SizedBox(height: 12),
                if (open != null)
                  Text(t.withdrawOpen(context.money(open['amount_minor'] as num, currency)))
                else if (!linked)
                  ActionButton(t.linkAccount, () async {
                    await ref.read(apiProvider).put('/driver/payout-account');
                    ref.invalidate(driverProvider);
                  }, quiet: true)
                else
                  ActionButton(t.withdraw(context.money(balance < 0 ? 0 : balance, currency)), balance < 10000 ? null : () async {
                    await ref.read(apiProvider).post('/driver/payouts');
                    ref.invalidate(earningsProvider);
                  }),
                const SizedBox(height: 8),
                Text(t.withdrawDemo, style: text.bodySmall),
              ]),
              Text(t.transactions, style: text.titleMedium),
            ]);
          },
        ),
        row: (context, x, _) => ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(_kind(context, x['kind'])),
          subtitle: Text([if (x['code'] != null) t.rideCode('${x['code']}'), context.dateTime(DateTime.parse('${x['created_at']}'))].join(' · ')),
          trailing: Text(context.money(x['amount_minor'] as num, '${x['currency']}'), style: text.titleMedium),
        ),
      ),
    );
  }
}

/// Net earnings for each of the last seven days. Every bar carries its value, so no axis is needed.
class DailyBars extends StatelessWidget {
  const DailyBars(this.days, this.currency, {super.key});
  final List<Json> days;
  final String currency;
  @override
  Widget build(BuildContext context) {
    final top = days.map((d) => d['net_minor'] as num).fold<num>(1, (a, b) => b > a ? b : a);
    final colour = Theme.of(context).brightness == Brightness.dark ? const Color(0xFF2A9FB3) : const Color(0xFF007B9E);
    return Column(children: [
      for (final d in days)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 3),
          child: Row(children: [
            SizedBox(width: 48, child: Text(context.weekday(DateTime.parse('${d['day']}')))),
            Expanded(
              child: Align(
                alignment: Alignment.centerLeft,
                child: FractionallySizedBox(
                  widthFactor: ((d['net_minor'] as num) / top).clamp(0.005, 1).toDouble(),
                  child: Container(height: 14, decoration: BoxDecoration(color: colour, borderRadius: const BorderRadius.horizontal(right: Radius.circular(4)))),
                ),
              ),
            ),
            const SizedBox(width: 10),
            SizedBox(width: 84, child: Text(context.money(d['net_minor'] as num, currency), textAlign: TextAlign.right, style: const TextStyle(fontFeatures: [FontFeature.tabularFigures()]))),
          ]),
        ),
    ]);
  }
}

class DriverTripsTab extends StatelessWidget {
  const DriverTripsTab({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(context.t.navTrips)),
    body: PagedList(
      path: '/driver/rides',
      empty: context.t.noTrips,
      row: (context, j, reload) {
        final r = Ride.fromJson(j);
        return Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            leading: Icon(categoryIcon(r.category)),
            title: Text(r.dropoffAddress, maxLines: 1, overflow: TextOverflow.ellipsis),
            subtitle: Text('${context.dateTime(r.createdAt)}\n${context.rideStatus(r.status)}'),
            isThreeLine: true,
            trailing: r.finished ? Text(context.money((j['earning'] as Json)['net_minor'] as num, r.currency), style: Theme.of(context).textTheme.titleMedium) : null,
            onTap: () async {
              await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => _TripDetails(r)));
              reload();
            },
          ),
        );
      },
    ),
  );
}

class _TripDetails extends ConsumerStatefulWidget {
  const _TripDetails(this.ride);
  final Ride ride;
  @override
  ConsumerState<_TripDetails> createState() => _TripDetailsState();
}

class _TripDetailsState extends ConsumerState<_TripDetails> {
  late bool _rated = widget.ride.myRating != null;
  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final r = widget.ride;
    final e = r.raw['earning'] as Json;
    return Scaffold(
      appBar: AppBar(title: Text(t.rideCode(r.code))),
      body: Body(children: [
        Panel(title: context.rideStatus(r.status), children: [
          Text(context.dateTime(r.createdAt)),
          const SizedBox(height: 8),
          RouteLines(r.pickupAddress, r.dropoffAddress, stops: [for (final s in r.stops) s.name]),
          if (r.finished) ...[
            const Divider(height: 24),
            Line(t.kFare, context.money(e['gross_minor'] as num, r.currency)),
            Line(t.kCommission, context.money(-(e['commission_minor'] as num), r.currency)),
            Line(t.navEarnings, context.money(e['net_minor'] as num, r.currency), strong: true),
            if ((r.raw['collect_minor'] as num) > 0) Line(t.kCash, context.money(r.raw['collect_minor'] as num, r.currency)),
          ],
        ]),
        if (r.finished && !_rated) RatingPanel(ride: r, title: t.ratePassenger, onDone: () => setState(() => _rated = true)),
        ActionButton(t.reportIncident, () => showReport(context, ref, r.id, kind: 'other'), quiet: true),
      ]),
    );
  }
}
