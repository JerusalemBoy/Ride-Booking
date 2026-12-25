import 'package:material_ui/material_ui.dart';

/// Navuka's colours. River is the main colour; marigold marks the one thing to notice.
abstract final class Brand {
  static const river = Color(0xFF0B5563);
  static const marigold = Color(0xFFFFB02E);
  static const ink = Color(0xFF10262B);
}

ThemeData navukaTheme(Brightness brightness, String language) {
  final dark = brightness == Brightness.dark;
  final scheme = ColorScheme.fromSeed(seedColor: Brand.river, brightness: brightness).copyWith(
    primary: dark ? const Color(0xFF7FD3DF) : Brand.river,
    onPrimary: dark ? const Color(0xFF07242A) : Colors.white,
    tertiary: Brand.marigold,
    onTertiary: Brand.ink,
    surface: dark ? const Color(0xFF12262B) : Colors.white,
    onSurface: dark ? const Color(0xFFE9F2F2) : Brand.ink,
    onSurfaceVariant: dark ? const Color(0xFFA3B9BD) : const Color(0xFF4C6368),
    surfaceContainerLow: dark ? const Color(0xFF12262B) : Colors.white,
    surfaceContainer: dark ? const Color(0xFF12262B) : Colors.white,
    surfaceContainerHigh: dark ? const Color(0xFF193239) : const Color(0xFFF7FAFA),
    surfaceContainerHighest: dark ? const Color(0xFF223D45) : const Color(0xFFE9F0F0),
    outlineVariant: dark ? const Color(0xFF29444B) : const Color(0xFFD5DFE0),
  );
  final hindi = language == 'hi';
  final base = ThemeData(
    colorScheme: scheme,
    fontFamily: hindi ? 'packages/navuka_core/AnekDevanagari' : 'packages/navuka_core/Anek',
    fontFamilyFallback: const ['packages/navuka_core/AnekDevanagari', 'packages/navuka_core/Anek'],
  );
  final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(12));
  final label = base.textTheme.labelLarge!.copyWith(fontSize: 17, fontWeight: FontWeight.w600, letterSpacing: 0);
  return base.copyWith(
    scaffoldBackgroundColor: dark ? const Color(0xFF0A181C) : const Color(0xFFF0F4F4),
    textTheme: base.textTheme
        .copyWith(
          headlineSmall: base.textTheme.headlineSmall!.copyWith(fontWeight: FontWeight.w600, height: 1.2),
          titleLarge: base.textTheme.titleLarge!.copyWith(fontWeight: FontWeight.w600, height: 1.25),
          titleMedium: base.textTheme.titleMedium!.copyWith(fontSize: 17, fontWeight: FontWeight.w600, letterSpacing: 0),
          bodyLarge: base.textTheme.bodyLarge!.copyWith(fontSize: 17, letterSpacing: 0),
          bodyMedium: base.textTheme.bodyMedium!.copyWith(fontSize: 16, letterSpacing: 0),
          bodySmall: base.textTheme.bodySmall!.copyWith(fontSize: 14, letterSpacing: 0),
        )
        .apply(bodyColor: scheme.onSurface, displayColor: scheme.onSurface),
    appBarTheme: AppBarTheme(backgroundColor: scheme.surface, scrolledUnderElevation: 0, centerTitle: false),
    filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(minimumSize: const Size(64, 52), shape: shape, textStyle: label)),
    outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButton.styleFrom(minimumSize: const Size(64, 48), shape: shape, textStyle: label.copyWith(fontSize: 16))),
    textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(minimumSize: const Size(48, 48), shape: shape, textStyle: label.copyWith(fontSize: 16))),
    inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: scheme.surfaceContainerHigh, border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: scheme.outline))),
    cardTheme: CardThemeData(color: scheme.surface, elevation: 0, margin: EdgeInsets.zero, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16))),
    snackBarTheme: SnackBarThemeData(behavior: SnackBarBehavior.floating, shape: shape),
    bottomSheetTheme: BottomSheetThemeData(backgroundColor: scheme.surface, showDragHandle: true, shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20)))),
    navigationBarTheme: NavigationBarThemeData(backgroundColor: scheme.surface, indicatorColor: scheme.primary.withValues(alpha: .14)),
  );
}
