import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';

Future<Place?> pickPlace(BuildContext context, {required String title, LatLng? near}) =>
    Navigator.of(context).push(MaterialPageRoute<Place>(builder: (_) => PlacePicker(title: title, near: near ?? cityCentre)));

class PlacePicker extends ConsumerStatefulWidget {
  const PlacePicker({super.key, required this.title, required this.near});
  final String title;
  final LatLng near;
  @override
  ConsumerState<PlacePicker> createState() => _PlacePickerState();
}

class _PlacePickerState extends ConsumerState<PlacePicker> {
  Timer? _wait;
  String _query = '';
  AsyncValue<List<Place>>? _found;

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  void _typed(String v) {
    _wait?.cancel();
    _query = v.trim();
    if (_query.length < 2) return setState(() => _found = null);
    _wait = Timer(const Duration(milliseconds: 250), _search);
  }

  Future<void> _search() async {
    final q = _query;
    setState(() => _found = const AsyncLoading());
    final r = await AsyncValue.guard(() async {
      final all = await ref.read(apiProvider).list('/places/search?q=${Uri.encodeQueryComponent(q)}&lat=${widget.near.latitude}&lng=${widget.near.longitude}');
      return all.map(Place.fromJson).toList();
    });
    if (mounted && q == _query) setState(() => _found = r); // a slow answer to an older search is dropped
  }

  Future<void> _here() async {
    final at = await currentPosition();
    if (!mounted) return;
    if (at == null) return toast(context, context.t.locationDenied);
    final api = ref.read(apiProvider);
    final area = await api.get('/service-area?lat=${at.latitude}&lng=${at.longitude}', auth: false) as Json;
    if (!mounted) return;
    if (area['served'] != true) return toast(context, context.t.outsideArea);
    final p = await placeAt(api, at);
    if (mounted) Navigator.pop(context, p);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    Widget row(IconData icon, String title, String? sub, VoidCallback onTap) =>
        ListTile(contentPadding: EdgeInsets.zero, leading: Icon(icon), title: Text(title), subtitle: sub == null || sub == title ? null : Text(sub), onTap: onTap);
    void choose(Place p) => Navigator.pop(context, p);
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: Body(children: [
        TextField(key: const Key('place-search'), autofocus: true, textInputAction: TextInputAction.search, decoration: InputDecoration(labelText: t.searchPlace, prefixIcon: const Icon(Icons.search)), onChanged: _typed),
        const SizedBox(height: 8),
        if (_found != null)
          Loaded(
            _found!,
            retry: _search,
            builder: (all) => all.isEmpty ? Empty(t.noPlaces) : Column(children: [for (final p in all) row(Icons.location_on_outlined, p.name, p.address, () => choose(p))]),
          )
        else ...[
          ActionButton(t.useCurrentLocation, _here, icon: Icons.my_location, quiet: true),
          const SizedBox(height: 8),
          for (final p in ref.watch(savedPlacesProvider).value ?? const <Json>[])
            row(Icons.star_outline, '${p['label']}', '${p['address']}', () => choose(Place('${p['address']}', '${p['address']}', Place.fromJson(p).point))),
          for (final p in ref.watch(recentPlacesProvider).value ?? const <Place>[]) row(Icons.history, p.name, null, () => choose(p)),
        ],
        row(Icons.map_outlined, t.chooseOnMap, null, () async {
          final p = await Navigator.of(context).push(MaterialPageRoute<Place>(builder: (_) => _MapPicker(start: widget.near)));
          if (p != null && context.mounted) Navigator.pop(context, p);
        }),
      ]),
    );
  }
}

class _MapPicker extends ConsumerStatefulWidget {
  const _MapPicker({required this.start});
  final LatLng start;
  @override
  ConsumerState<_MapPicker> createState() => _MapPickerState();
}

class _MapPickerState extends ConsumerState<_MapPicker> {
  late LatLng _at = widget.start;
  Place? _place;
  Timer? _wait;

  @override
  void initState() {
    super.initState();
    _name();
  }

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  Future<void> _name() async {
    final at = _at;
    try {
      final p = await placeAt(ref.read(apiProvider), at);
      if (mounted && at == _at) setState(() => _place = p);
    } on ApiException catch (e) {
      if (mounted) toast(context, context.problem(e));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(context.t.moveMap)),
    body: Column(children: [
      Expanded(
        child: Stack(alignment: Alignment.center, children: [
          NavukaMap(
            center: widget.start,
            zoom: 15,
            onMoved: (at) {
              _wait?.cancel();
              setState(() {
                _at = at;
                _place = null;
              });
              _wait = Timer(const Duration(milliseconds: 400), _name);
            },
          ),
          // The tip of the pin marks the centre of the map.
          const IgnorePointer(child: Padding(padding: EdgeInsets.only(bottom: 44), child: Icon(Icons.location_on, size: 48, color: Color(0xFFD9730D)))),
        ]),
      ),
      SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: [
            Text(_place?.name ?? '…', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 12),
            ActionButton(context.t.usePoint, _place == null ? null : () async => Navigator.pop(context, _place)),
          ]),
        ),
      ),
    ]),
  );
}
