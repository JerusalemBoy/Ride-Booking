import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';

/// Which app this is: 'passenger' or 'driver'. Each app overrides it at the root.
final audienceProvider = Provider<String>((ref) => throw UnimplementedError('audience'));
final preferencesProvider = Provider<SharedPreferences>((ref) => throw UnimplementedError('preferences'));
final apiProvider = Provider<ApiClient>((ref) => ApiClient(SecureTokenStore(ref.watch(audienceProvider))));

/// The signed-in person's profile, or null when signed out.
class SessionNotifier extends AsyncNotifier<Json?> {
  ApiClient get _api => ref.read(apiProvider);

  @override
  Future<Json?> build() async {
    _api.onSignedOut = () => state = const AsyncData(null);
    if (!await _api.hasSession) return null;
    try {
      return await _load();
    } on ApiException catch (e) {
      if (e.offline || e.code.startsWith('HTTP_') || e.code == 'INTERNAL') rethrow;
      return null;
    }
  }

  Future<Json> _load() async {
    final me = await _api.get('/me') as Json;
    if (!ref.read(localeProvider.notifier).chosen) ref.read(localeProvider.notifier).show('${me['locale']}');
    return me;
  }

  Future<void> signIn(Json tokens) async {
    await _api.saveTokens(tokens);
    state = AsyncData(await _load());
  }

  Future<void> reload() async => state = AsyncData(await _load());

  Future<void> signOut() async {
    try {
      await _api.post('/auth/logout');
    } on ApiException {
      // Signing out on this device must work without a connection.
    }
    await _api.clear();
    state = const AsyncData(null);
  }

  Future<void> forget() async {
    await _api.clear();
    state = const AsyncData(null);
  }
}

final sessionProvider = AsyncNotifierProvider<SessionNotifier, Json?>(SessionNotifier.new);

class LocaleNotifier extends Notifier<Locale> {
  static const supported = ['en', 'hi'];
  bool get chosen => ref.read(preferencesProvider).getString('locale') != null;

  @override
  Locale build() {
    final saved = ref.read(preferencesProvider).getString('locale');
    final device = WidgetsBinding.instance.platformDispatcher.locale.languageCode;
    return Locale(saved ?? (supported.contains(device) ? device : 'en'));
  }

  void show(String code) => state = Locale(supported.contains(code) ? code : 'en');

  Future<void> choose(String code) async {
    show(code);
    await ref.read(preferencesProvider).setString('locale', code);
    if (ref.read(sessionProvider).value != null) await ref.read(apiProvider).patch('/me', {'locale': code});
  }
}

final localeProvider = NotifierProvider<LocaleNotifier, Locale>(LocaleNotifier.new);
