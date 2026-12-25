import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';
import 'places.dart';
import 'ride.dart';

final _offers = FutureProvider.autoDispose<List<Json>>((ref) => ref.watch(apiProvider).list('/promotions'));

class FaresScreen extends ConsumerStatefulWidget {
  const FaresScreen({super.key, required this.stops});
  final List<Place> stops;
  @override
  ConsumerState<FaresScreen> createState() => _FaresScreenState();
}

class _FaresScreenState extends ConsumerState<FaresScreen> {
  late List<Place> _stops = widget.stops;
  AsyncValue<Quote> _quote = const AsyncLoading();
  String? _category, _promo;
  DateTime? _when;
  bool _expired = false;
  Timer? _expiry;
  int _request = 0;
  late String _method = ref.read(preferencesProvider).getString('payment_method') ?? 'cash';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _expiry?.cancel();
    super.dispose();
  }

  Future<Quote> _fetch(String? promo) async {
    final json = await ref.read(apiProvider).post('/quotes', {
      'stops': [for (final s in _stops) s.toStop()],
      if (_when != null) 'scheduled_for': _when!.toUtc().toIso8601String(),
      'promo_code': ?promo,
    });
    return Quote.fromJson(json as Json);
  }

  Future<void> _load() async {
    final mine = ++_request;
    setState(() => _quote = const AsyncLoading());
    final q = await AsyncValue.guard(() => _fetch(_promo));
    if (mounted && mine == _request) _show(q);
  }

  void _show(AsyncValue<Quote> q) {
    _expiry?.cancel();
    setState(() {
      _quote = q;
      _expired = false;
      final options = q.value?.options ?? const <QuoteOption>[];
      if (!options.any((o) => o.category == _category)) _category = (options.where((o) => o.pickupEtaSeconds != null).firstOrNull ?? options.firstOrNull)?.category;
    });
    // Timed on this device from arrival. The server holds a fare for 10 minutes and has the last word.
    if (q.hasValue) _expiry = Timer(const Duration(minutes: 9, seconds: 45), () => setState(() => _expired = true));
  }

  Future<void> _usePromo(String code) async {
    final q = await _fetch(code); // throws with the reason if the code does not apply; the current fares stay
    if (!mounted) return;
    _promo = q.promoCode;
    _show(AsyncData(q));
  }

  Future<void> _schedule() async {
    final first = DateTime.now().add(const Duration(minutes: 35));
    final date = await showDatePicker(context: context, initialDate: _when ?? first, firstDate: DateUtils.dateOnly(first), lastDate: DateTime.now().add(const Duration(days: 7)));
    if (date == null || !mounted) return;
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(_when ?? first));
    if (time == null || !mounted) return;
    final at = DateTime(date.year, date.month, date.day, time.hour, time.minute);
    final ahead = at.difference(DateTime.now());
    if (ahead < const Duration(minutes: 30) || ahead > const Duration(days: 7)) return toast(context, context.t.scheduleRule);
    _when = at;
    _load();
  }

  Future<void> _book(Quote q, QuoteOption o) async {
    Json? parcel;
    if (o.service == 'parcel') {
      parcel = await sheet<Json>(context, title: context.t.parcelTitle, children: (c) => [const _ParcelForm()]);
      if (parcel == null) return;
    }
    try {
      final ride = await ref.read(apiProvider).post('/rides', {'quote_id': q.id, 'category': o.category, 'payment_method': _method, 'parcel': ?parcel}) as Json;
      ref.invalidate(activeRidesProvider);
      if (!mounted) return;
      Navigator.of(context)
        ..popUntil((r) => r.isFirst)
        ..push(MaterialPageRoute<void>(builder: (_) => RideScreen('${ride['id']}')));
    } on ApiException catch (e) {
      if (e.code == 'QUOTE_EXPIRED' && mounted) setState(() => _expired = true);
      rethrow;
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final scheme = Theme.of(context).colorScheme;
    final quote = _quote.value;
    final option = quote?.options.where((o) => o.category == _category).firstOrNull;
    String price(QuoteOption o) => context.money(o.fare.total, quote!.currency);

    return Scaffold(
      body: MapWithPanel(
        back: true,
        mapShare: 32,
        map: NavukaMap(
          center: _stops.first.point,
          route: quote?.route ?? const [],
          fit: [for (final s in _stops) s.point, ...?quote?.route],
          fitKey: Object.hash(quote?.id, _stops.length),
          pins: [
            MapPin(_stops.first.point, Icons.person, Brand.marigold),
            for (final s in _stops.skip(1).take(_stops.length - 2)) MapPin(s.point, Icons.circle, scheme.primary, size: 24),
            MapPin(_stops.last.point, Icons.flag, const Color(0xFFD9730D)),
          ],
        ),
        panel: Column(children: [
          Expanded(
            child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 12), children: [
              InkWell(
                onTap: () async {
                  final next = await Navigator.of(context).push(MaterialPageRoute<List<Place>>(builder: (_) => _EditStops(_stops)));
                  if (next == null) return;
                  _stops = next;
                  _load();
                },
                child: Row(children: [
                  Expanded(child: RouteLines(_stops.first.name, _stops.last.name, stops: [for (final s in _stops.skip(1).take(_stops.length - 2)) s.name])),
                  Tooltip(message: t.addStop, child: const Icon(Icons.add_location_alt_outlined)),
                ]),
              ),
              const Divider(height: 24),
              Loaded(
                _quote,
                retry: _load,
                builder: (q) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  if (q.routeSimulated) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(t.simulatedRoute, style: text.bodySmall!.copyWith(color: scheme.onSurfaceVariant))),
                  RadioGroup<String>(
                    groupValue: _category,
                    onChanged: (v) => setState(() => _category = v),
                    child: Column(children: [
                      for (final o in q.options)
                        RadioListTile<String>(
                          value: o.category,
                          selected: o.category == _category,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                          title: Row(children: [
                            Icon(categoryIcon(o.category), size: 24),
                            const SizedBox(width: 10),
                            Expanded(child: Text(o.name, style: text.titleMedium)),
                            Text(price(o), style: text.titleMedium),
                          ]),
                          subtitle: Text([
                            if (_when == null) o.pickupEtaSeconds == null ? t.noneNearby : t.minutesAway(minutes(o.pickupEtaSeconds!)),
                            t.tripMinutes(minutes(o.durationSeconds)),
                            if (o.service != 'parcel') t.seatsN(o.seats),
                            if (o.electric) t.electric,
                          ].join(' · ')),
                        ),
                    ]),
                  ),
                  if (option != null)
                    TextButton.icon(
                      icon: const Icon(Icons.receipt_long_outlined),
                      label: Text(t.fareDetails),
                      onPressed: () => sheet<void>(context, title: '${option.name}, ${price(option)}', children: (c) => [
                        FareLines(option.fare, q.currency),
                        const SizedBox(height: 16),
                        Text(t.waitingPolicy('${(option.charges['free_waiting_seconds'] as int) ~/ 60}', context.money(option.charges['waiting_minute_minor'] as num, q.currency))),
                        const SizedBox(height: 8),
                        Text(t.cancelPolicy('${(option.charges['cancel_grace_seconds'] as int) ~/ 60}', '${option.charges['cancel_percent']}', context.money(option.charges['cancel_max_minor'] as num, q.currency))),
                      ]),
                    ),
                ]),
              ),
            ]),
          ),
          if (option != null)
            Material(
              elevation: 6,
              color: scheme.surface,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: Column(children: [
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(children: [
                      TextButton.icon(icon: Icon(methodIcon(_method)), label: Text(context.method(_method)), onPressed: _chooseMethod),
                      TextButton.icon(icon: const Icon(Icons.sell_outlined), label: Text(_promo ?? t.offers), onPressed: _choosePromo),
                      TextButton.icon(
                        icon: const Icon(Icons.schedule),
                        label: Text(_when == null ? t.now : context.dateTime(_when!)),
                        onPressed: _when == null
                            ? _schedule
                            : () => sheet<void>(context, title: t.schedule, children: (c) => [
                                ActionButton(t.now, () async {
                                  Navigator.pop(c);
                                  _when = null;
                                  _load();
                                }),
                                const SizedBox(height: 8),
                                ActionButton(t.chooseDate, () async {
                                  Navigator.pop(c);
                                  await _schedule();
                                }, quiet: true),
                              ]),
                      ),
                    ]),
                  ),
                  if (_expired) ...[Text(t.fareExpired), const SizedBox(height: 6), ActionButton(t.refreshFares, _load)] else ActionButton(_when == null ? t.bookName(option.name, price(option)) : t.scheduleName(option.name, price(option)), () => _book(quote!, option)),
                ]),
              ),
            ),
        ]),
      ),
    );
  }

  void _chooseMethod() => sheet<void>(context, title: context.t.payWith, children: (c) => [
    for (final m in const ['cash', 'upi', 'card', 'wallet'])
      ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Icon(methodIcon(m)),
        title: Text(c.method(m)),
        trailing: m == _method ? const Icon(Icons.check) : null,
        onTap: () {
          setState(() => _method = m);
          ref.read(preferencesProvider).setString('payment_method', m);
          Navigator.pop(c);
        },
      ),
  ]);

  Future<void> _choosePromo() async {
    final code = TextEditingController(text: _promo);
    await sheet<void>(context, title: context.t.offers, children: (c) {
      Future<void> use(String v) async {
        await _usePromo(v);
        if (c.mounted) Navigator.pop(c); // the button on the fares screen now shows the code
      }

      return [
        TextField(controller: code, textCapitalization: TextCapitalization.characters, decoration: InputDecoration(labelText: c.t.promoCode)),
        const SizedBox(height: 12),
        ActionButton(c.t.apply, () async {
          if (code.text.trim().length >= 2) await use(code.text.trim());
        }),
        if (_promo != null)
          TextButton(
            onPressed: () {
              Navigator.pop(c);
              _promo = null;
              _load();
            },
            child: Text(c.t.remove),
          ),
        const SizedBox(height: 12),
        Consumer(
          builder: (_, ref, _) => Loaded(
            ref.watch(_offers),
            retry: () => ref.invalidate(_offers),
            builder: (all) => all.isEmpty
                ? Text(c.t.noOffers)
                : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    for (final p in all) ...[Text('${p['title']}'), const SizedBox(height: 6), ActionButton(c.t.useOffer('${p['code']}'), () => use('${p['code']}'), quiet: true), const SizedBox(height: 12)],
                  ]),
          ),
        ),
      ];
    });
  }
}

