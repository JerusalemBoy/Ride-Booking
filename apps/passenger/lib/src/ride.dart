import 'dart:async';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';
import 'fares.dart';

class RideScreen extends ConsumerStatefulWidget {
  const RideScreen(this.id, {super.key});
  final String id;
  @override
  ConsumerState<RideScreen> createState() => _RideScreenState();
}

class _RideScreenState extends ConsumerState<RideScreen> {
  late final Live? _live = ref.read(liveProvider);
  StreamSubscription<LiveEvent>? _sub;
  LatLng? _driverAt;
  int? _eta;

  @override
  void initState() {
    super.initState();
    _live?.watchRide(widget.id);
    _sub = _live?.events.where((e) => e.name == 'ride:location' && e.data['ride_id'] == widget.id).listen((e) {
      setState(() {
        _driverAt = LatLng((e.data['lat'] as num).toDouble(), (e.data['lng'] as num).toDouble());
        _eta = (e.data['eta_seconds'] as num?)?.round();
      });
    });
  }

  @override
  void dispose() {
    _sub?.cancel();
    _live?.unwatchRide(widget.id);
    super.dispose();
  }

  void _reload() => ref.invalidate(rideProvider(widget.id));

  @override
  Widget build(BuildContext context) {
    final value = ref.watch(rideProvider(widget.id));
    return Scaffold(
      appBar: value.hasValue && !(value.value!.finished || value.value!.status == 'cancelled') ? null : AppBar(title: value.hasValue ? Text(context.t.rideCode(value.value!.code)) : null),
      body: Loaded(value, retry: _reload, builder: (r) => r.finished || r.status == 'cancelled' ? _After(r, reload: _reload) : _during(r)),
    );
  }

