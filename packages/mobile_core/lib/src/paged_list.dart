import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'api.dart';
import 'format.dart';
import 'session.dart';
import 'widgets.dart';

/// A list read from the API a page at a time.
class PagedList extends ConsumerStatefulWidget {
  const PagedList({super.key, required this.path, required this.empty, required this.row, this.header});
  final String path, empty;
  final Widget Function(BuildContext, Json, VoidCallback reload) row;
  final Widget? header;
  @override
  ConsumerState<PagedList> createState() => _PagedListState();
}

class _PagedListState extends ConsumerState<PagedList> {
  static const _size = 20;
  AsyncValue<List<Json>> _items = const AsyncLoading();
  int _total = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<ApiPage> _page(int n) => ref.read(apiProvider).page('${widget.path}${widget.path.contains('?') ? '&' : '?'}page=$n&per_page=$_size');

  Future<void> _load() async {
    final r = await AsyncValue.guard(() async {
      final p = await _page(1);
      _total = p.total;
      return p.items;
    });
    if (mounted) setState(() => _items = r);
  }

  Future<void> _more() async {
    final have = _items.requireValue;
    final p = await _page(have.length ~/ _size + 1);
    final seen = {for (final i in have) i['id']}; // new items may have pushed old ones onto the next page
    if (mounted) setState(() => _items = AsyncData([...have, ...p.items.where((i) => !seen.contains(i['id']))]));
  }

  @override
  Widget build(BuildContext context) => Loaded(
    _items,
    retry: () {
      setState(() => _items = const AsyncLoading());
      _load();
    },
    builder: (items) => Body(onRefresh: _load, children: [
      ?widget.header,
      if (items.isEmpty) Empty(widget.empty),
      for (final i in items) widget.row(context, i, _load),
      if (items.length < _total && items.length % _size == 0) ActionButton(context.t.loadMore, _more, quiet: true),
    ]),
  );
}
