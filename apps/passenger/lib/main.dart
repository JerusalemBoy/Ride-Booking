import 'package:navuka_core/navuka_core.dart';
import 'src/home.dart';
import 'src/welcome.dart';

void main() => runNavuka(audience: 'passenger', home: const HomeShell(), firstRun: const Welcome());
