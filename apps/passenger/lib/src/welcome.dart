import 'package:material_ui/material_ui.dart';
import 'package:navuka_core/navuka_core.dart';

class Welcome extends StatefulWidget {
  const Welcome({super.key});
  @override
  State<Welcome> createState() => _WelcomeState();
}

class _WelcomeState extends State<Welcome> {
  final _pages = PageController();
  int _at = 0;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.t;
    final text = Theme.of(context).textTheme;
    final pages = [(Icons.two_wheeler, t.onboardTitle1, t.onboardBody1), (Icons.receipt_long, t.onboardTitle2, t.onboardBody2), (Icons.share_location, t.onboardTitle3, t.onboardBody3)];
    void done() => WelcomeDone().dispatch(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(children: [
                Row(children: [const BrandMark(size: 40), const Spacer(), const LanguageButton()]),
                Expanded(
                  child: PageView(
                    controller: _pages,
                    onPageChanged: (i) => setState(() => _at = i),
                    children: [
                      for (final (icon, title, body) in pages)
                        Center(
                          child: SingleChildScrollView(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Container(
                                width: 112,
                                height: 112,
                                decoration: BoxDecoration(color: Brand.marigold, borderRadius: BorderRadius.circular(28)),
                                child: Icon(icon, size: 60, color: Brand.ink),
                              ),
                              const SizedBox(height: 32),
                              Text(title, style: text.headlineMedium!.copyWith(fontWeight: FontWeight.w600, height: 1.15)),
                              const SizedBox(height: 12),
                              Text(body, style: text.bodyLarge),
                            ]),
                          ),
                        ),
                    ],
                  ),
                ),
                Semantics(
                  label: '${_at + 1}/3',
                  child: Row(children: [
                    for (var i = 0; i < 3; i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        width: i == _at ? 28 : 10,
                        height: 10,
                        margin: const EdgeInsets.only(right: 6),
                        decoration: BoxDecoration(color: i == _at ? Theme.of(context).colorScheme.primary : Theme.of(context).colorScheme.outlineVariant, borderRadius: BorderRadius.circular(5)),
                      ),
                  ]),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _at == 2 ? done : () => _pages.nextPage(duration: const Duration(milliseconds: 250), curve: Curves.easeOut),
                    child: Text(_at == 2 ? t.getStarted : t.next),
                  ),
                ),
                Visibility.maintain(visible: _at < 2, child: TextButton(onPressed: done, child: Text(t.skip))),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}
