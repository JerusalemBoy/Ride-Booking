import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import 'api.dart';
import 'format.dart';
import 'live.dart';
import 'models.dart';
import 'location.dart';
import 'session.dart';
import 'widgets.dart';

void open(BuildContext context, Widget screen) => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

// ---------- Messages on a ride ----------
final _messages = FutureProvider.autoDispose.family<List<Json>, String>((ref, id) {
  refreshOn(ref, (e) => e.name == 'ride:message' && e.data['ride_id'] == id);
  return ref.watch(apiProvider).list('/rides/$id/messages');
});

class ChatScreen extends ConsumerStatefulWidget {
  const ChatScreen(this.rideId, {super.key, this.title});
  final String rideId;
  final String? title;
  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> {
  final _text = TextEditingController();
  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final body = _text.text.trim();
    if (body.isEmpty) return;
    try {
      await ref.read(apiProvider).post('/rides/${widget.rideId}/messages', {'body': body});
      _text.clear();
      ref.invalidate(_messages(widget.rideId));
    } on ApiException catch (e) {
      if (mounted) toast(context, context.problem(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title ?? context.t.messages)),
      body: SafeArea(
        child: Column(children: [
          Expanded(
            child: Loaded(
              ref.watch(_messages(widget.rideId)),
              retry: () => ref.invalidate(_messages(widget.rideId)),
              builder: (all) => all.isEmpty
                  ? Empty(context.t.noMessages)
                  : ListView(
                      reverse: true,
                      padding: const EdgeInsets.all(16),
                      children: [
                        for (final m in all.reversed)
                          Align(
                            alignment: m['mine'] == true ? Alignment.centerRight : Alignment.centerLeft,
                            child: Container(
                              constraints: const BoxConstraints(maxWidth: 320),
                              margin: const EdgeInsets.symmetric(vertical: 4),
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                              decoration: BoxDecoration(color: m['mine'] == true ? scheme.primary : scheme.surfaceContainerHighest, borderRadius: BorderRadius.circular(14)),
                              child: Text('${m['body']}', style: TextStyle(color: m['mine'] == true ? scheme.onPrimary : scheme.onSurface)),
                            ),
                          ),
                      ],
                    ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              Expanded(child: TextField(controller: _text, maxLength: 500, minLines: 1, maxLines: 4, decoration: InputDecoration(labelText: context.t.typeMessage, counterText: ''), onSubmitted: (_) => _send())),
              const SizedBox(width: 8),
              IconButton.filled(tooltip: context.t.send, onPressed: _send, icon: const Icon(Icons.send)),
            ]),
          ),
        ]),
      ),
    );
  }
}

// ---------- Safety ----------
/// States first what the app cannot do, then offers the two things it can: start a call, and alert support.
Future<void> showSafety(BuildContext context, WidgetRef ref, String rideId, {List<Widget> Function(BuildContext)? more}) {
  final number = '${ref.read(sessionProvider).value?['emergency_number'] ?? 112}';
  return sheet<void>(context, title: context.t.sosTitle, children: (c) => [
    Text(c.t.sosWhat(number)),
    const SizedBox(height: 16),
    ActionButton(c.t.callNumber(number), () => launchUrl(Uri.parse('tel:$number')), icon: Icons.call, danger: true),
    const SizedBox(height: 10),
    ActionButton(c.t.sosAlert, () async {
      final at = await currentPosition().timeout(const Duration(seconds: 3), onTimeout: () => null);
      final r = await ref.read(apiProvider).post('/rides/$rideId/incidents', {'kind': 'sos', if (at != null) 'lat': at.latitude, if (at != null) 'lng': at.longitude}) as Json;
      if (!c.mounted) return;
      final simulated = r['contacts_simulated'] as int, messaged = r['contacts_messaged'] as int;
      final text = [c.t.sosSent, if (messaged > 0) c.t.sosContacts(messaged), if (simulated > 0) c.t.sosContactsDemo(simulated)].join('\n\n');
      Navigator.pop(c);
      await showDialog<void>(context: context, builder: (d) => AlertDialog(content: Text(text), actions: [TextButton(onPressed: () => Navigator.pop(d), child: Text(d.t.close))]));
    }, quiet: true),
    ...?more?.call(c),
  ]);
}

