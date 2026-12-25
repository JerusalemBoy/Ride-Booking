import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

typedef Json = Map<String, dynamic>;

/// Set when building: --dart-define=API_URL=https://api.example.com
class Config {
  static String get apiUrl => const String.fromEnvironment('API_URL').orElse(_local(4000));
  static String get realtimeUrl => const String.fromEnvironment('REALTIME_URL').orElse(_local(4001));
  static const tileUrl = String.fromEnvironment('TILE_URL', defaultValue: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png');

  // The Android emulator reaches the computer it runs on at this address.
  static String _local(int port) => !kIsWeb && defaultTargetPlatform == TargetPlatform.android ? 'http://10.0.2.2:$port' : 'http://localhost:$port';
}

extension on String {
  String orElse(String other) => isEmpty ? other : this;
}

class ApiException implements Exception {
  const ApiException(this.code, this.message, [this.details]);
  final String code;
  final String message;
  final dynamic details;
  bool get offline => code == 'OFFLINE';
  @override
  String toString() => '$code: $message';
}

abstract class TokenStore {
  Future<String?> read(String key);
  Future<void> write(String key, String? value);
}

/// Keychain on iOS, Keystore-backed storage on Android.
class SecureTokenStore implements TokenStore {
  const SecureTokenStore(this.prefix);
  final String prefix;
  static const _storage = FlutterSecureStorage();
  @override
  Future<String?> read(String key) => _storage.read(key: '$prefix.$key');
  @override
  Future<void> write(String key, String? value) =>
      value == null ? _storage.delete(key: '$prefix.$key') : _storage.write(key: '$prefix.$key', value: value);
}

class ApiPage {
  const ApiPage(this.items, this.total);
  final List<Json> items;
  final int total;
}

class ApiClient {
  ApiClient(this._store, {http.Client? client}) : _http = client ?? http.Client();
  final TokenStore _store;
  final http.Client _http;
  String? _access;
  DateTime _accessUntil = DateTime(0);
  Future<bool>? _refreshing;

  /// Called when the server ends the session, for example after a suspension or a sign-out elsewhere.
  void Function()? onSignedOut;

  Future<bool> get hasSession async => await _store.read('refresh') != null;

  Future<void> saveTokens(Json t) async {
    _access = t['access_token'] as String;
    _accessUntil = DateTime.now().add(Duration(seconds: (t['expires_in'] as int) - 30));
    await _store.write('refresh', t['refresh_token'] as String);
  }

  Future<void> clear() async {
    _access = null;
    _accessUntil = DateTime(0);
    await _store.write('refresh', null);
  }

  /// A valid access token, refreshed first if needed. Null when signed out.
  Future<String?> token({bool force = false}) async {
    if (!force && _access != null && DateTime.now().isBefore(_accessUntil)) return _access;
    // A refresh token works once, so everyone who needs one waits for the same refresh.
    return await (_refreshing ??= _refresh().whenComplete(() => _refreshing = null)) ? _access : null;
  }

  Future<bool> _refresh() async {
    final old = await _store.read('refresh');
    if (old == null) return false;
    try {
      await saveTokens(await _send('POST', '/auth/refresh', {'refresh_token': old}, null) as Json);
      return true;
    } on ApiException catch (e) {
      if (e.code != 'SESSION_ENDED') rethrow; // offline or a server fault: keep the session
      await clear();
      onSignedOut?.call();
      return false;
    }
  }

  Future<dynamic> _call(String method, String path, Object? body, bool auth) async {
    if (!auth) return _send(method, path, body, null);
    const ended = ApiException('UNAUTHENTICATED', 'Sign in to continue.');
    final t = await token();
    if (t == null) throw ended;
    try {
      return await _send(method, path, body, t);
    } on ApiException catch (e) {
      if (e.code == 'ACCOUNT_SUSPENDED') {
        await clear();
        onSignedOut?.call();
        rethrow;
      }
      if (e.code != 'UNAUTHENTICATED') rethrow;
      final again = await token(force: true);
      if (again == null) throw ended;
      return _send(method, path, body, again);
    }
  }

  Json? _meta;
  Future<dynamic> _send(String method, String path, Object? body, String? token) async {
    final request = http.Request(method, Uri.parse('${Config.apiUrl}/v1$path'));
    if (token != null) request.headers['authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['content-type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    return _read(() => _http.send(request));
  }

  Future<dynamic> _read(Future<http.StreamedResponse> Function() send) async {
    final http.Response r;
    try {
      r = await http.Response.fromStream(await send().timeout(const Duration(seconds: 20)));
    } on Exception {
      throw const ApiException('OFFLINE', 'No connection.');
    }
    Json? json;
    try {
      json = jsonDecode(utf8.decode(r.bodyBytes)) as Json;
    } on FormatException {
      json = null;
    }
    if (r.statusCode >= 200 && r.statusCode < 300 && json != null) {
      _meta = json['meta'] as Json?;
      return json['data'];
    }
    final error = json?['error'] as Json?;
    final details = error?['details'];
    final fields = details is List ? details.whereType<Map>().map((d) => d['message']).toSet().join(' ') : '';
    throw ApiException(error?['code'] as String? ?? 'HTTP_${r.statusCode}', fields.isNotEmpty ? fields : error?['message'] as String? ?? '', details);
  }

  Future<dynamic> get(String path, {bool auth = true}) => _call('GET', path, null, auth);
  Future<dynamic> post(String path, [Object? body, bool auth = true]) => _call('POST', path, body ?? const <String, dynamic>{}, auth);
  Future<dynamic> put(String path, [Object? body]) => _call('PUT', path, body ?? const <String, dynamic>{}, true);
  Future<dynamic> patch(String path, Object body) => _call('PATCH', path, body, true);
  Future<dynamic> delete(String path) => _call('DELETE', path, null, true);
  Future<List<Json>> list(String path) async => ((await get(path)) as List).cast<Json>();
  Future<ApiPage> page(String path) async {
    final items = await list(path);
    return ApiPage(items, _meta?['total'] as int? ?? items.length);
  }

  Future<dynamic> upload(String path, Map<String, String> fields, String fileName, List<int> bytes) async {
    final t = await token();
    if (t == null) throw const ApiException('UNAUTHENTICATED', 'Sign in to continue.');
    final request = http.MultipartRequest('POST', Uri.parse('${Config.apiUrl}/v1$path'))
      ..headers['authorization'] = 'Bearer $t'
      ..fields.addAll(fields)
      ..files.add(http.MultipartFile.fromBytes('file', bytes, filename: fileName));
    return _read(() => _http.send(request));
  }
}
