import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';
import 'places.dart';

final _contacts = FutureProvider.autoDispose<List<Json>>((ref) => ref.watch(apiProvider).list('/me/emergency-contacts'));
final _blocked = FutureProvider.autoDispose<List<Json>>((ref) => ref.watch(apiProvider).list('/blocked-drivers'));

class AccountTab extends ConsumerWidget {
  const AccountTab({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    final me = ref.watch(sessionProvider).value;
    if (me == null) return const SizedBox();
    Widget row(IconData icon, String label, Widget screen) => ListTile(leading: Icon(icon), title: Text(label), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, screen));
    return Scaffold(
      appBar: AppBar(title: Text(t.navAccount), actions: const [LanguageButton(), SizedBox(width: 12)]),
      body: Body(padding: const EdgeInsets.all(16), children: [
        Panel(children: [
          Row(children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${me['full_name']}', style: Theme.of(context).textTheme.titleLarge), Text('${me['phone'] ?? me['email'] ?? ''}')])),
            IconButton(tooltip: t.fullName, icon: const Icon(Icons.edit_outlined), onPressed: () => _editName(context, ref, '${me['full_name']}')),
          ]),
          if ((me['credit_minor'] as num? ?? 0) > 0) Padding(padding: const EdgeInsets.only(top: 8), child: Text(t.creditBalance(context.money(me['credit_minor'] as num, '${me['currency']}')))),
        ]),
        Card(
          clipBehavior: Clip.antiAlias,
          child: Column(children: [
            row(Icons.star_outline, t.savedPlaces, const _PlacesScreen()),
            row(Icons.contact_phone_outlined, t.emergencyContacts, const _ContactsScreen()),
            row(Icons.payments_outlined, t.payments, const _PaymentsScreen()),
            row(Icons.notifications_outlined, t.notifications, const NotificationsScreen()),
            row(Icons.tune, t.notificationSettings, const NotificationSettingsScreen()),
            row(Icons.block, t.blockedDrivers, const _BlockedScreen()),
            row(Icons.help_outline, t.help, const HelpScreen()),
          ]),
        ),
        const SizedBox(height: 16),
        ActionButton(t.signOut, () => ref.read(sessionProvider.notifier).signOut(), quiet: true),
        const SizedBox(height: 8),
        ActionButton(t.deleteAccount, () => _delete(context, ref), quiet: true, danger: true),
      ]),
    );
  }

  void _editName(BuildContext context, WidgetRef ref, String name) {
    final text = TextEditingController(text: name);
    sheet<void>(context, title: context.t.fullName, children: (c) => [
      TextField(controller: text, autofocus: true, maxLength: 80, decoration: InputDecoration(labelText: c.t.fullName)),
      ActionButton(c.t.save, () async {
        if (text.text.trim().isEmpty) return;
        await ref.read(apiProvider).patch('/me', {'full_name': text.text.trim()});
        await ref.read(sessionProvider.notifier).reload();
        if (c.mounted) Navigator.pop(c);
      }),
    ]);
  }

  Future<void> _delete(BuildContext context, WidgetRef ref) => sheet<void>(context, title: context.t.deleteAccount, children: (c) => [
    Text(c.t.deleteBody),
    const SizedBox(height: 16),
    ActionButton(c.t.deleteAccount, () async {
      await ref.read(apiProvider).delete('/me');
      if (c.mounted) Navigator.pop(c);
      await ref.read(sessionProvider.notifier).forget();
    }, danger: true),
    const SizedBox(height: 8),
    ActionButton(c.t.cancel, () async => Navigator.pop(c), quiet: true),
  ]);
}

/// A list of things that can be removed, with an optional button to add one.
class _Managed extends ConsumerWidget {
  const _Managed({required this.title, required this.provider, required this.empty, required this.name, this.detail, required this.remove, this.removeLabel, this.intro, this.addLabel, this.onAdd, this.max = 1000});
  final String title, empty;
  final String? intro, addLabel, removeLabel;
  final FutureProvider<List<Json>> provider;
  final String Function(Json) name;
  final String Function(Json)? detail;
  final String Function(Json) remove;
  final Future<void> Function()? onAdd;
  final int max;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: Loaded(
      ref.watch(provider),
      retry: () => ref.invalidate(provider),
      builder: (all) => Body(children: [
        if (intro != null) Text(intro!),
        if (all.isEmpty) Empty(empty),
        for (final x in all)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(name(x)),
            subtitle: detail == null ? null : Text(detail!(x)),
            trailing: ActionButton(removeLabel ?? context.t.remove, () async {
              await ref.read(apiProvider).delete(remove(x));
              ref.invalidate(provider);
            }, quiet: true, expand: false),
          ),
        const SizedBox(height: 12),
        if (addLabel != null && all.length < max) ActionButton(addLabel!, onAdd, icon: Icons.add),
      ]),
    ),
  );
}

