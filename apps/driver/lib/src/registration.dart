import 'package:file_picker/file_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';

String _isoDate(DateTime d) => '${d.year}-${'${d.month}'.padLeft(2, '0')}-${'${d.day}'.padLeft(2, '0')}';

class _DateField extends StatelessWidget {
  const _DateField({required this.label, required this.value, required this.onChanged});
  final String label;
  final DateTime? value;
  final ValueChanged<DateTime> onChanged;
  @override
  Widget build(BuildContext context) => OutlinedButton.icon(
    icon: const Icon(Icons.event),
    label: Text(value == null ? '$label: ${context.t.chooseDate}' : '$label: ${context.date(value!)}'),
    onPressed: () async {
      final now = DateTime.now();
      final d = await showDatePicker(context: context, initialDate: value ?? now.add(const Duration(days: 365)), firstDate: now, lastDate: DateTime(now.year + 25));
      if (d != null) onChanged(d);
    },
  );
}

/// Name, city and vehicle. Saving a change sends the driver back for approval.
class RegistrationScreen extends ConsumerStatefulWidget {
  const RegistrationScreen({super.key, this.first = false});
  final bool first;
  @override
  ConsumerState<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends ConsumerState<RegistrationScreen> {
  final _form = GlobalKey<FormState>();
  late final Json? _me = ref.read(driverProvider).value;
  late final Json _v = (_me?['vehicle'] as Json?) ?? const {};
  late final _name = TextEditingController(text: '${_me?['full_name'] ?? ''}');
  late final _plate = TextEditingController(text: '${_v['registration_no'] ?? ''}');
  late final _make = TextEditingController(text: '${_v['make'] ?? ''}');
  late final _model = TextEditingController(text: '${_v['model'] ?? ''}');
  late final _colour = TextEditingController(text: '${_v['colour'] ?? ''}');
  late String? _city = _me?['city_id'] as String?;
  late final _categories = {...?(_v['categories'] as List?)?.cast<String>()};
  late bool _electric = _v['is_electric'] == true;
  late DateTime? _permit = _v['permit_expires_on'] == null ? null : DateTime.parse('${_v['permit_expires_on']}');
  bool _tried = false;

  @override
  void dispose() {
    for (final c in [_name, _plate, _make, _model, _colour]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _tried = true);
    if (!_form.currentState!.validate() || _categories.isEmpty || _permit == null) return;
    await ref.read(apiProvider).put('/driver/registration', {
      'full_name': _name.text.trim(),
      'city_id': _city,
      'vehicle': {
        'registration_no': _plate.text,
        'make': _make.text.trim(),
        'model': _model.text.trim(),
        'colour': _colour.text.trim(),
        'is_electric': _electric,
        'categories': _categories.toList(),
        'permit_expires_on': _isoDate(_permit!),
      },
    });
    ref.invalidate(driverProvider);
    if (mounted && !widget.first) Navigator.of(context).popUntil((r) => r.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final error = TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 14);
    Widget field(TextEditingController c, String label, {TextCapitalization caps = TextCapitalization.words}) => Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: TextFormField(controller: c, textCapitalization: caps, decoration: InputDecoration(labelText: label), validator: (v) => v!.trim().isEmpty ? t.required : null),
    );
    return Scaffold(
      appBar: AppBar(title: Text(widget.first ? t.appDriver : t.editDetails), actions: [if (widget.first) IconButton(tooltip: t.signOut, icon: const Icon(Icons.logout), onPressed: () => ref.read(sessionProvider.notifier).signOut())]),
      body: Loaded(
        ref.watch(registrationOptionsProvider),
        retry: () => ref.invalidate(registrationOptionsProvider),
        builder: (options) {
          final cities = (options['cities'] as List).cast<Json>();
          _city ??= cities.length == 1 ? cities.first['id'] as String : null;
          final city = cities.where((c) => c['id'] == _city).firstOrNull;
          return Form(
            key: _form,
            child: Body(children: [
              Text(widget.first ? t.drRegisterTitle : t.editWarning, style: widget.first ? Theme.of(context).textTheme.headlineSmall : null),
              const SizedBox(height: 20),
              field(_name, t.fullName),
              Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: DropdownButtonFormField<String>(
                  initialValue: _city,
                  decoration: InputDecoration(labelText: t.city),
                  items: [for (final c in cities) DropdownMenuItem(value: c['id'] as String, child: Text('${c['name']}'))],
                  validator: (v) => v == null ? t.required : null,
                  onChanged: (v) => setState(() {
                    _city = v;
                    _categories.clear();
                  }),
                ),
              ),
              field(_plate, t.plate, caps: TextCapitalization.characters),
              field(_make, t.make),
              field(_model, t.model),
              field(_colour, t.colour),
              SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t.electricVehicle), value: _electric, onChanged: (v) => setState(() => _electric = v)),
              const SizedBox(height: 8),
              Text(t.useVehicleFor, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (final c in (city?['categories'] as List? ?? const []).cast<Json>())
                  FilterChip(
                    avatar: Icon(categoryIcon('${c['code']}'), size: 18),
                    label: Text('${c['name']}'),
                    selected: _categories.contains(c['code']),
                    onSelected: (on) => setState(() => on ? _categories.add('${c['code']}') : _categories.remove(c['code'])),
                  ),
              ]),
              if (_tried && _categories.isEmpty) Text(t.chooseOne, style: error),
              const SizedBox(height: 16),
              _DateField(label: t.permitUntil, value: _permit, onChanged: (d) => setState(() => _permit = d)),
              if (_tried && _permit == null) Text(t.required, style: error),
              const SizedBox(height: 24),
              ActionButton(t.saveContinue, _save),
            ]),
          );
        },
      ),
    );
  }
}