Future<void> showReport(BuildContext context, WidgetRef ref, String rideId, {String kind = 'suspicious_activity'}) => showTextForm(
  context,
  title: context.t.reportProblem,
  label: context.t.reportWhat,
  submit: (text) => ref.read(apiProvider).post('/rides/$rideId/incidents', {'kind': kind, 'note': text}),
  done: context.t.reportSent,
);

/// A sheet with one text field.
Future<void> showTextForm(BuildContext context, {required String title, required String label, String? body, required Future<void> Function(String) submit, required String done}) async {
  final text = TextEditingController();
  final sent = await sheet<bool>(context, title: title, children: (c) => [
    if (body != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(body)),
    TextField(controller: text, autofocus: true, minLines: 3, maxLines: 6, maxLength: 1000, decoration: InputDecoration(labelText: label)),
    const SizedBox(height: 8),
    ValueListenableBuilder(
      valueListenable: text,
      builder: (_, v, _) => ActionButton(c.t.send, v.text.trim().length < 3 ? null : () async {
        await submit(v.text.trim());
        if (c.mounted) Navigator.pop(c, true);
      }),
    ),
  ]);
  if (sent == true && context.mounted) toast(context, done);
}

// ---------- Rating ----------
class RatingPanel extends ConsumerStatefulWidget {
  const RatingPanel({super.key, required this.ride, required this.title, required this.onDone});
  final Ride ride;
  final String title;
  final VoidCallback onDone;
  @override
  ConsumerState<RatingPanel> createState() => _RatingPanelState();
}

class _RatingPanelState extends ConsumerState<RatingPanel> {
  int _stars = 0;
  final _review = TextEditingController();
  @override
  void dispose() {
    _review.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Panel(title: widget.title, children: [
    StarPicker(value: _stars, onChanged: (v) => setState(() => _stars = v)),
    if (_stars > 0) ...[
      const SizedBox(height: 8),
      TextField(controller: _review, maxLength: 300, decoration: InputDecoration(labelText: context.t.reviewOptional, counterText: '')),
      const SizedBox(height: 12),
      ActionButton(context.t.submitRating, () async {
        final review = _review.text.trim();
        await ref.read(apiProvider).post('/rides/${widget.ride.id}/rating', {'stars': _stars, if (review.isNotEmpty) 'review': review});
        if (context.mounted) toast(context, context.t.ratingThanks);
        widget.onDone();
      }),
    ],
  ]);
}

// ---------- Notifications ----------
final notificationsProvider = FutureProvider.autoDispose<List<Json>>((ref) {
  refreshOn(ref, (e) => e.name == 'notification:new', every: const Duration(seconds: 60));
  return ref.watch(apiProvider).list('/me/notifications?per_page=50');
});

class NotificationBell extends ConsumerWidget {
  const NotificationBell({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(notificationsProvider).value?.where((n) => n['read_at'] == null).length ?? 0;
    return IconButton(
      tooltip: context.t.notifications,
      onPressed: () => open(context, const NotificationsScreen()),
      icon: Badge(isLabelVisible: unread > 0, label: Text('$unread'), child: const Icon(Icons.notifications_outlined)),
    );
  }
}

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});
  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  @override
  void deactivate() {
    // Marked as read on leaving, so new ones stand out while the list is open.
    final (api, container) = (ref.read(apiProvider), ProviderScope.containerOf(context, listen: false));
    api.post('/me/notifications/read').then((_) => container.invalidate(notificationsProvider), onError: (_) {});
    super.deactivate();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(context.t.notifications)),
    body: Loaded(
      ref.watch(notificationsProvider),
      retry: () => ref.invalidate(notificationsProvider),
      builder: (all) => all.isEmpty
          ? Empty(context.t.noNotifications)
          : Body(children: [
              for (final n in all)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(context.notification(n), style: TextStyle(fontWeight: n['read_at'] == null ? FontWeight.w600 : FontWeight.w400)),
                  subtitle: Text(context.dateTime(DateTime.parse('${n['created_at']}'))),
                ),
            ]),
    ),
  );
}