class _EditStops extends StatefulWidget {
  const _EditStops(this.stops);
  final List<Place> stops;
  @override
  State<_EditStops> createState() => _EditStopsState();
}

class _EditStopsState extends State<_EditStops> {
  late final _stops = [...widget.stops];

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    String label(int i) => i == 0 ? t.pickup : i == _stops.length - 1 ? t.destination : t.stopN(i);
    return Scaffold(
      appBar: AppBar(title: Text(t.addStop)),
      body: Body(children: [
        for (final (i, s) in _stops.indexed)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(label(i), style: Theme.of(context).textTheme.bodySmall),
            subtitle: Text(s.name, style: Theme.of(context).textTheme.titleMedium),
            trailing: i > 0 && i < _stops.length - 1 ? IconButton(tooltip: t.remove, icon: const Icon(Icons.close), onPressed: () => setState(() => _stops.removeAt(i))) : null,
            onTap: () async {
              final p = await pickPlace(context, title: label(i), near: _stops.first.point);
              if (p != null) setState(() => _stops[i] = p);
            },
          ),
        if (_stops.length < 5)
          ActionButton(t.addStop, () async {
            final p = await pickPlace(context, title: t.addStop, near: _stops.first.point);
            if (p != null) setState(() => _stops.insert(_stops.length - 1, p));
          }, icon: Icons.add, quiet: true),
        const SizedBox(height: 12),
        ActionButton(t.seeFares, () async => Navigator.pop(context, _stops)),
      ]),
    );
  }
}

class _ParcelForm extends StatefulWidget {
  const _ParcelForm();
  @override
  State<_ParcelForm> createState() => _ParcelFormState();
}

class _ParcelFormState extends State<_ParcelForm> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController(), _phone = TextEditingController(text: '+91 '), _what = TextEditingController();
  @override
  void dispose() {
    for (final c in [_name, _phone, _what]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    Widget field(TextEditingController c, String label, {int max = 80, int min = 1, TextInputType? type}) => Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextFormField(controller: c, maxLength: max, keyboardType: type, decoration: InputDecoration(labelText: label, counterText: ''), validator: (v) => v!.trim().length < min ? t.required : null),
    );
    return Form(
      key: _form,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        field(_name, t.recipientName),
        field(_phone, t.recipientPhone, max: 20, min: 8, type: TextInputType.phone),
        field(_what, t.parcelWhat, max: 200),
        Text(t.parcelRule),
        const SizedBox(height: 16),
        ActionButton(t.next, () async {
          if (_form.currentState!.validate()) Navigator.pop(context, <String, dynamic>{'recipient_name': _name.text.trim(), 'recipient_phone': _phone.text.trim(), 'description': _what.text.trim()});
        }),
      ]),
    );
  }
}
