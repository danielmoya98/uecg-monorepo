import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../../core/network/api_error.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/app_state_views.dart';
import '../../../../../core/widgets/skeleton.dart';
import '../../../../../core/widgets/kuntur.dart';
import '../../../data/models/departure_models.dart';
import '../../providers/portero_provider.dart';
import '../../widgets/departure_sheets.dart';
import '../../widgets/portero_widgets.dart';

/// Historial de salidas por día, con búsqueda y filtro por tipo.
class PorteroHistoryView extends ConsumerStatefulWidget {
  const PorteroHistoryView({super.key});

  @override
  ConsumerState<PorteroHistoryView> createState() => _PorteroHistoryViewState();
}

class _PorteroHistoryViewState extends ConsumerState<PorteroHistoryView> {
  final _searchCtrl = TextEditingController();
  DepartureType? _type;
  bool _hallway = false; // false: salidas · true: controles de pasillo

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDay(DateTime current) async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: DateTime(now.year - 1),
      lastDate: now,
      helpText: 'DÍA A CONSULTAR',
    );
    if (picked != null) ref.read(porteroHistoryDayProvider.notifier).set(picked);
  }

  Future<void> _loadMore() async {
    try {
      await ref.read(porteroHistoryProvider.notifier).loadMore();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiErrorMessage(e, 'No se pudo cargar más'))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final day = ref.watch(porteroHistoryDayProvider);
    final history = ref.watch(porteroHistoryProvider);
    final now = DateTime.now();
    final isToday = day.year == now.year && day.month == now.month && day.day == now.day;

    return Column(
      children: [
        // Selector de día
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
          child: Row(
            children: [
              IconButton(
                key: const Key('history-prev-day'),
                tooltip: 'Día anterior',
                onPressed: () => ref.read(porteroHistoryDayProvider.notifier).shift(-1),
                icon: const Icon(Icons.chevron_left_rounded),
              ),
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                  onTap: () => _pickDay(day),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.calendar_today_outlined, size: 16, color: AppTheme.swissBlue),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(PorteroFormat.dayLabel(day),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.labelSmall?.copyWith(color: AppTheme.inkBlack, fontSize: 11.5)),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              IconButton(
                key: const Key('history-next-day'),
                tooltip: 'Día siguiente',
                onPressed: isToday ? null : () => ref.read(porteroHistoryDayProvider.notifier).shift(1),
                icon: const Icon(Icons.chevron_right_rounded),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 4, 24, 8),
          child: SizedBox(
            width: double.infinity,
            child: SegmentedButton<bool>(
              key: const Key('history-mode'),
              showSelectedIcon: false,
              style: SegmentedButton.styleFrom(
                selectedBackgroundColor: AppTheme.swissBlue,
                selectedForegroundColor: AppTheme.onBlue,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              ),
              segments: const [
                ButtonSegment(value: false, icon: Icon(Icons.logout_rounded, size: 18), label: Text('SALIDAS')),
                ButtonSegment(value: true, icon: Icon(Icons.manage_search_rounded, size: 18), label: Text('PASILLO')),
              ],
              selected: {_hallway},
              onSelectionChanged: (v) => setState(() => _hallway = v.first),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 4, 24, 8),
          child: TextField(
            key: const Key('history-search'),
            controller: _searchCtrl,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              isDense: true,
              prefixIcon: const Icon(Icons.search_rounded, size: 20),
              hintText: _hallway ? 'Buscar alumno, curso o materia' : 'Buscar alumno, curso, RUDE o quien retira',
              suffixIcon: _searchCtrl.text.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.close_rounded, size: 18),
                      onPressed: () => setState(_searchCtrl.clear),
                    ),
            ),
          ),
        ),
        if (_hallway) ...[
          const Divider(height: 1),
          Expanded(child: _HallwayList(query: _searchCtrl.text)),
        ] else ...[
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 24),
              children: [
                _chip(null, 'TODAS', history.value?.items ?? const []),
                for (final t in DepartureType.values) _chip(t, t.shortLabel, history.value?.items ?? const []),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: RefreshIndicator(
              color: AppTheme.swissBlue,
              onRefresh: () async {
                ref.invalidate(porteroHistoryProvider);
                await ref
                    .read(porteroHistoryProvider.future)
                    .catchError((_) => const PorteroHistoryState(items: [], total: 0, hasMore: false));
              },
              child: history.when(
                loading: () => ListView(
                  padding: const EdgeInsets.all(24),
                  children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 2), SkeletonCard(lines: 2)],
                ),
                error: (e, _) => ListView(
                  padding: const EdgeInsets.all(24),
                  children: [
                    AppErrorState(
                      message: apiErrorMessage(e, 'No se pudo cargar el historial'),
                      onRetry: () => ref.invalidate(porteroHistoryProvider),
                    ),
                  ],
                ),
                data: (state) {
                  final items = state.items
                      .where((r) => (_type == null || r.type == _type) && r.matches(_searchCtrl.text))
                      .toList();
                  final filtering = _type != null || _searchCtrl.text.trim().isNotEmpty;
                  if (state.items.isEmpty) {
                    return ListView(
                      padding: const EdgeInsets.all(24),
                      children: [
                        AppEmptyState(
                          pose: KunturPose.rest,
                          title: isToday ? 'Sin salidas hoy' : 'Sin salidas ese día',
                          message: 'Las salidas que registres aparecerán aquí con la hora y quién retiró.',
                        ),
                      ],
                    );
                  }
                  return ListView.builder(
                    key: const Key('history-list'),
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(24, 12, 24, 32),
                    itemCount: items.length + 2,
                    itemBuilder: (context, i) {
                      if (i == 0) {
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Text(
                            filtering
                                ? '${items.length} de ${state.items.length} cargadas · ${state.total} en total'
                                : '${state.total} salida(s) registradas',
                            style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray),
                          ),
                        );
                      }
                      if (i == items.length + 1) {
                        if (!state.hasMore) return const SizedBox(height: 8);
                        return Padding(
                          padding: const EdgeInsets.only(top: 12),
                          child: Center(
                            child: state.loadingMore
                                ? const CircularProgressIndicator()
                                : OutlinedButton(onPressed: _loadMore, child: const Text('CARGAR MÁS')),
                          ),
                        );
                      }
                      final record = items[i - 1];
                      return Column(
                        children: [
                          if (i > 1) const Divider(height: 1),
                          DepartureTile(
                            record: record,
                            onTap: () => showPorteroSheet<void>(context, DepartureDetailSheet(record: record)),
                          ),
                        ],
                      );
                    },
                  );
                },
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _chip(DepartureType? type, String label, List<DepartureRecord> items) {
    final count = type == null ? items.length : items.where((r) => r.type == type).length;
    final selected = _type == type;
    return Padding(
      padding: const EdgeInsets.only(right: 8, top: 4, bottom: 4),
      child: ChoiceChip(
        label: Text('$label · $count'),
        selected: selected,
        showCheckmark: false,
        selectedColor: AppTheme.swissBlue,
        labelStyle: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: selected ? AppTheme.onBlue : AppTheme.inkBlack,
        ),
        onSelected: (_) => setState(() => _type = type),
      ),
    );
  }
}

