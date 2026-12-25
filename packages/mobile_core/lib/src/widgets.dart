import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'format.dart';
import 'models.dart';
import 'session.dart';
import 'theme.dart';

/// The Navuka mark: a boat hull under a rising point, which together read as a map pin.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 48});
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: const _MarkPainter());
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 64);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 64, 64), const Radius.circular(15)), Paint()..color = Brand.river);
    canvas.drawCircle(const Offset(32, 20), 8, Paint()..color = Brand.marigold);
    final hull = Path()
      ..moveTo(11, 32)
      ..cubicTo(16, 35, 23.5, 36.5, 32, 36.5)
      ..cubicTo(40.5, 36.5, 48, 35, 53, 32)
      ..cubicTo(51.5, 44, 43.5, 52, 32, 52)
      ..cubicTo(20.5, 52, 12.5, 44, 11, 32)
      ..close();
    canvas.drawPath(hull, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(_) => false;
}

/// Always visible in demo mode.
class DemoBanner extends ConsumerWidget {
  const DemoBanner({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (ref.watch(sessionProvider).value?['demo_mode'] != true) return const SizedBox.shrink();
    return Material(
      color: Brand.marigold,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
          child: Text(context.t.demoBanner, textAlign: TextAlign.center, style: const TextStyle(color: Brand.ink, fontSize: 14, fontWeight: FontWeight.w500)),
        ),
      ),
    );
  }
}

void toast(BuildContext context, String text) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(text)));

/// A button that runs one call at a time, shows that it is working, and reports a failure in plain words.
class ActionButton extends StatefulWidget {
  const ActionButton(this.label, this.onPressed, {super.key, this.icon, this.quiet = false, this.danger = false, this.expand = true});
  final String label;
  final Future<void> Function()? onPressed;
  final IconData? icon;
  final bool quiet, danger, expand;
  @override
  State<ActionButton> createState() => _ActionButtonState();
}

class _ActionButtonState extends State<ActionButton> {
  bool _busy = false;

  Future<void> _run() async {
    setState(() => _busy = true);
    ScaffoldMessenger.maybeOf(context)?.hideCurrentSnackBar(); // an old problem must not stay beside a new result
    try {
      await widget.onPressed!();
    } catch (e) {
      if (mounted) toast(context, context.problem(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final press = _busy || widget.onPressed == null ? null : _run;
    final scheme = Theme.of(context).colorScheme;
    final child = Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (_busy)
          const Padding(padding: EdgeInsets.only(right: 10), child: SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2.5)))
        else if (widget.icon != null)
          Padding(padding: const EdgeInsets.only(right: 8), child: Icon(widget.icon, size: 20)),
        Flexible(child: Text(widget.label, textAlign: TextAlign.center)),
      ],
    );
    final button = widget.quiet
        ? OutlinedButton(onPressed: press, style: widget.danger ? OutlinedButton.styleFrom(foregroundColor: scheme.error) : null, child: child)
        : FilledButton(onPressed: press, style: widget.danger ? FilledButton.styleFrom(backgroundColor: scheme.error, foregroundColor: scheme.onError) : null, child: child);
    return widget.expand ? SizedBox(width: double.infinity, child: button) : button;
  }
}

/// Shows loading, failure with a retry, or the data. Keeps old data on screen while it reloads.
class Loaded<T> extends StatelessWidget {
  const Loaded(this.value, {super.key, required this.retry, required this.builder, this.skeleton});
  final AsyncValue<T> value;
  final VoidCallback retry;
  final Widget Function(T) builder;
  final Widget? skeleton;
  @override
  Widget build(BuildContext context) {
    if (value.hasValue) return builder(value.requireValue);
    if (value.hasError) return Problem(value.error!, retry: retry);
    return skeleton ?? const SkeletonList();
  }
}

class Problem extends StatelessWidget {
  const Problem(this.error, {super.key, required this.retry});
  final Object error;
  final VoidCallback retry;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(context.problem(error), textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyLarge),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: retry, child: Text(context.t.retry)),
        ],
      ),
    ),
  );
}

class Empty extends StatelessWidget {
  const Empty(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
    child: Text(text, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyLarge!.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
  );
}

class SkeletonList extends StatefulWidget {
  const SkeletonList({super.key, this.rows = 4, this.height = 72});
  final int rows;
  final double height;
  @override
  State<SkeletonList> createState() => _SkeletonListState();
}

class _SkeletonListState extends State<SkeletonList> with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(vsync: this, duration: const Duration(milliseconds: 900), lowerBound: .45);
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _pulse.value = 1 : _pulse.repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
    opacity: _pulse,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < widget.rows; i++)
          Container(
            height: widget.height,
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            decoration: BoxDecoration(color: Theme.of(context).colorScheme.surfaceContainerHighest, borderRadius: BorderRadius.circular(12)),
          ),
      ],
    ),
  );
}