  Widget _during(Ride r) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final scheme = Theme.of(context).colorScheme;
    final driver = r.driver;
    final at = _driverAt ?? driver?.position;
    final target = r.onTrip ? r.dropoff : r.pickup;
    // Until the first live position arrives, estimate from the speed the route assumes.
    final eta = _eta ?? (at == null ? null : (const Distance().distance(at, target) * 1.3 * (r.raw['duration_seconds'] as int) / (r.raw['distance_metres'] as int)).round());
    return MapWithPanel(
      back: true,
      mapShare: 45,
      map: NavukaMap(
        center: r.pickup,
        route: r.toPickup ? const [] : r.route,
        fit: r.toPickup && at != null ? [at, r.pickup] : r.onTrip && at != null ? [at, r.dropoff] : [r.pickup, r.dropoff],
        // Fits again when the stage changes, and as the driver gets clearly nearer.
        fitKey: Object.hash(r.status, driver?.id, eta == null ? null : eta ~/ 90),
        pins: [
          MapPin(r.pickup, Icons.person, Brand.marigold),
          for (final s in r.stops) MapPin(s.point, Icons.circle, scheme.primary, size: 24),
          MapPin(r.dropoff, Icons.flag, const Color(0xFFD9730D)),
          if (at != null) MapPin(at, categoryIcon(r.category), scheme.primary, size: 42),
        ],
      ),
      panel: ListView(padding: const EdgeInsets.all(16), children: [
        Semantics(liveRegion: true, header: true, child: Text(context.rideStatus(r.status), style: text.headlineSmall)),
        if (r.status == 'requested') ...[
          const SizedBox(height: 4),
          Text(t.scheduledFor(context.dateTime(r.scheduledFor!)), style: text.titleMedium),
          Text(t.scheduledBody),
        ],
        if (r.searching) ...[const SizedBox(height: 12), LinearProgressIndicator(borderRadius: BorderRadius.circular(4)), const SizedBox(height: 12), Text(t.searchingBody)],
        if (eta != null && (r.toPickup || r.onTrip)) Text(r.onTrip ? t.etaDropoff(minutes(eta)) : t.etaPickup(minutes(eta)), style: text.bodyLarge),
        if (driver != null && r.raw['driver']['location']?['simulated'] == true) Text(t.simulatedPosition, style: text.bodySmall!.copyWith(color: scheme.onSurfaceVariant)),
        if (r.otp != null) ...[
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: Brand.marigold, borderRadius: BorderRadius.circular(14)),
            child: DefaultTextStyle.merge(
              style: const TextStyle(color: Brand.ink),
              child: Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t.yourCode, style: text.titleMedium!.copyWith(color: Brand.ink)), Text(t.codeAdvice, style: text.bodySmall!.copyWith(color: Brand.ink))])),
                const SizedBox(width: 12),
                Text(r.otp!, semanticsLabel: r.otp!.split('').join(' '), style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w700, letterSpacing: 4, color: Brand.ink)),
              ]),
            ),
          ),
        ],
        if (driver != null) ...[
          const SizedBox(height: 14),
          Row(children: [
            CircleAvatar(radius: 24, backgroundColor: scheme.surfaceContainerHighest, child: Text(driver.name.characters.first, style: text.titleMedium)),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(driver.name, style: text.titleMedium), Text(driver.rating == null ? t.newDriver : '★ ${driver.rating}'), Text(driver.vehicle, style: text.bodySmall)])),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(border: Border.all(color: scheme.onSurface, width: 2), borderRadius: BorderRadius.circular(8)),
              child: Text(driver.plate, style: text.titleMedium),
            ),
          ]),
          const SizedBox(height: 14),
          Wrap(spacing: 8, runSpacing: 8, children: [
            ActionButton(t.message, () async => open(context, ChatScreen(r.id, title: driver.name)), icon: Icons.chat_bubble_outline, quiet: true, expand: false),
            ActionButton(t.shareTrip, () async {
              final link = await ref.read(apiProvider).post('/rides/${r.id}/share') as Json;
              await Clipboard.setData(ClipboardData(text: '${link['url']}'));
              if (mounted) toast(context, t.linkCopied);
            }, icon: Icons.ios_share, quiet: true, expand: false),
            ActionButton(t.safety, () => showSafety(context, ref, r.id, more: (c) => [
              const SizedBox(height: 10),
              ActionButton(t.reportProblem, () async {
                Navigator.pop(c);
                await showReport(context, ref, r.id);
              }, quiet: true),
            ]), icon: Icons.shield_outlined, quiet: true, danger: true, expand: false),
          ]),
        ],
        const Divider(height: 32),
        RouteLines(r.pickupAddress, r.dropoffAddress, stops: [for (final s in r.stops) s.name]),
        const SizedBox(height: 8),
        Line('${r.categoryName}, ${context.method(r.method)}', context.money(r.total, r.currency), strong: true),
        if (r.isParcel) Text(t.parcelFor('${r.raw['parcel']['recipient_name']}', '${r.raw['parcel']['description']}')),
        if (r.canCancel) ...[const SizedBox(height: 16), ActionButton(t.cancelRide, () => _cancel(r), quiet: true, danger: true)],
      ]),
    );
  }

  Future<void> _cancel(Ride r) async {
    final t = context.t;
    final api = ref.read(apiProvider);
    final cost = await api.get('/rides/${r.id}/cancellation') as Json;
    if (!mounted) return;
    final fee = cost['fee_minor'] as int;
    await sheet<void>(context, title: t.cancelRide, children: (c) => [
      Text(fee == 0 ? t.cancelFree : t.cancelFee(context.money(fee, r.currency))),
      const SizedBox(height: 14),
      for (final reason in [t.reasonPlans, t.reasonWait, t.reasonMistake, if (r.driver != null) t.reasonDriver])
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: ActionButton(reason, () async {
            try {
              await api.post('/rides/${r.id}/cancel', {'reason': reason, 'accepted_fee_minor': fee});
              if (c.mounted) Navigator.pop(c);
            } on ApiException catch (e) {
              if (e.code != 'CANCELLATION_FEE_CHANGED') rethrow;
              // The free period ended while the sheet was open: show the new cost before cancelling.
              if (c.mounted) Navigator.pop(c);
              if (mounted) unawaited(_cancel(r));
            }
            _reload();
            ref.invalidate(activeRidesProvider);
          }, quiet: true),
        ),
      ActionButton(t.keepRide, () async => Navigator.pop(c)),
    ]);
  }
}