/// Controles de pasillo del día elegido.
class _HallwayList extends ConsumerWidget {
  const _HallwayList({required this.query});

  final String query;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final async = ref.watch(porteroHallwayProvider);
    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(porteroHallwayProvider);
        await ref.read(porteroHallwayProvider.future).catchError((_) => const <HallwayCheckRecord>[]);
      },
      child: async.when(
        loading: () => ListView(
          padding: const EdgeInsets.all(24),
          children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 2)],
        ),
        error: (e, _) => ListView(
          padding: const EdgeInsets.all(24),
          children: [
            AppErrorState(
              message: apiErrorMessage(e, 'No se pudieron cargar los controles de pasillo'),
              onRetry: () => ref.invalidate(porteroHallwayProvider),
            ),
          ],
        ),
        data: (all) {
          final q = query.trim().toLowerCase();
          final items = q.isEmpty
              ? all
              : all
                  .where((r) => [r.studentName, r.classroom, r.expectedSubject ?? '', r.expectedTeacher ?? '']
                      .any((f) => f.toLowerCase().contains(q)))
                  .toList();
          if (all.isEmpty) {
            return ListView(
              padding: const EdgeInsets.all(24),
              children: const [
                AppEmptyState(
                  pose: KunturPose.point,
                  title: 'Sin controles de pasillo',
                  message: 'Los controles que hagas desde ESCANEAR › PASILLO aparecerán aquí.',
                ),
              ],
            );
          }
          final outOfClass = all.where((r) => r.isOutOfClass).length;
          return ListView.builder(
            key: const Key('hallway-list'),
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 12, 24, 32),
            itemCount: items.length + 1,
            itemBuilder: (context, i) {
              if (i == 0) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    '${all.length} control(es) · $outOfClass fuera de clase sin pase',
                    style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray),
                  ),
                );
              }
              final r = items[i - 1];
              final (label, color, soft) = r.hasHallwayPass
                  ? ('CON PASE', AppTheme.success, AppTheme.successSoft)
                  : r.isOutOfClass
                      ? ('FUERA DE CLASE', AppTheme.danger, AppTheme.dangerSoft)
                      : ('SIN CLASE', AppTheme.slateGray, AppTheme.surfaceTint);
              return Column(
                children: [
                  if (i > 1) const Divider(height: 1),
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SizedBox(
                          width: 52,
                          child: Text(
                            PorteroFormat.time(r.timestamp),
                            style:
                                textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: AppTheme.inkBlack),
                          ),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(PorteroFormat.titleCase(r.studentName),
                                  style: textTheme.titleMedium
                                      ?.copyWith(fontWeight: FontWeight.w700, color: AppTheme.inkBlack)),
                              Text(r.classroom, style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
                              if (r.hadClass)
                                Text('Debía estar en ${r.expectedSubject}',
                                    style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.inkBlack)),
                              if (r.reason != null)
                                Text(r.reason!,
                                    style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, fontStyle: FontStyle.italic)),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(20)),
                          child: Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9, color: color)),
                        ),
                      ],
                    ),
                  ),
                ],
              );
            },
          );
        },
      ),
    );
  }
}
