import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/features/dashboard/data/models/continuous_models.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/continuous_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

/// Evaluación continua del curso en un trimestre: actividades por dimensión
/// (Ley 070), notas por actividad, promedios y consolidación en la libreta.
class ContinuousAssessmentScreen extends ConsumerStatefulWidget {
  const ContinuousAssessmentScreen({super.key, required this.course, required this.trimester});

  final TeacherCourseModel course;
  final TeacherTrimester trimester;

  @override
  ConsumerState<ContinuousAssessmentScreen> createState() => _ContinuousAssessmentScreenState();
}

class _ContinuousAssessmentScreenState extends ConsumerState<ContinuousAssessmentScreen> {
  CourseTrimester get _args => (assignmentId: widget.course.id, trimesterId: widget.trimester.id);
  bool get _editable => widget.trimester.isOpen;

  void _snack(String msg, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(msg), backgroundColor: error ? AppTheme.danger : AppTheme.success));
  }

  void _refresh() {
    ref.invalidate(continuousBoardProvider(_args));
    ref.invalidate(continuousSummaryProvider(_args));
  }

  Future<void> _newItem() async {
    final created = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _NewItemSheet(args: _args),
    );
    if (created == true) {
      _refresh();
      _snack('Actividad creada.');
    }
  }

  Future<void> _delete(ContinuousItem item) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: const Text('¿Eliminar actividad?'),
        content: Text('Se borrarán «${item.title}» y sus ${item.gradedCount} nota(s). Los promedios se recalculan.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('CANCELAR')),
          TextButton(
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: () => Navigator.pop(c, true),
            child: const Text('ELIMINAR'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await ref.read(continuousRepositoryProvider).deleteItem(item.id);
      _refresh();
      _snack('Actividad eliminada.');
    } catch (e) {
      _snack(apiErrorMessage(e, 'No se pudo eliminar'), error: true);
    }
  }

  Future<void> _openItem(ContinuousBoard board, ContinuousItem item) async {
    final saved = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => _ItemScoresScreen(board: board, item: item, editable: _editable)),
    );
    if (saved == true) {
      _refresh();
      _snack('Notas de la actividad guardadas.');
    }
  }

  Future<void> _consolidate() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: const Text('¿Consolidar en la libreta?'),
        content: const Text(
          'Los promedios de las actividades reemplazan las notas SER, SABER, HACER y AUTO del trimestre en la planilla oficial.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('CANCELAR')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('CONSOLIDAR')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await ref.read(continuousRepositoryProvider).syncToTrimester(widget.course.id, widget.trimester.id);
      ref.invalidate(continuousSummaryProvider(_args));
      ref.invalidate(gradeSheetProvider((assignmentId: widget.course.id, trimesterId: widget.trimester.id)));
      _snack('Promedios consolidados en la libreta del trimestre.');
    } catch (e) {
      _snack(apiErrorMessage(e, 'No se pudo consolidar'), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          backgroundColor: AppTheme.pureWhite,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          iconTheme: const IconThemeData(color: AppTheme.inkBlack),
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('EVALUACIÓN CONTINUA', style: textTheme.labelSmall),
              Text('${widget.course.displayName} · ${widget.trimester.label}',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 11.5), maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
          bottom: const TabBar(
            labelColor: AppTheme.swissBlue,
            unselectedLabelColor: AppTheme.slateGray,
            indicatorColor: AppTheme.swissBlue,
            tabs: [Tab(text: 'ACTIVIDADES'), Tab(text: 'PROMEDIOS')],
          ),
        ),
        floatingActionButton: _editable
            ? FloatingActionButton.extended(
                key: const Key('continuous-new-item'),
                backgroundColor: AppTheme.swissBlue,
                foregroundColor: AppTheme.pureWhite,
                onPressed: _newItem,
                icon: const Icon(Icons.add_rounded),
                label: const Text('NUEVA ACTIVIDAD'),
              )
            : null,
        body: TabBarView(
          children: [
            _ActivitiesTab(args: _args, editable: _editable, onOpen: _openItem, onDelete: _delete),
            _AveragesTab(args: _args, editable: _editable, onConsolidate: _consolidate),
          ],
        ),
      ),
    );
  }
}