/// Where the application stands, for a driver who cannot go online yet.
class ApplicationScreen extends ConsumerWidget {
  const ApplicationScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    final me = ref.watch(driverProvider).requireValue;
    final status = me['verification_status'];
    final note = '${me['status_note'] ?? ''}';
    return Scaffold(
      appBar: AppBar(title: Text(t.appDriver), actions: const [LanguageButton(), NotificationBell(), SizedBox(width: 8)]),
      body: Body(onRefresh: () => ref.refresh(driverProvider.future), children: [
        Panel(children: [
          Text(switch (status) { 'pending' => t.vsPending, 'rejected' => t.vsRejected, 'suspended' => t.vsSuspended, _ => t.vsIncomplete }, style: Theme.of(context).textTheme.headlineSmall),
          if (status == 'pending') Text(t.vsPendingBody),
          if (note.isNotEmpty) Text(note),
        ]),
        if (status != 'suspended') ...[
          DocumentList(me),
          ActionButton(t.editDetails, () async => open(context, const RegistrationScreen()), quiet: true),
          const SizedBox(height: 8),
        ],
        ActionButton(t.help, () async => open(context, const HelpScreen()), quiet: true),
        const SizedBox(height: 8),
        ActionButton(t.signOut, () => ref.read(sessionProvider.notifier).signOut(), quiet: true),
      ]),
    );
  }
}

class DocumentsScreen extends ConsumerWidget {
  const DocumentsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(context.t.documents)),
    body: Loaded(ref.watch(driverProvider), retry: () => ref.invalidate(driverProvider), builder: (me) => Body(children: [DocumentList(me)])),
  );
}

class DocumentList extends ConsumerWidget {
  const DocumentList(this.me, {super.key});
  final Json me;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    return Panel(title: t.documents, children: [
      Text(t.documentsBody),
      const SizedBox(height: 8),
      for (final d in (me['documents'] as List).cast<Json>())
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: switch (d['status']) {
            'approved' => const Icon(Icons.check_circle, color: Color(0xFF1E8E4E)),
            'pending' => const Icon(Icons.hourglass_top),
            'rejected' => Icon(Icons.error, color: Theme.of(context).colorScheme.error),
            _ => const Icon(Icons.radio_button_unchecked),
          },
          title: Text(d['is_mandatory'] == true ? '${d['name']}' : '${d['name']} (${t.optional})'),
          subtitle: Text([
            switch (d['status']) { 'approved' => t.docApproved, 'pending' => t.docPending, 'rejected' => t.docRejected('${d['review_note'] ?? ''}'), _ => t.docMissing },
            if (d['expires_on'] != null) '${t.expiresOn} ${context.date(DateTime.parse('${d['expires_on']}'))}',
          ].join('\n')),
          trailing: TextButton(
            onPressed: () => sheet<void>(context, title: '${d['name']}', children: (c) => [_UploadForm(d)]),
            child: Text(d['status'] == null ? t.upload : t.replace),
          ),
        ),
    ]);
  }
}

class _UploadForm extends ConsumerStatefulWidget {
  const _UploadForm(this.type);
  final Json type;
  @override
  ConsumerState<_UploadForm> createState() => _UploadFormState();
}

class _UploadFormState extends ConsumerState<_UploadForm> {
  final _number = TextEditingController();
  ({String name, List<int> bytes})? _file;
  DateTime? _expires;

  @override
  void dispose() {
    _number.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final needsDate = widget.type['requires_expiry'] == true;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      ActionButton(_file?.name ?? t.chooseFile, () async {
        final picked = await FilePicker.pickFiles(type: FileType.custom, allowedExtensions: ['jpg', 'jpeg', 'png', 'pdf']);
        if (picked.isEmpty) return;
        final bytes = await picked.first.readAsBytes();
        if (mounted) setState(() => _file = (name: picked.first.name, bytes: bytes));
      }, icon: Icons.attach_file, quiet: true),
      const SizedBox(height: 14),
      TextField(controller: _number, maxLength: 40, decoration: InputDecoration(labelText: t.docNumber, helperText: t.docNumberHint, counterText: '')),
      const SizedBox(height: 14),
      if (needsDate) _DateField(label: t.expiresOn, value: _expires, onChanged: (d) => setState(() => _expires = d)),
      const SizedBox(height: 18),
      ActionButton(t.upload, _file == null || (needsDate && _expires == null) ? null : () async {
        await ref.read(apiProvider).upload(
          '/driver/documents',
          {'type': '${widget.type['code']}', if (_number.text.trim().isNotEmpty) 'number': _number.text.trim(), if (_expires != null) 'expires_on': _isoDate(_expires!)},
          _file!.name,
          _file!.bytes,
        );
        ref.invalidate(driverProvider);
        if (context.mounted) Navigator.pop(context);
      }),
    ]);
  }
}
