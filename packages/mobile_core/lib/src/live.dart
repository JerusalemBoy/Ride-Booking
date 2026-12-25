import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:socket_io_client/socket_io_client.dart' as sio;
import 'api.dart';
import 'session.dart';

typedef LiveEvent = ({String name, Json data});

/// The live connection. Screens also reload over the API on a timer, so a dropped connection costs only a delay.
class Live {
  Live(this._api) {
    _socket = sio.io(
      Config.realtimeUrl,
      sio.OptionBuilder()
          .setTransports(['websocket'])
          .disableAutoConnect()
          .enableForceNew()
          .setReconnectionDelay(1000)
          .setReconnectionDelayMax(10000)
          // Asked again before every attempt, so a reconnection never uses an old token.
          .setAuthFn((send) => _api.token().then((t) => send({'token': t ?? ''}), onError: (_) => send({'token': ''})))
          .build(),
    );
    for (final name in ['ride:updated', 'ride:location', 'ride:message', 'offer:new', 'offer:closed', 'notification:new']) {
      _socket.on(name, (data) => _events.add((name: name, data: Json.from(data as Map))));
    }
    _socket.onConnect((_) {
      for (final id in _watched) {
        _socket.emit('ride:watch', {'ride_id': id});
      }
      _events.add((name: 'connected', data: const {}));
    });
    // The server refused the token. Socket.IO does not try again by itself after that.
    _socket.onConnectError((_) => _retry());
    _socket.connect();
  }

  final ApiClient _api;
  late final sio.Socket _socket;
  final _events = StreamController<LiveEvent>.broadcast();
  final _watched = <String>{};
  Timer? _timer;

  Stream<LiveEvent> get events => _events.stream;
  bool get connected => _socket.connected;

  void _retry() {
    _timer?.cancel();
    _timer = Timer(const Duration(seconds: 5), () {
      if (!_socket.connected) _socket.connect();
    });
  }

  void watchRide(String id) {
    if (_watched.add(id) && connected) _socket.emit('ride:watch', {'ride_id': id});
  }

  void unwatchRide(String id) {
    if (_watched.remove(id) && connected) _socket.emit('ride:unwatch', {'ride_id': id});
  }

  void sendLocation(Json position) => _socket.emit('driver:location', position);

  void dispose() {
    _timer?.cancel();
    _socket.dispose();
    _events.close();
  }
}

/// One connection per signed-in person.
final liveProvider = Provider<Live?>((ref) {
  final id = ref.watch(sessionProvider.select((s) => s.value?['id']));
  if (id == null) return null;
  final live = Live(ref.watch(apiProvider));
  ref.onDispose(live.dispose);
  return live;
});

/// Reloads a provider when a matching live event arrives, and on a slower timer as a safety net.
void refreshOn(Ref ref, bool Function(LiveEvent) test, {Duration every = const Duration(seconds: 10)}) {
  final sub = ref.watch(liveProvider)?.events.where((e) => e.name == 'connected' || test(e)).listen((_) => ref.invalidateSelf());
  final timer = Timer(every, ref.invalidateSelf);
  ref.onDispose(() {
    sub?.cancel();
    timer.cancel();
  });
}
