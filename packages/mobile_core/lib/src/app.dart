import 'package:material_ui/material_ui.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../l10n/strings.dart';
import 'format.dart';
import 'session.dart';
import 'sign_in.dart';
import 'theme.dart';
import 'widgets.dart';

Future<void> runNavuka({required String audience, required Widget home, Widget? firstRun}) async {
  WidgetsFlutterBinding.ensureInitialized();
  final preferences = await SharedPreferences.getInstance();
  runApp(ProviderScope(
    retry: (_, _) => null, // screens show the failure and offer a retry
    overrides: [audienceProvider.overrideWithValue(audience), preferencesProvider.overrideWithValue(preferences)],
    child: NavukaApp(home: home, firstRun: firstRun),
  ));
}

class NavukaApp extends ConsumerWidget {
  const NavukaApp({super.key, required this.home, this.firstRun});
  final Widget home;
  final Widget? firstRun;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);
    final driver = ref.watch(audienceProvider) == 'driver';
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      onGenerateTitle: (c) => driver ? c.t.appDriver : c.t.appPassenger,
      theme: navukaTheme(Brightness.light, locale.languageCode),
      darkTheme: navukaTheme(Brightness.dark, locale.languageCode),
      locale: locale,
      supportedLocales: Strings.supportedLocales,
      localizationsDelegates: const [Strings.delegate, GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
      builder: (_, child) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [const DemoBanner(), Expanded(child: _BelowBanner(child: child!))]),
      home: _Gate(home: home, firstRun: firstRun),
    );
  }
}

/// The banner already covers the status bar, so screens below it must not leave room for it again.
class _BelowBanner extends ConsumerWidget {
  const _BelowBanner({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context, WidgetRef ref) =>
      MediaQuery.removePadding(context: context, removeTop: ref.watch(sessionProvider).value?['demo_mode'] == true, child: child);
}

/// Picks the first screen: welcome, sign in, name, or the app itself.
class _Gate extends ConsumerStatefulWidget {
  const _Gate({required this.home, this.firstRun});
  final Widget home;
  final Widget? firstRun;
  @override
  ConsumerState<_Gate> createState() => _GateState();
}

class _GateState extends ConsumerState<_Gate> {
  late bool _welcome = widget.firstRun != null && ref.read(preferencesProvider).getBool('welcomed') != true;

  @override
  Widget build(BuildContext context) {
    // Signing out from a deep screen returns to the start.
    ref.listen(sessionProvider.select((s) => s.value?['id']), (before, after) {
      if (before != null && after == null) Navigator.of(context).popUntil((r) => r.isFirst);
    });
    final session = ref.watch(sessionProvider);
    if (session.isLoading && !session.hasValue) return const Scaffold(body: Center(child: BrandMark(size: 96)));
    if (session.hasError && !session.hasValue) return Scaffold(body: Problem(session.error!, retry: () => ref.invalidate(sessionProvider)));
    final me = session.value;
    if (me == null) {
      if (!_welcome) return const SignInScreen();
      return NotificationListener<WelcomeDone>(
        onNotification: (_) {
          ref.read(preferencesProvider).setBool('welcomed', true);
          setState(() => _welcome = false);
          return true;
        },
        child: widget.firstRun!,
      );
    }
    if ('${me['full_name']}'.isEmpty && ref.watch(audienceProvider) == 'passenger') return const NameScreen();
    return widget.home;
  }
}

class WelcomeDone extends Notification {}
