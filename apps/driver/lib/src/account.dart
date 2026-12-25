import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';
import 'data.dart';
import 'registration.dart';

class DriverAccountTab extends ConsumerWidget {
  const DriverAccountTab({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    Widget row(IconData icon, String label, Widget screen) => ListTile(leading: Icon(icon), title: Text(label), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, screen));
    return Scaffold(
      appBar: AppBar(title: Text(t.navAccount), actions: const [LanguageButton(), SizedBox(width: 12)]),
      body: Loaded(
        ref.watch(driverProvider),
        retry: () => ref.invalidate(driverProvider),
        builder: (me) {
          final v = me['vehicle'] as Json?;
          return Body(children: [
            Panel(children: [
              Row(children: [Expanded(child: Text('${me['full_name']}', style: text.titleLarge)), Text(me['rating'] == null ? t.newDriver : '★ ${me['rating']}', style: text.titleMedium)]),
              Text('${me['phone'] ?? ''}'),
              if (v != null) ...[const Divider(height: 24), Line(t.vehicle, '${v['registration_no']}', strong: true), Text('${v['colour']} ${v['make']} ${v['model']}')],
            ]),
            Card(
              clipBehavior: Clip.antiAlias,
              child: Column(children: [
                row(Icons.description_outlined, t.documents, const DocumentsScreen()),
                row(Icons.edit_outlined, t.editDetails, const RegistrationScreen()),
                row(Icons.notifications_outlined, t.notifications, const NotificationsScreen()),
                row(Icons.tune, t.notificationSettings, const NotificationSettingsScreen()),
                row(Icons.help_outline, t.help, const HelpScreen()),
              ]),
            ),
            const SizedBox(height: 16),
            ActionButton(t.signOut, () async {
              // A driver who signs out must stop getting requests. This fails, and says why, during a ride.
              await ref.read(apiProvider).put('/driver/online', {'online': false});
              await ref.read(sessionProvider.notifier).signOut();
            }, quiet: true),
          ]);
        },
      ),
    );
  }
}