class _ActivitiesTab extends ConsumerWidget {
  const _ActivitiesTab({required this.args, required this.editable, required this.onOpen, required this.onDelete});

  final CourseTrimester args;
  final bool editable;
  final void Function(ContinuousBoard, ContinuousItem) onOpen;
  final void Function(ContinuousItem) onDelete;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final async = ref.watch(continuousBoardProvider(args));
    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async => ref.invalidate(continuousBoardProvider(args)),
      child: async.when(
        loading: () => ListView(padding: const EdgeInsets.all(24), children: const [SkeletonCard(lines: 3), SkeletonCard(lines: 3)]),
        error: (e, _) => ListView(padding: const EdgeInsets.all(24), children: [
          AppErrorState(message: apiErrorMessage(e, 'No se pudieron cargar las actividades'), onRetry: () => ref.invalidate(continuousBoardProvider(args))),
        ]),
        data: (board) => ListView(
          key: const Key('continuous-activities'),
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 96),
          children: [
            if (!editable)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: AppTheme.dangerSoft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
                child: const Text('Trimestre cerrado · solo lectura.', style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
              ),
            if (board.items.isEmpty)
              const AppEmptyState(
                icon: Icons.assignment_outlined,
                title: 'Sin actividades',
                message: 'Crea exámenes, tareas o prácticas por dimensión. Sus promedios alimentan la libreta del trimestre.',
              ),
            for (final d in AssessmentDimension.values)
              if (board.itemsOf(d).isNotEmpty) ...[
                Padding(
                  padding: const EdgeInsets.only(top: 8, bottom: 8),
                  child: Text('${d.label} · ${d.weight} PTS', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
                ),
                for (final item in board.itemsOf(d))
                  Card(
                    elevation: 0,
                    margin: const EdgeInsets.only(bottom: 8),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                      side: const BorderSide(color: AppTheme.lineGray),
                    ),
                    child: ListTile(
                      key: Key('continuous-item-${item.id}'),
                      onTap: () => onOpen(board, item),
                      title: Text(item.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: Text(
                        '${item.activityDate == null ? '' : '${item.activityDate!.day}/${item.activityDate!.month} · '}'
                        'sobre ${item.maxScore} · ${item.gradedCount}/${board.students.length} calificados',
                        style: const TextStyle(fontSize: 12),
                      ),
                      trailing: editable
                          ? IconButton(
                              tooltip: 'Eliminar actividad',
                              icon: const Icon(Icons.delete_outline_rounded, color: AppTheme.danger),
                              onPressed: () => onDelete(item),
                            )
                          : const Icon(Icons.chevron_right_rounded),
                    ),
                  ),
              ],
          ],
        ),
      ),
    );
  }
}

class _AveragesTab extends ConsumerWidget {
  const _AveragesTab({required this.args, required this.editable, required this.onConsolidate});

  final CourseTrimester args;
  final bool editable;
  final VoidCallback onConsolidate;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final board = ref.watch(continuousBoardProvider(args));
    final summary = ref.watch(continuousSummaryProvider(args));
    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async => ref.invalidate(continuousSummaryProvider(args)),
      child: summary.when(
        loading: () => ListView(padding: const EdgeInsets.all(24), children: const [SkeletonCard(lines: 4)]),
        error: (e, _) => ListView(padding: const EdgeInsets.all(24), children: [
          AppErrorState(message: apiErrorMessage(e, 'No se pudieron calcular los promedios'), onRetry: () => ref.invalidate(continuousSummaryProvider(args))),
        ]),
        data: (avgs) {
          final students = board.value?.students ?? const <ContinuousStudent>[];
          final pending = avgs.values.where((a) => a.total != null && !a.isConsolidated).length;
          return ListView(
            key: const Key('continuous-averages'),
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
            children: [
              if (editable && avgs.values.any((a) => a.total != null))
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      key: const Key('continuous-consolidate'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.swissBlue,
                        foregroundColor: AppTheme.pureWhite,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
                      ),
                      onPressed: onConsolidate,
                      icon: const Icon(Icons.move_down_rounded),
                      label: Text(pending > 0 ? 'CONSOLIDAR EN LIBRETA ($pending sin pasar)' : 'CONSOLIDAR EN LIBRETA'),
                    ),
                  ),
                ),
              Text('SER 10 · SABER 45 · HACER 40 · AUTO 5', style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
              const SizedBox(height: 8),
              if (students.isEmpty) const AppEmptyState(icon: Icons.groups_outlined, title: 'Sin estudiantes'),
              for (final s in students)
                _AverageRow(name: s.fullName, avg: avgs[s.enrollmentId] ?? const ContinuousAverage()),
            ],
          );
        },
      ),
    );
  }
}

