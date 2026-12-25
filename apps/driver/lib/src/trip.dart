import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'package:url_launcher/url_launcher.dart';
import 'data.dart';
import 'gps.dart';

/// The ride under way. It shows one next step at a time.
class TripScreen extends ConsumerStatefulWidget {
  const TripScreen({super.key, required this.ride, required this.gps});
  final Ride ride;
  final Gps gps;
  @override
  ConsumerState<TripScreen> createState() => _TripScreenState();
}

class _TripScreenState extends ConsumerState<TripScreen> {
  final _otp = TextEditingController();

  @override
  void dispose() {
    _otp.dispose();
    super.dispose();
  }

  Future<void> _step(String step, [Json? body]) async {
    // Arrival and the end of a trip are checked against the driver's position, so the server gets the latest first.
    if (step == 'arrive' || step == 'complete') await widget.gps.flush();
    await ref.read(apiProvider).post('/driver/rides/${widget.ride.id}/$step', body);
    ref.invalidate(driverProvider);
    ref.invalidate(earningsProvider);
    await ref.read(driverProvider.future);
  }

  Future<void> _navigate(LatLng to) async {
    final uri = Uri.parse('https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${to.latitude},${to.longitude}');
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) && mounted) toast(context, context.t.unexpected);
  }

  void _giveUp() {
    final t = context.t;
    final reasons = {
      'vehicle_problem': t.rsVehicle,
      'cannot_reach_pickup': t.rsReach,
      'personal_emergency': t.rsPersonal,
      if (widget.ride.status == 'driver_arrived') 'passenger_no_show': t.rsNoShow,
      'other': t.rsOther,
    };
    sheet<void>(context, title: t.giveUpRide, children: (c) => [
      Text(t.giveUpBody),
      const SizedBox(height: 12),
      for (final e in reasons.entries)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: ActionButton(e.value, () async {
            await _step('cancel', {'reason': e.key});
            if (c.mounted) Navigator.pop(c);
          }, quiet: true),
        ),
      ActionButton(t.keepRide, () async => Navigator.pop(c)),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final scheme = Theme.of(context).colorScheme;
    final r = widget.ride;
    final target = r.onTrip ? r.dropoff : r.pickup;
    final (title, address) = switch (r.status) {
      'driver_assigned' || 'driver_approaching' => (t.goToPickup, r.pickupAddress),
      'driver_arrived' => (t.waitPassenger, r.pickupAddress),
      'otp_verified' => (t.startTripTitle, r.dropoffAddress),
      'payment_pending' => (t.collectCash(context.money(r.raw['collect_minor'] as num, r.currency)), r.dropoffAddress),
      _ => (t.goToDestination, r.dropoffAddress),
    };
    final passenger = r.raw['passenger'] as Json;
    final earning = (r.raw['earning'] as Json)['net_minor'] as num;

    return ListenableBuilder(
      listenable: widget.gps,
      builder: (context, _) {
        final at = widget.gps.position;
        return MapWithPanel(
          map: NavukaMap(
            center: at,
            route: r.toPickup ? const [] : r.route,
            fit: [at, target],
            fitKey: Object.hash(r.status, const Distance().distance(at, target) ~/ 700),
            pins: [
              if (!r.onTrip) MapPin(r.pickup, Icons.person, Brand.marigold),
              for (final s in r.stops) MapPin(s.point, Icons.circle, scheme.primary, size: 24),
              MapPin(r.dropoff, Icons.flag, const Color(0xFFD9730D)),
              MapPin(at, categoryIcon(r.category), scheme.primary, size: 42),
            ],
          ),
          panel: ListView(padding: const EdgeInsets.all(16), children: [
            Semantics(liveRegion: true, header: true, child: Text(title, style: text.headlineSmall)),
            const SizedBox(height: 2),
            Text(address, style: text.bodyLarge),
            const SizedBox(height: 14),
            ...switch (r.status) {
              'driver_assigned' || 'driver_approaching' => [
                ActionButton(t.arrived, () => _step('arrive')),
                const SizedBox(height: 8),
                ActionButton(t.navigate, () => _navigate(r.pickup), icon: Icons.navigation_outlined, quiet: true),
              ],
              'driver_arrived' => [
                TextField(
                  key: const Key('otp'),
                  controller: _otp,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(4)],
                  style: text.headlineSmall!.copyWith(letterSpacing: 6),
                  decoration: InputDecoration(labelText: t.askCode),
                  onChanged: (_) => setState(() {}),
                ),
                const SizedBox(height: 10),
                ActionButton(t.checkCode, _otp.text.length != 4 ? null : () => _step('verify-otp', {'otp': _otp.text})),
              ],
              'otp_verified' => [ActionButton(t.startTrip, () => _step('start'))],
              'payment_pending' => [ActionButton(t.cashReceived, () => _step('confirm-cash'), icon: Icons.payments_outlined)],
              _ => [
                ActionButton(t.completeTrip, () => _step('complete')),
                const SizedBox(height: 8),
                ActionButton(t.navigate, () => _navigate(r.dropoff), icon: Icons.navigation_outlined, quiet: true),
              ],
            },
            const Divider(height: 32),
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(t.forPassenger('${passenger['name']}'), style: text.titleMedium),
                  if (r.isParcel) Text(t.parcelFor('${r.raw['parcel']['recipient_name']}', '${r.raw['parcel']['description']}')),
                  Text('${t.youEarn(context.money(earning, r.currency))} · ${context.method(r.method)}'),
                ]),
              ),
              if (passenger['rating'] != null) Text('★ ${passenger['rating']}', style: text.titleMedium),
            ]),
            const SizedBox(height: 12),
            if (r.withDriver)
              Wrap(spacing: 8, runSpacing: 8, children: [
                ActionButton(t.message, () async => open(context, ChatScreen(r.id, title: '${passenger['name']}')), icon: Icons.chat_bubble_outline, quiet: true, expand: false),
                ActionButton(t.safety, () => showSafety(context, ref, r.id, more: (c) => [
                  const SizedBox(height: 10),
                  ActionButton(t.reportIncident, () async {
                    Navigator.pop(c);
                    await showReport(context, ref, r.id, kind: 'other');
                  }, quiet: true),
                ]), icon: Icons.shield_outlined, quiet: true, danger: true, expand: false),
              ]),
            if (r.toPickup || r.status == 'driver_arrived') TextButton(onPressed: _giveUp, child: Text(t.giveUpRide)),
            if (widget.gps.simulated) Padding(padding: const EdgeInsets.only(top: 8), child: Text(t.demoGps, style: text.bodySmall!.copyWith(color: scheme.onSurfaceVariant))),
          ]),
        );
      },
    );
  }
}