class _PlacesScreen extends ConsumerWidget {
  const _PlacesScreen();
  @override
  Widget build(BuildContext context, WidgetRef ref) => _Managed(
    title: context.t.savedPlaces,
    provider: savedPlacesProvider,
    empty: context.t.noSaved,
    name: (p) => '${p['label']}',
    detail: (p) => '${p['address']}',
    remove: (p) => '/me/places/${p['id']}',
    addLabel: context.t.addPlace,
    onAdd: () async {
      final p = await pickPlace(context, title: context.t.addPlace);
      if (p == null || !context.mounted) return;
      final label = TextEditingController();
      await sheet<void>(context, title: p.name, children: (c) => [
        TextField(controller: label, autofocus: true, maxLength: 40, decoration: InputDecoration(labelText: c.t.placeLabel)),
        ActionButton(c.t.save, () async {
          if (label.text.trim().isEmpty) return;
          await ref.read(apiProvider).put('/me/places', {...p.toStop(), 'label': label.text.trim()});
          ref.invalidate(savedPlacesProvider);
          if (c.mounted) Navigator.pop(c);
        }),
      ]);
    },
  );
}

class _ContactsScreen extends ConsumerWidget {
  const _ContactsScreen();
  @override
  Widget build(BuildContext context, WidgetRef ref) => _Managed(
    title: context.t.emergencyContacts,
    provider: _contacts,
    intro: context.t.contactsBody,
    empty: '',
    max: 3,
    name: (p) => '${p['full_name']}',
    detail: (p) => '${p['phone']}',
    remove: (p) => '/me/emergency-contacts/${p['id']}',
    addLabel: context.t.add,
    onAdd: () async {
      final name = TextEditingController(), phone = TextEditingController(text: '+91 ');
      await sheet<void>(context, title: context.t.emergencyContacts, children: (c) => [
        TextField(controller: name, autofocus: true, maxLength: 80, decoration: InputDecoration(labelText: c.t.fullName, counterText: '')),
        const SizedBox(height: 12),
        TextField(controller: phone, keyboardType: TextInputType.phone, decoration: InputDecoration(labelText: c.t.phone)),
        const SizedBox(height: 16),
        ActionButton(c.t.save, () async {
          if (name.text.trim().isEmpty) return;
          await ref.read(apiProvider).post('/me/emergency-contacts', {'full_name': name.text.trim(), 'phone': phone.text.trim()});
          ref.invalidate(_contacts);
          if (c.mounted) Navigator.pop(c);
        }),
      ]);
    },
  );
}

class _BlockedScreen extends StatelessWidget {
  const _BlockedScreen();
  @override
  Widget build(BuildContext context) => _Managed(
    title: context.t.blockedDrivers,
    provider: _blocked,
    empty: context.t.noBlocked,
    name: (p) => '${p['name']}',
    remove: (p) => '/blocked-drivers/${p['driver_id']}',
    removeLabel: context.t.unblock,
  );
}

class _PaymentsScreen extends StatelessWidget {
  const _PaymentsScreen();
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(context.t.payments)),
    body: PagedList(
      path: '/payments',
      empty: context.t.noPayments,
      row: (context, p, _) => ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Icon(methodIcon('${p['method']}')),
        title: Text('${p['dropoff_address']}', maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text('${context.dateTime(DateTime.parse('${p['created_at']}'))} · ${switch (p['status']) { 'succeeded' => context.t.stPaid, 'refunded' => context.t.stRefunded, _ => context.t.stPaymentDue }}'),
        trailing: Text(context.money(p['amount_minor'] as num, '${p['currency']}'), style: Theme.of(context).textTheme.titleMedium),
      ),
    ),
  );
}