// ---------- Settings and help ----------
final _preferences = FutureProvider.autoDispose<Json>((ref) async => await ref.watch(apiProvider).get('/me/notification-preferences') as Json);

class NotificationSettingsScreen extends ConsumerWidget {
  const NotificationSettingsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(context.t.notificationSettings)),
    body: Loaded(
      ref.watch(_preferences),
      retry: () => ref.invalidate(_preferences),
      builder: (p) => Body(children: [
        for (final (key, label) in [('push', context.t.prefPush), ('sms', context.t.prefSms), ('email', context.t.prefEmail), ('marketing', context.t.prefMarketing)])
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(label),
            value: p[key] as bool,
            onChanged: (v) async {
              try {
                await ref.read(apiProvider).put('/me/notification-preferences', {...p, key: v});
                ref.invalidate(_preferences);
              } on ApiException catch (e) {
                if (context.mounted) toast(context, context.problem(e));
              }
            },
          ),
      ]),
    ),
  );
}

final _tickets = FutureProvider.autoDispose<List<Json>>((ref) => ref.watch(apiProvider).list('/support/tickets'));

class HelpScreen extends ConsumerStatefulWidget {
  const HelpScreen({super.key});
  @override
  ConsumerState<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends ConsumerState<HelpScreen> {
  final _subject = TextEditingController(), _body = TextEditingController();
  String _kind = 'question';
  @override
  void dispose() {
    _subject.dispose();
    _body.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final ready = _subject.text.trim().length >= 3 && _body.text.trim().length >= 3;
    return Scaffold(
      appBar: AppBar(title: Text(t.help)),
      body: Body(children: [
        Panel(children: [
          Text(t.helpBody),
          const SizedBox(height: 12),
          SegmentedButton(segments: [ButtonSegment(value: 'question', label: Text(t.question)), ButtonSegment(value: 'complaint', label: Text(t.complaint))], selected: {_kind}, onSelectionChanged: (s) => setState(() => _kind = s.first)),
          const SizedBox(height: 12),
          TextField(controller: _subject, maxLength: 120, decoration: InputDecoration(labelText: t.subject, counterText: ''), onChanged: (_) => setState(() {})),
          const SizedBox(height: 12),
          TextField(controller: _body, minLines: 3, maxLines: 8, maxLength: 2000, decoration: InputDecoration(labelText: t.details, counterText: ''), onChanged: (_) => setState(() {})),
          const SizedBox(height: 12),
          ActionButton(t.sendRequest, !ready ? null : () async {
            await ref.read(apiProvider).post('/support/tickets', {'kind': _kind, 'subject': _subject.text.trim(), 'body': _body.text.trim()});
            _subject.clear();
            _body.clear();
            ref.invalidate(_tickets);
            if (context.mounted) toast(context, t.requestSent);
          }),
        ]),
        Loaded(
          ref.watch(_tickets),
          retry: () => ref.invalidate(_tickets),
          builder: (all) => Column(children: [
            for (final x in all)
              Panel(title: '${x['subject']}', children: [
                Text('${x['body']}'),
                const SizedBox(height: 8),
                Text(x['status'] == 'open' ? t.waitingAnswer : '${t.answered}: ${x['resolution']}', style: Theme.of(context).textTheme.titleMedium),
              ]),
          ]),
        ),
      ]),
    );
  }
}
