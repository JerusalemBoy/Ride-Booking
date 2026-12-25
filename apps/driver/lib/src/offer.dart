import 'dart:async';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';

/// One request with its countdown. What the driver earns is the first thing they read.
class OfferCard extends ConsumerStatefulWidget {
  const OfferCard({super.key, required this.offer});
  final Offer offer;
  @override
  ConsumerState<OfferCard> createState() => _OfferCardState();
}

class _OfferCardState extends ConsumerState<OfferCard> {
  late final _endsAt = widget.offer.endsAt; // the first reading; later ones only repeat it
  late final int _full = _left.clamp(1, 600);
  late final Timer _timer;
  int get _left => (_endsAt.difference(DateTime.now()).inMilliseconds / 1000).ceil().clamp(0, 600);

  @override
  void initState() {
    super.initState();
    HapticFeedback.heavyImpact();
    SystemSound.play(SystemSoundType.alert);
    _timer = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (_left == 0) ref.invalidate(offersProvider);
      setState(() {});
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  Future<void> _answer(String what) async {
    try {
      await ref.read(apiProvider).post('/driver/offers/${widget.offer.id}/$what');
    } finally {
      ref.invalidate(offersProvider);
      ref.invalidate(driverProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final o = widget.offer.raw;
    final left = _left;
    return Column(children: [
      LinearProgressIndicator(value: left / _full, minHeight: 8, color: Brand.marigold, semanticsLabel: t.secondsLeft(left)),
      Expanded(
        child: ListView(padding: const EdgeInsets.all(16), children: [
          Row(children: [
            Icon(categoryIcon('${o['category_code']}')),
            const SizedBox(width: 8),
            Expanded(child: Semantics(liveRegion: true, child: Text(t.newRequest('${o['category_name']}'), style: text.titleMedium))),
            Text(t.secondsLeft(left)),
          ]),
          const SizedBox(height: 8),
          Text(t.youEarn(context.money(o['net_minor'] as num, '${o['currency']}')), style: text.headlineMedium!.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text('${t.pickupAway(km(o['pickup_distance_metres'] as num), minutes(o['pickup_eta_seconds'] as num))} · ${t.tripLength(km(o['distance_metres'] as num))} · ${context.method('${o['payment_method']}')}'),
          const SizedBox(height: 12),
          RouteLines('${o['pickup_address']}', '${o['dropoff_address']}'),
        ]),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Row(children: [
          Expanded(child: ActionButton(t.decline, left == 0 ? null : () => _answer('reject'), quiet: true)),
          const SizedBox(width: 12),
          Expanded(flex: 2, child: ActionButton(t.accept, left == 0 ? null : () => _answer('accept'))),
        ]),
      ),
    ]);
  }
}
