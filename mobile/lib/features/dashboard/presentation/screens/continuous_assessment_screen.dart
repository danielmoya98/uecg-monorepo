import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/continuous_models.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/continuous_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

/// Cuaderno pedagógico del curso en un trimestre: actividades por dimensión
/// (Ley 070), registro de entregas y promedios. La planilla trimestral se
/// recalcula sola en la API cada vez que se guarda un registro.
class ContinuousAssessmentScreen extends ConsumerStatefulWidget {
  const ContinuousAssessmentScreen({super.key, required this.course, required this.trimester});

  final TeacherCourseModel course;
  final TeacherTrimester trimester;

  @override
  ConsumerState<ContinuousAssessmentScreen> createState() => _ContinuousAssessmentScreenState();
}

class _ContinuousAssessmentScreenState extends ConsumerState<ContinuousAssessmentScreen> {
  CourseTrimester get _args => (assignmentId: widget.course.id, trimesterId: widget.trimester.id);
  // El titular cubierto por una suplencia solo ve las actividades.
  bool get _editable => widget.trimester.isOpen && !widget.course.gradesReadOnly;

  void _snack(String msg, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(msg), backgroundColor: error ? AppTheme.danger : AppTheme.success));
  }

  void _refresh() {
    ref.invalidate(continuousBoardProvider(_args));
    ref.invalidate(continuousSummaryProvider(_args));
    ref.invalidate(gradeSheetProvider((assignmentId: widget.course.id, trimesterId: widget.trimester.id)));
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
        content: Text('Se borrarán «${item.title}» y su registro (${item.gradedCount}). La planilla se recalcula.'),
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
      _snack('Registro guardado. La planilla se recalculó.');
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
          iconTheme: IconThemeData(color: AppTheme.inkBlack),
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('CUADERNO PEDAGÓGICO', style: textTheme.labelSmall),
              Text('${widget.course.displayName} · ${widget.trimester.label}',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 11.5), maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
          bottom: TabBar(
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
                foregroundColor: AppTheme.onBlue,
                onPressed: _newItem,
                icon: const Icon(Icons.add_rounded),
                label: const Text('NUEVA ACTIVIDAD'),
              )
            : null,
        body: TabBarView(
          children: [
            _ActivitiesTab(
              args: _args,
              editable: _editable,
              lockedNote: widget.course.gradesReadOnly
                  ? '${widget.course.substitution!.note}: las actividades las registra el suplente. Solo lectura.'
                  : 'Trimestre cerrado · solo lectura.',
              onOpen: _openItem,
              onDelete: _delete,
            ),
            _AveragesTab(args: _args),
          ],
        ),
      ),
    );
  }
}

class _ActivitiesTab extends ConsumerWidget {
  const _ActivitiesTab({
    required this.args,
    required this.editable,
    required this.lockedNote,
    required this.onOpen,
    required this.onDelete,
  });

