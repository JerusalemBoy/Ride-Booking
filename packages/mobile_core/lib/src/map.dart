import 'package:material_ui/material_ui.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'api.dart';
import 'format.dart';
import 'theme.dart';

class MapPin {
  const MapPin(this.point, this.icon, this.color, {this.size = 34, this.turns = 0});
  final LatLng point;
  final IconData icon;
  final Color color;
  final double size, turns;
}

/// A map with pins and an optional route. It fits what it shows, and fits again only when [fitKey] changes.
class NavukaMap extends StatefulWidget {
  const NavukaMap({super.key, this.center = const LatLng(12.9755, 77.6068), this.zoom = 14, this.pins = const [], this.route = const [], this.fit = const [], this.fitKey, this.padding = const EdgeInsets.all(48), this.onMoved});
  final LatLng center;
  final double zoom;
  final List<MapPin> pins;
  final List<LatLng> route, fit;
  final Object? fitKey;
  final EdgeInsets padding;
  final ValueChanged<LatLng>? onMoved;
  @override
  State<NavukaMap> createState() => _NavukaMapState();
}

class _NavukaMapState extends State<NavukaMap> {
  final _controller = MapController();
  bool _ready = false;

  void _fit() {
    if (!_ready || !mounted) return;
    if (widget.fit.length > 1) {
      _controller.fitCamera(CameraFit.coordinates(coordinates: widget.fit, padding: widget.padding, maxZoom: 16));
    } else {
      _controller.move(widget.fit.firstOrNull ?? widget.center, widget.zoom);
    }
  }

  @override
  void didUpdateWidget(NavukaMap old) {
    super.didUpdateWidget(old);
    if (old.fitKey != widget.fitKey || (widget.fit.isEmpty && old.center != widget.center)) WidgetsBinding.instance.addPostFrameCallback((_) => _fit());
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      label: context.t.mapLabel,
      child: FlutterMap(
        mapController: _controller,
        options: MapOptions(
          initialCenter: widget.center,
          initialZoom: widget.zoom,
          minZoom: 4,
          maxZoom: 18,
          backgroundColor: dark ? const Color(0xFF16292E) : const Color(0xFFDFE8E8),
          interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
          onMapReady: () {
            _ready = true;
            WidgetsBinding.instance.addPostFrameCallback((_) => _fit());
          },
          onPositionChanged: (camera, byHand) {
            if (byHand) widget.onMoved?.call(camera.center);
          },
        ),
        children: [
          TileLayer(urlTemplate: Config.tileUrl, userAgentPackageName: 'app.navuka', tileBuilder: dark ? darkModeTileBuilder : null, evictErrorTileStrategy: EvictErrorTileStrategy.notVisibleRespectMargin),
          if (widget.route.length > 1)
            PolylineLayer(polylines: [Polyline(points: widget.route, strokeWidth: 5, color: scheme.primary, borderStrokeWidth: 2, borderColor: scheme.surface)]),
          MarkerLayer(
            markers: [
              for (final p in widget.pins)
                Marker(
                  point: p.point,
                  width: p.size,
                  height: p.size,
                  child: DecoratedBox(
                    decoration: BoxDecoration(color: p.color, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
                    child: Icon(p.icon, size: p.size * .56, color: p.color.computeLuminance() > .45 ? Brand.ink : Colors.white),
                  ),
                ),
            ],
          ),
          Align(
            alignment: Alignment.topRight,
            child: Container(
              color: scheme.surface.withValues(alpha: .85),
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              child: const Text('© OpenStreetMap contributors', style: TextStyle(fontSize: 11)),
            ),
          ),
        ],
      ),
    );
  }
}