/// A readable column on tablets and in a browser, full width on a phone.
class Body extends StatelessWidget {
  const Body({super.key, required this.children, this.onRefresh, this.padding = const EdgeInsets.all(16)});
  final List<Widget> children;
  final Future<void> Function()? onRefresh;
  final EdgeInsets padding;
  @override
  Widget build(BuildContext context) {
    final side = ((MediaQuery.sizeOf(context).width - 640) / 2).clamp(0.0, 2000.0);
    final list = ListView(padding: padding + EdgeInsets.symmetric(horizontal: side), children: children);
    return SafeArea(top: false, child: onRefresh == null ? list : RefreshIndicator(onRefresh: onRefresh!, child: list));
  }
}

class Panel extends StatelessWidget {
  const Panel({super.key, this.title, required this.children, this.margin = const EdgeInsets.only(bottom: 16)});
  final String? title;
  final List<Widget> children;
  final EdgeInsets margin;
  @override
  Widget build(BuildContext context) => Card(
    margin: margin,
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null) Padding(padding: const EdgeInsets.only(bottom: 10), child: Semantics(header: true, child: Text(title!, style: Theme.of(context).textTheme.titleMedium))),
          ...children,
        ],
      ),
    ),
  );
}

class FareLines extends StatelessWidget {
  const FareLines(this.fare, this.currency, {super.key});
  final Fare fare;
  final String currency;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final l in fare.lines) Line(context.fareLine(l), context.money(l.minor, currency)),
      const Divider(height: 20),
      Line(context.t.fareTotal, context.money(fare.total, currency), strong: true),
    ],
  );
}

class Line extends StatelessWidget {
  const Line(this.label, this.value, {super.key, this.strong = false});
  final String label, value;
  final bool strong;
  @override
  Widget build(BuildContext context) {
    final style = strong ? Theme.of(context).textTheme.titleMedium : Theme.of(context).textTheme.bodyMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text(label, style: style)),
          const SizedBox(width: 12),
          Text(value, style: style!.copyWith(fontFeatures: const [FontFeature.tabularFigures()])),
        ],
      ),
    );
  }
}

/// Pickup and destination, joined by a line.
class RouteLines extends StatelessWidget {
  const RouteLines(this.from, this.to, {super.key, this.stops = const []});
  final String from, to;
  final List<String> stops;
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Widget row(IconData icon, Color color, String label, String text) => Semantics(
      label: '$label: $text',
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(children: [Icon(icon, size: 18, color: color), const SizedBox(width: 10), Expanded(child: Text(text))]),
      ),
    );
    return Column(
      children: [
        row(Icons.trip_origin, scheme.primary, context.t.pickup, from),
        for (final (i, s) in stops.indexed) row(Icons.circle, scheme.onSurfaceVariant, context.t.stopN(i + 1), s),
        row(Icons.location_on, const Color(0xFFD9730D), context.t.destination, to),
      ],
    );
  }
}

Future<T?> sheet<T>(BuildContext context, {required String title, required List<Widget> Function(BuildContext) children}) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  constraints: const BoxConstraints(maxWidth: 560),
  builder: (c) => Padding(
    padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(c).bottom),
    child: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(header: true, child: Text(title, style: Theme.of(c).textTheme.titleLarge)),
          const SizedBox(height: 12),
          ...children(c),
        ],
      ),
    ),
  ),
);

class StarPicker extends StatelessWidget {
  const StarPicker({super.key, required this.value, required this.onChanged});
  final int value;
  final ValueChanged<int> onChanged;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.center,
    children: [
      for (var i = 1; i <= 5; i++)
        IconButton(
          tooltip: context.t.starsN(i),
          isSelected: i <= value,
          iconSize: 36,
          color: i <= value ? const Color(0xFFE08A00) : Theme.of(context).colorScheme.outline,
          icon: Icon(i <= value ? Icons.star_rounded : Icons.star_outline_rounded),
          onPressed: () => onChanged(i),
        ),
    ],
  );
}

IconData categoryIcon(String c) => switch (c) {
  'bike' => Icons.two_wheeler,
  'auto' => Icons.electric_rickshaw,
  'premium' => Icons.local_taxi,
  'electric' => Icons.electric_car,
  'parcel' => Icons.inventory_2_outlined,
  'intercity' => Icons.route,
  _ => Icons.directions_car,
};
IconData methodIcon(String m) => switch (m) { 'cash' => Icons.payments_outlined, 'upi' => Icons.qr_code_2, 'card' => Icons.credit_card, _ => Icons.account_balance_wallet_outlined };
