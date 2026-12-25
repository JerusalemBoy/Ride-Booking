import 'package:material_ui/material_ui.dart';

/// A map with a panel: below it on a phone, beside it on a wide screen.
class MapWithPanel extends StatelessWidget {
  const MapWithPanel({super.key, required this.map, required this.panel, this.actions = const [], this.back = false, this.mapShare = 42});
  final Widget map, panel;
  final List<Widget> actions;
  final bool back;

  /// Percentage of the height the map takes on a phone.
  final int mapShare;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Widget round(Widget child) => Material(color: scheme.surface, shape: const CircleBorder(), elevation: 2, clipBehavior: Clip.antiAlias, child: child);
    final top = Stack(children: [
      Positioned.fill(child: map),
      SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 26, 12, 0),
          child: Row(children: [if (back) round(const BackButton()), const Spacer(), for (final a in actions) Padding(padding: const EdgeInsets.only(left: 8), child: round(a))]),
        ),
      ),
    ]);
    return LayoutBuilder(
      builder: (_, box) => box.maxWidth > 800
          ? Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [SizedBox(width: 420, child: Material(color: scheme.surface, child: SafeArea(child: panel))), Expanded(child: top)])
          : Column(children: [
              Expanded(flex: mapShare, child: top),
              Expanded(flex: 100 - mapShare, child: Material(color: scheme.surface, child: SafeArea(top: false, child: panel))),
            ]),
    );
  }
}