class _AverageRow extends StatelessWidget {
  const _AverageRow({required this.name, required this.avg});

  final String name;
  final ContinuousAverage avg;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    String n(int? v) => v?.toString() ?? '—';
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(border: Border.all(color: AppTheme.lineGray), borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14)),
                const SizedBox(height: 2),
                Text(
                  'SER ${n(avg.ser)} · SABER ${n(avg.saber)} · HACER ${n(avg.hacer)} · AUTO ${n(avg.auto)}',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 11.5),
                ),
              ],
            ),
          ),
          if (avg.total != null)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: avg.isConsolidated
                  ? const StatusPill(text: 'EN LIBRETA', color: AppTheme.success, soft: AppTheme.successSoft)
                  : const StatusPill(text: 'SIN PASAR', color: AppTheme.warning, soft: AppTheme.warningSoft),
            ),
          Text(n(avg.total), style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w900, color: AppTheme.swissBlue)),
        ],
      ),
    );
  }
}

// ── Nueva actividad ────────────────────────────────────────────────────────
class _NewItemSheet extends ConsumerStatefulWidget {
  const _NewItemSheet({required this.args});

  final CourseTrimester args;

  @override
  ConsumerState<_NewItemSheet> createState() => _NewItemSheetState();
}

class _NewItemSheetState extends ConsumerState<_NewItemSheet> {
  final _title = TextEditingController();
  final _max = TextEditingController(text: '100');
  AssessmentDimension _dimension = AssessmentDimension.saber;
  DateTime _date = DateTime.now();
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _max.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final title = _title.text.trim();
    final max = int.tryParse(_max.text.trim());
    if (title.length < 3) return setState(() => _error = 'Escribe un título (mínimo 3 letras).');
    if (max == null || max < 1 || max > 100) return setState(() => _error = 'El puntaje máximo va de 1 a 100.');
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(continuousRepositoryProvider).createItem(
            assignmentId: widget.args.assignmentId,
            trimesterId: widget.args.trimesterId,
            dimension: _dimension,
            title: title,
            activityDate: _date,
            maxScore: max,
          );
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() {
        _saving = false;
        _error = apiErrorMessage(e, 'No se pudo crear la actividad');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Material(
      color: AppTheme.pureWhite,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg))),
      child: Padding(
        padding: EdgeInsets.fromLTRB(24, 20, 24, 24 + MediaQuery.of(context).viewInsets.bottom),
        child: SingleChildScrollView(
          child: Column(
            key: const Key('continuous-new-item-sheet'),
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('NUEVA ACTIVIDAD', style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
              const SizedBox(height: 12),
              SegmentedButton<AssessmentDimension>(
                showSelectedIcon: false,
                segments: [for (final d in AssessmentDimension.values) ButtonSegment(value: d, label: Text(d.label))],
                selected: {_dimension},
                onSelectionChanged: (v) => setState(() => _dimension = v.first),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('continuous-item-title'),
                controller: _title,
                maxLength: 150,
                decoration: const InputDecoration(labelText: 'Título', hintText: 'Examen 1 · Leyes de Newton', counterText: ''),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      key: const Key('continuous-item-max'),
                      controller: _max,
                      keyboardType: TextInputType.number,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                      decoration: const InputDecoration(labelText: 'Puntaje máximo'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.event_outlined, size: 18),
                      label: Text('${_date.day}/${_date.month}/${_date.year}'),
                      onPressed: () async {
                        final now = DateTime.now();
                        final d = await showDatePicker(context: context, initialDate: _date, firstDate: DateTime(now.year), lastDate: DateTime(now.year, 12, 31));
                        if (d != null) setState(() => _date = d);
                      },
                    ),
                  ),
                ],
              ),
              if (_error != null) ...[
                const SizedBox(height: 10),
                Text(_error!, style: const TextStyle(color: AppTheme.danger, fontSize: 12.5)),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  key: const Key('continuous-item-save'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.pureWhite,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: _saving ? null : _save,
                  child: Text(_saving ? 'CREANDO…' : 'CREAR ACTIVIDAD'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Notas de una actividad ─────────────────────────────────────────────────
class _ItemScoresScreen extends ConsumerStatefulWidget {
  const _ItemScoresScreen({required this.board, required this.item, required this.editable});

  final ContinuousBoard board;
  final ContinuousItem item;
  final bool editable;

  @override
  ConsumerState<_ItemScoresScreen> createState() => _ItemScoresScreenState();
}

class _ItemScoresScreenState extends ConsumerState<_ItemScoresScreen> {
  late final Map<String, TextEditingController> _ctrl = {
    for (final s in widget.board.students)
      s.enrollmentId: TextEditingController(text: _fmt(widget.item.scoreFor(s.enrollmentId)?.score)),
  };
  late final Map<String, bool> _exempt = {
    for (final s in widget.board.students) s.enrollmentId: widget.item.scoreFor(s.enrollmentId)?.isExempt ?? false,
  };
  bool _saving = false;
  String? _error;

  static String _fmt(double? v) => v == null ? '' : (v == v.roundToDouble() ? v.toInt().toString() : v.toString());

  @override
  void dispose() {
    for (final c in _ctrl.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final max = widget.item.maxScore;
    final scores = <ContinuousScore>[];
    for (final s in widget.board.students) {
      final exempt = _exempt[s.enrollmentId] == true;
      final text = _ctrl[s.enrollmentId]!.text.trim().replaceAll(',', '.');
      if (exempt) {
        scores.add(ContinuousScore(enrollmentId: s.enrollmentId, isExempt: true));
        continue;
      }
      if (text.isEmpty) continue;
      final v = double.tryParse(text);
      if (v == null || v < 0 || v > max) {
        setState(() => _error = 'La nota de ${s.fullName} debe estar entre 0 y $max.');
        return;
      }
      scores.add(ContinuousScore(enrollmentId: s.enrollmentId, score: v));
    }
    if (scores.isEmpty) {
      setState(() => _error = 'Ingresa al menos una nota.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(continuousRepositoryProvider).saveScores(widget.item.id, scores);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() {
        _saving = false;
        _error = apiErrorMessage(e, 'No se pudieron guardar las notas');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final item = widget.item;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppTheme.inkBlack),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(item.title.toUpperCase(), style: textTheme.labelSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            Text('${item.dimension.label} · sobre ${item.maxScore}', style: textTheme.bodyLarge?.copyWith(fontSize: 11.5)),
          ],
        ),
      ),
      body: ListView(
        key: const Key('continuous-scores'),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(_error!, style: const TextStyle(color: AppTheme.danger, fontSize: 12.5)),
            ),
          for (final s in widget.board.students)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                children: [
                  Expanded(child: Text(s.fullName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5))),
                  SizedBox(
                    width: 72,
                    child: TextField(
                      key: Key('score-${s.enrollmentId}'),
                      controller: _ctrl[s.enrollmentId],
                      enabled: widget.editable && _exempt[s.enrollmentId] != true,
                      textAlign: TextAlign.center,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
                      decoration: const InputDecoration(isDense: true, hintText: '—'),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Tooltip(
                    message: 'Exento (no cuenta en el promedio)',
                    child: Checkbox(
                      value: _exempt[s.enrollmentId] == true,
                      onChanged: widget.editable ? (v) => setState(() => _exempt[s.enrollmentId] = v == true) : null,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
      bottomNavigationBar: widget.editable
          ? SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
                child: ElevatedButton(
                  key: const Key('continuous-scores-save'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.pureWhite,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: _saving ? null : _save,
                  child: Text(_saving ? 'GUARDANDO…' : 'GUARDAR NOTAS'),
                ),
              ),
            )
          : null,
    );
  }
}