/// What a passenger sees once a ride has ended: payment, receipt, rating and help.
class _After extends ConsumerWidget {
  const _After(this.r, {required this.reload});
  final Ride r;
  final VoidCallback reload;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final api = ref.read(apiProvider);
    final cancelled = r.status == 'cancelled';
    final due = r.status == 'payment_pending' && r.payment?['status'] == 'pending';
    return Body(
      onRefresh: () => ref.refresh(rideProvider(r.id).future),
      children: [
        Semantics(liveRegion: true, header: true, child: Text(context.rideStatus(r.status), style: text.headlineSmall)),
        Text(context.dateTime(r.createdAt)),
        const SizedBox(height: 16),
        if (cancelled) Panel(children: [Text(r.raw['cancel_reason'] == 'no_driver_found' ? t.noDriverFound : '${r.raw['cancel_reason'] ?? ''}'.replaceAll('_', ' '))]),
        if (due)
          Panel(children: [
            if (r.method == 'cash')
              Text(t.payCashBody(context.money(r.total, r.currency)), style: text.titleMedium)
            else ...[
              if (r.payment?['last_failure'] != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(t.payFailed)),
              ActionButton(t.payNow(context.money(r.total, r.currency)), () => _pay(context, ref), icon: methodIcon(r.method)),
              const SizedBox(height: 8),
              ActionButton(t.switchCash, () async {
                await api.post('/payments/${r.payment!['id']}/switch-to-cash');
                reload();
              }, quiet: true),
            ],
          ]),
        if (!cancelled && r.myRating == null && r.driver != null) RatingPanel(key: ValueKey(r.id), ride: r, title: t.rateDriver(r.driver!.name.split(' ').first), onDone: reload),
        Panel(title: cancelled ? null : t.receipt, children: [
          RouteLines(r.pickupAddress, r.dropoffAddress, stops: [for (final s in r.stops) s.name]),
          const Divider(height: 24),
          Line(r.categoryName, '${km(r.raw['distance_metres'] as num)} km'),
          if (r.driver != null) Line(r.driver!.name, r.driver!.plate),
          if (r.myRating != null) Line(t.starsN(r.myRating!), '★' * r.myRating!),
          if (!cancelled) ...[
            const Divider(height: 24),
            FareLines(Fare.fromJson(r.raw['fare'] as Json), r.currency),
            if (r.payment?['status'] == 'succeeded') Text(t.paidWith(context.method(r.method))),
          ],
        ]),
        ActionButton(t.bookAgain, () async => open(context, FaresScreen(stops: [Place(r.pickupAddress, r.pickupAddress, r.pickup), ...r.stops, Place(r.dropoffAddress, r.dropoffAddress, r.dropoff)])), icon: Icons.replay, quiet: true),
        const SizedBox(height: 8),
        if (r.status == 'payment_completed' || r.status == 'payment_pending')
          ActionButton(t.problemFare, () => showTextForm(
            context,
            title: t.problemFare,
            label: t.reportWhat,
            body: t.disputeBody,
            done: t.disputeSent,
            submit: (v) async {
              await api.post('/rides/${r.id}/dispute', {'subject': '${t.rideCode(r.code)}: ${t.problemFare}', 'body': v});
              reload();
            },
          ), quiet: true),
        if (r.driver != null) ...[
          const SizedBox(height: 8),
          ActionButton(t.reportProblem, () => showReport(context, ref, r.id, kind: 'other'), quiet: true),
          const SizedBox(height: 8),
          ActionButton(t.blockDriver, () async {
            await api.post('/rides/${r.id}/block-driver');
            if (context.mounted) toast(context, t.blockedDone);
          }, quiet: true, danger: true),
        ],
      ],
    );
  }

  Future<void> _pay(BuildContext context, WidgetRef ref) async {
    final api = ref.read(apiProvider);
    final t = context.t;
    final order = await api.post('/payments/${r.payment!['id']}/checkout') as Json;
    if (!context.mounted) return;
    // A real gateway opens its own checkout here. The app never sees card or UPI details.
    await sheet<void>(context, title: t.gatewayTitle, children: (c) {
      Future<void> answer(String outcome) async {
        await api.post('/demo/gateway/${order['order_id']}', {'outcome': outcome});
        if (c.mounted) Navigator.pop(c);
        reload();
      }

      return [
        Text(context.money(order['amount_minor'] as num, r.currency), style: Theme.of(c).textTheme.headlineSmall),
        const SizedBox(height: 6),
        Text(t.gatewayBody),
        const SizedBox(height: 16),
        ActionButton(t.gatewayApprove, () => answer('success')),
        const SizedBox(height: 8),
        ActionButton(t.gatewayDecline, () => answer('failure'), quiet: true),
      ];
    });
  }
}