  final CourseTrimester args;
  final bool editable;
  final String lockedNote;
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
                child: Text(lockedNote, style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
              ),
            if (board.items.isEmpty)
              const AppEmptyState(
                pose: KunturPose.point,
                title: 'Sin actividades',
                message: 'Crea tareas o valoraciones por dimensión. La planilla del trimestre se calcula sola con el registro.',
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
                      side: BorderSide(color: AppTheme.lineGray),
                    ),
                    child: ListTile(
                      key: Key('continuous-item-${item.id}'),
                      onTap: () => onOpen(board, item),
                      title: Text(item.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      subtitle: Text(
                        '${item.kind == ContinuousItemKind.activity ? 'Con entrega' : 'Valoración'}'
                        '${item.dueDate != null ? ' · entrega ${_dm(item.dueDate!)}' : item.activityDate != null ? ' · ${_dm(item.activityDate!)}' : ''}'
                        ' · sobre ${item.maxScore}\n'
                        '${item.countOf(ContinuousScoreStatus.delivered)} ${ContinuousScoreStatus.delivered.label(item.kind).toLowerCase()}'
                        '${item.countOf(ContinuousScoreStatus.notDelivered) > 0 ? ' · ${item.countOf(ContinuousScoreStatus.notDelivered)} ${ContinuousScoreStatus.notDelivered.label(item.kind).toLowerCase()}' : ''}'
                        '${board.students.length - item.gradedCount > 0 ? ' · ${board.students.length - item.gradedCount} pendiente' : ''}',
                        style: const TextStyle(fontSize: 12),
                      ),
                      isThreeLine: true,
                      trailing: editable
                          ? IconButton(
                              tooltip: 'Eliminar actividad',
                              icon: Icon(Icons.delete_outline_rounded, color: AppTheme.danger),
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
  const _AveragesTab({required this.args});

  final CourseTrimester args;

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
          return ListView(
            key: const Key('continuous-averages'),
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
            children: [
              Text(
                'No entregó cuenta 0 · exentos y pendientes no cuentan.',
                style: textTheme.bodyLarge?.copyWith(fontSize: 12),
              ),
              const SizedBox(height: 4),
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
                  ? StatusPill(text: 'EN PLANILLA', color: AppTheme.success, soft: AppTheme.successSoft)
                  : StatusPill(text: 'SIN APLICAR', color: AppTheme.warning, soft: AppTheme.warningSoft),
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
  ContinuousItemKind _kind = ContinuousItemKind.activity;
  DateTime _date = DateTime.now();
  DateTime? _due;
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
    final due = _kind == ContinuousItemKind.activity ? _due : null;
    if (due != null && DateTime(due.year, due.month, due.day).isBefore(DateTime(_date.year, _date.month, _date.day))) {
      return setState(() => _error = 'La entrega no puede ser antes de la fecha de la actividad.');
    }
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
            kind: _kind,
            dueDate: due,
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
        padding: EdgeInsets.fromLTRB(24, 20, 24, 24 + MediaQuery.viewInsetsOf(context).bottom),
        child: SingleChildScrollView(
          child: Column(
            key: const Key('continuous-new-item-sheet'),
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('NUEVA ACTIVIDAD', style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
              const SizedBox(height: 12),
              SegmentedButton<ContinuousItemKind>(
                key: const Key('continuous-item-kind'),
                showSelectedIcon: false,
                segments: const [
                  ButtonSegment(value: ContinuousItemKind.activity, label: Text('Con entrega'), icon: Icon(Icons.campaign_outlined, size: 18)),
                  ButtonSegment(value: ContinuousItemKind.assessment, label: Text('Valoración'), icon: Icon(Icons.fact_check_outlined, size: 18)),
                ],
                selected: {_kind},
                onSelectionChanged: (v) => setState(() => _kind = v.first),
              ),
              const SizedBox(height: 6),
              Text(
                _kind == ContinuousItemKind.activity
                    ? 'Se avisa a los estudiantes. La entrega se registra en clase (sin archivos).'
                    : 'Examen, exposición u observación en clase. Sin aviso a los estudiantes.',
                style: textTheme.bodyLarge?.copyWith(fontSize: 11.5),
              ),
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
              if (_kind == ContinuousItemKind.activity) ...[
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  key: const Key('continuous-item-due'),
                  icon: const Icon(Icons.event_available_outlined, size: 18),
                  label: Text(_due == null ? 'Fecha de entrega (opcional)' : 'Entrega: ${_due!.day}/${_due!.month}/${_due!.year}'),
                  onPressed: () async {
                    final d = await showDatePicker(
                      context: context,
                      initialDate: _due ?? _date,
                      firstDate: _date,
                      lastDate: DateTime(_date.year, 12, 31),
                    );
                    if (d != null) setState(() => _due = d);
                  },
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: 10),
                Text(_error!, style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  key: const Key('continuous-item-save'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.onBlue,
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
      s.enrollmentId: TextEditingController(
        text: _initialStatus(s.enrollmentId) == ContinuousScoreStatus.delivered
            ? _fmt(widget.item.scoreFor(s.enrollmentId)?.score)
            : '',
      ),
  };
  late final Map<String, ContinuousScoreStatus> _initial = {
    for (final s in widget.board.students) s.enrollmentId: _initialStatus(s.enrollmentId),
  };
  late final Map<String, ContinuousScoreStatus> _status = {..._initial};
  bool _saving = false;
  String? _error;

  ContinuousScoreStatus _initialStatus(String enrollmentId) =>
      widget.item.scoreFor(enrollmentId)?.status ?? ContinuousScoreStatus.pending;

  static String _fmt(double? v) => v == null ? '' : (v == v.roundToDouble() ? v.toInt().toString() : v.toString());

  @override
  void dispose() {
    for (final c in _ctrl.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _setStatus(String enrollmentId, ContinuousScoreStatus status) => setState(() {
        _status[enrollmentId] = status;
        if (status != ContinuousScoreStatus.delivered) _ctrl[enrollmentId]!.clear();
      });

  int get _newNotDelivered => widget.board.students
      .where((s) =>
          _status[s.enrollmentId] == ContinuousScoreStatus.notDelivered &&
          _initial[s.enrollmentId] != ContinuousScoreStatus.notDelivered)
      .length;

  Future<void> _save() async {
    final max = widget.item.maxScore;
    final scores = <ContinuousScore>[];
    for (final s in widget.board.students) {
      final status = _status[s.enrollmentId]!;
      final text = _ctrl[s.enrollmentId]!.text.trim().replaceAll(',', '.');
      final original = widget.item.scoreFor(s.enrollmentId);
      if (status == ContinuousScoreStatus.delivered) {
        final v = double.tryParse(text);
        if (v == null || v < 0 || v > max) {
          setState(() => _error = 'Falta la nota de ${s.fullName} (0 a $max).');
          return;
        }
        if (original?.status == status && original?.score == v) continue;
        scores.add(ContinuousScore(enrollmentId: s.enrollmentId, status: status, score: v));
      } else if (status != _initial[s.enrollmentId]) {
        scores.add(ContinuousScore(enrollmentId: s.enrollmentId, status: status));
      }
    }
    if (scores.isEmpty) {
      Navigator.of(context).pop(false);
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
        _error = apiErrorMessage(e, 'No se pudo guardar el registro');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final item = widget.item;
    final pending = widget.board.students.where((s) => _status[s.enrollmentId] == ContinuousScoreStatus.pending).length;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(item.title.toUpperCase(), style: textTheme.labelSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            Text('${item.dimension.label} · sobre ${item.maxScore}', style: textTheme.bodyLarge?.copyWith(fontSize: 11.5)),
          ],
        ),
        actions: [
          if (widget.editable && pending > 0)
            TextButton(
              key: const Key('continuous-mark-pending'),
              onPressed: () => setState(() {
                for (final s in widget.board.students) {
                  if (_status[s.enrollmentId] == ContinuousScoreStatus.pending) {
                    _status[s.enrollmentId] = ContinuousScoreStatus.delivered;
                  }
                }
              }),
              child: Text('TODOS ${ContinuousScoreStatus.delivered.label(item.kind).toUpperCase()}'),
            ),
        ],
      ),
      body: ListView(
        key: const Key('continuous-scores'),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Text(
            '${ContinuousScoreStatus.notDelivered.label(item.kind)} cuenta 0 · Exento no entra al promedio · Pendiente aún no cuenta.',
            style: textTheme.bodyLarge?.copyWith(fontSize: 12),
          ),
          const SizedBox(height: 12),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(_error!, style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
            ),
          for (final s in widget.board.students)
            Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                border: Border.all(color: AppTheme.lineGray),
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      PersonAvatar(kind: PersonKind.ofStudent(s.gender), size: 32),
                      const SizedBox(width: 10),
                      Expanded(child: Text(s.fullName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5))),
                      if (_status[s.enrollmentId] == ContinuousScoreStatus.delivered)
                        SizedBox(
                          width: 72,
                          child: TextField(
                            key: Key('score-${s.enrollmentId}'),
                            controller: _ctrl[s.enrollmentId],
                            enabled: widget.editable,
                            textAlign: TextAlign.center,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true),
                            inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
                            decoration: InputDecoration(isDense: true, hintText: '/${item.maxScore}'),
                          ),
                        )
                      else if (_status[s.enrollmentId] == ContinuousScoreStatus.notDelivered)
                        Text('0', style: TextStyle(fontWeight: FontWeight.w900, color: AppTheme.danger)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final st in ContinuousScoreStatus.values)
                        ChoiceChip(
                          key: Key('status-${s.enrollmentId}-${st.apiValue}'),
                          label: Text(st.label(item.kind)),
                          selected: _status[s.enrollmentId] == st,
                          showCheckmark: false,
                          visualDensity: VisualDensity.compact,
                          selectedColor: _statusColor(st),
                          labelStyle: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: _status[s.enrollmentId] == st ? AppTheme.onBlue : AppTheme.slateGray,
                          ),
                          onSelected: widget.editable ? (_) => _setStatus(s.enrollmentId, st) : null,
                        ),
                    ],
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
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (item.kind == ContinuousItemKind.activity && _newNotDelivered > 0)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Text(
                          'Se avisará a los tutores de $_newNotDelivered estudiante(s) que no entregaron.',
                          style: TextStyle(color: AppTheme.warning, fontSize: 12, fontWeight: FontWeight.w600),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        key: const Key('continuous-scores-save'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.swissBlue,
                          foregroundColor: AppTheme.onBlue,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        onPressed: _saving ? null : _save,
                        child: Text(_saving ? 'GUARDANDO…' : 'GUARDAR REGISTRO'),
                      ),
                    ),
                  ],
                ),
              ),
            )
          : null,
    );
  }
}

Color _statusColor(ContinuousScoreStatus s) => switch (s) {
      ContinuousScoreStatus.delivered => AppTheme.success,
      ContinuousScoreStatus.notDelivered => AppTheme.danger,
      ContinuousScoreStatus.exempt => AppTheme.slateGray,
      ContinuousScoreStatus.pending => AppTheme.warning,
    };

String _dm(DateTime d) => '${d.toUtc().day}/${d.toUtc().month}';
