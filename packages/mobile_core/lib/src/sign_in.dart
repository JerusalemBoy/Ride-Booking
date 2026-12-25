import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'api.dart';
import 'format.dart';
import 'session.dart';
import 'widgets.dart';

final _demoAccounts = FutureProvider.autoDispose<List<Json>>((ref) async {
  try {
    final all = await ref.read(apiProvider).get('/demo/accounts', auth: false) as Json;
    return (all['${ref.read(audienceProvider)}s'] as List).cast<Json>();
  } on ApiException {
    return const []; // not a demo server
  }
});

class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});
  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _destination = TextEditingController(text: '+91 ');
  final _code = TextEditingController();
  bool _byEmail = false;
  Json? _challenge;
  String? _error;

  @override
  void dispose() {
    _destination.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _guard(Future<void> Function() work) async {
    setState(() => _error = null);
    try {
      await work();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = context.problem(e));
    }
  }

  Future<void> _send() => _guard(() async {
    final c = await ref.read(apiProvider).post('/auth/otp/request', {_byEmail ? 'email' : 'phone': _destination.text.trim()}, false) as Json;
    if (mounted) setState(() => _challenge = c);
  });

  Future<void> _verify() => _guard(() async {
    final body = {'challenge_id': _challenge!['challenge_id'], 'code': _code.text.trim(), 'audience': ref.read(audienceProvider)};
    final tokens = await ref.read(apiProvider).post('/auth/otp/verify', body, false) as Json;
    await ref.read(sessionProvider.notifier).signIn(tokens);
  });

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final waiting = _challenge != null;
    final accounts = ref.watch(_demoAccounts).value ?? const [];
    return Scaffold(
      body: SafeArea(
        child: Body(
          padding: const EdgeInsets.all(24),
          children: [
            Row(children: [
              const BrandMark(size: 52),
              const SizedBox(width: 14),
              Expanded(child: Text(ref.watch(audienceProvider) == 'driver' ? t.appDriver : t.appPassenger, style: text.headlineSmall)),
              const LanguageButton(),
            ]),
            const SizedBox(height: 36),
            Semantics(header: true, child: Text(waiting ? t.codeTitle : _byEmail ? t.signInEmailTitle : t.signInTitle, style: text.headlineSmall)),
            const SizedBox(height: 6),
            Text(waiting ? t.codeSentTo(_destination.text.trim()) : t.signInBody),
            const SizedBox(height: 20),
            if (!waiting)
              TextField(
                key: const Key('destination'),
                controller: _destination,
                autofocus: true,
                keyboardType: _byEmail ? TextInputType.emailAddress : TextInputType.phone,
                autofillHints: [_byEmail ? AutofillHints.email : AutofillHints.telephoneNumber],
                decoration: InputDecoration(labelText: _byEmail ? t.email : t.phone, errorText: _error, errorMaxLines: 3),
                onSubmitted: (_) => _send(),
              )
            else
              TextField(
                key: const Key('code'),
                controller: _code,
                autofocus: true,
                keyboardType: TextInputType.number,
                autofillHints: const [AutofillHints.oneTimeCode],
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                decoration: InputDecoration(labelText: t.code, errorText: _error, errorMaxLines: 3),
                onSubmitted: (_) => _verify(),
              ),
            if (_challenge?['demo_code'] != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(t.demoCode('${_challenge!['demo_code']}'), style: text.titleMedium)),
            const SizedBox(height: 20),
            ActionButton(waiting ? t.verify : t.sendCode, waiting ? _verify : _send),
            const SizedBox(height: 8),
            TextButton(
              onPressed: () => setState(() {
                _error = null;
                if (waiting) {
                  _challenge = null;
                  _code.clear();
                } else {
                  _byEmail = !_byEmail;
                  _destination.text = _byEmail ? '' : '+91 ';
                }
              }),
              child: Text(waiting ? t.changeDestination : _byEmail ? t.usePhone : t.useEmail),
            ),
            if (!waiting && accounts.isNotEmpty) ...[
              const SizedBox(height: 20),
              Panel(title: t.demoAccounts, children: [
                for (final a in accounts)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${a['name']}'),
                    subtitle: Text('${a['phone']}'),
                    trailing: a['verification_status'] == 'pending' ? Text(t.docPending) : null,
                    onTap: () {
                      setState(() {
                        _byEmail = false;
                        _destination.text = '${a['phone']}';
                      });
                      _send();
                    },
                  ),
              ]),
            ],
          ],
        ),
      ),
    );
  }
}

class NameScreen extends ConsumerStatefulWidget {
  const NameScreen({super.key});
  @override
  ConsumerState<NameScreen> createState() => _NameScreenState();
}

class _NameScreenState extends ConsumerState<NameScreen> {
  final _name = TextEditingController();
  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Body(
        padding: const EdgeInsets.all(24),
        children: [
          Text(context.t.yourName, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 20),
          TextField(controller: _name, autofocus: true, textCapitalization: TextCapitalization.words, autofillHints: const [AutofillHints.name], decoration: InputDecoration(labelText: context.t.fullName), onChanged: (_) => setState(() {})),
          const SizedBox(height: 20),
          ActionButton(context.t.verify, _name.text.trim().isEmpty ? null : () async {
            await ref.read(apiProvider).patch('/me', {'full_name': _name.text.trim()});
            await ref.read(sessionProvider.notifier).reload();
          }),
        ],
      ),
    ),
  );
}

class LanguageButton extends ConsumerWidget {
  const LanguageButton({super.key});
  static const names = {'en': 'English', 'hi': 'हिन्दी'};
  @override
  Widget build(BuildContext context, WidgetRef ref) => PopupMenuButton<String>(
    tooltip: context.t.language,
    initialValue: ref.watch(localeProvider).languageCode,
    onSelected: (code) async {
      try {
        await ref.read(localeProvider.notifier).choose(code);
      } on ApiException {
        // The app has switched. The server learns the choice next time.
      }
    },
    itemBuilder: (_) => [for (final e in names.entries) PopupMenuItem(value: e.key, child: Text(e.value))],
    child: ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 48),
      child: Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.translate, size: 20), const SizedBox(width: 6), Text(names[ref.watch(localeProvider).languageCode]!)]),
    ),
  );
}
