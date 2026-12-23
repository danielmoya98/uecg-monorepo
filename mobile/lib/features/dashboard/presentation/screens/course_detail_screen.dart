import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/passing_gap.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/report_incident_sheet.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/grade_change_request_sheet.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/continuous_assessment_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/course_agenda_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/student_observations_screen.dart';

/// Planilla de notas trimestrales de una materia (SER, SABER, HACER, AUTO).
///
/// Conectada a `GET /grades/assignment/:id/trimester/:id` y `PATCH /grades/bulk`.
/// Funciona sin conexión: la planilla se lee del dispositivo y los cambios se
/// guardan en una cola que se sincroniza al volver la red.
class CourseDetailScreen extends ConsumerStatefulWidget {
  const CourseDetailScreen({super.key, this.course});

  final TeacherCourseModel? course;

  @override
  ConsumerState<CourseDetailScreen> createState() => _CourseDetailScreenState();
}

class _CourseDetailScreenState extends ConsumerState<CourseDetailScreen> {
  String? _trimesterId;
  String _query = '';
  bool _publish = false;
  bool _saving = false;

  /// enrollmentId -> campo -> nota editada (solo valores distintos al original).
  final Map<String, Map<GradeField, int?>> _edits = {};

  /// Campos con texto inválido ("enrollmentId|campo").
  final Set<String> _invalid = {};

  int get _editedStudents => _edits.values.where((e) => e.isNotEmpty).length;

  void _onScore(GradeSheetRow original, GradeField field, int? value, bool valid) {
    final key = '${original.enrollmentId}|${field.name}';
    setState(() {
      if (!valid) {
        _invalid.add(key);
        return;
      }
      _invalid.remove(key);
      final edits = _edits.putIfAbsent(original.enrollmentId, () => {});
      if (value == original.scoreOf(field)) {
        edits.remove(field);
        if (edits.isEmpty) _edits.remove(original.enrollmentId);
      } else {
        edits[field] = value;
      }
    });
  }

  Future<void> _selectTrimester(String id) async {
    if (id == _trimesterId) return;
    if (_edits.isNotEmpty || _invalid.isNotEmpty) {
      final discard = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
          title: const Text('¿Descartar cambios?'),
          content: const Text('Tienes notas sin guardar en este trimestre. Si cambias de trimestre se perderán.'),
          actions: [
            TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('SEGUIR EDITANDO')),
            TextButton(
              style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('DESCARTAR'),
            ),
          ],
        ),
      );
      if (discard != true) return;
    }
    HapticFeedback.selectionClick();
    setState(() {
      _trimesterId = id;
      _edits.clear();
      _invalid.clear();
    });
  }

  Future<void> _save(String assignmentId, String trimesterId) async {
    if (_invalid.isNotEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Corrige las notas marcadas en rojo antes de guardar.')),
      );
      return;
    }
    final payload = <String, Map<String, int?>>{
      for (final entry in _edits.entries)
        if (entry.value.isNotEmpty) entry.key: {for (final e in entry.value.entries) e.key.apiKey: e.value},
    };
    if (payload.isEmpty) return;

    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final sent = await ref.read(teacherGradesRepositoryProvider).saveGrades(
            assignmentId: assignmentId,
            trimesterId: trimesterId,
            grades: payload,
            publish: _publish,
          );
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      setState(() {
        _edits.clear();
        _invalid.clear();
      });
      ref.invalidate(gradeSheetProvider((assignmentId: assignmentId, trimesterId: trimesterId)));
      await ref.read(pendingGradesProvider.notifier).refresh();
      messenger.showSnackBar(SnackBar(
        content: Text(sent
            ? 'Notas guardadas correctamente.'
            : 'Sin conexión: las notas quedaron guardadas en tu dispositivo y se enviarán al volver la red.'),
      ));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, 'No se pudieron guardar las notas.'))));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final course = widget.course;
    final textTheme = Theme.of(context).textTheme;

    final appBar = AppBar(
      backgroundColor: AppTheme.pureWhite,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      iconTheme: IconThemeData(color: AppTheme.inkBlack),
      title: Text(course?.displayName ?? 'CURSO', style: textTheme.labelSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
      bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
    );

    if (course == null || course.subjectName == null) {
      return Scaffold(
        appBar: appBar,
        body: const Padding(
          padding: EdgeInsets.all(24),
          child: AppEmptyState(
            icon: Icons.menu_book_outlined,
            title: 'SIN MATERIA ASIGNADA',
            message: 'Este curso no tiene una materia asignada a tu usuario, por lo que no hay planilla de notas.',
          ),
        ),
      );
    }

    final yearState = ref.watch(teacherYearProvider);

    return Scaffold(
      appBar: appBar,
      body: yearState.when(
        loading: () => const Padding(
          padding: EdgeInsets.all(24),
          child: Column(children: [SkeletonBox(height: 44), SizedBox(height: 16), SkeletonBox(height: 100, radius: 16), SizedBox(height: 16), SkeletonCard(lines: 3)]),
        ),
        error: (error, _) => Padding(
          padding: const EdgeInsets.all(24),
          child: AppErrorState(
            message: apiErrorMessage(error, 'No se pudo cargar la gestión vigente.'),
            onRetry: () => ref.invalidate(teacherYearProvider),
          ),
        ),
        data: (year) {
          if (year == null || year.trimesters.isEmpty) {
            return const Padding(
              padding: EdgeInsets.all(24),
              child: AppEmptyState(
                pose: KunturPose.think,
                title: 'SIN TRIMESTRES',
                message: 'No hay una gestión activa con trimestres configurados.',
              ),
            );
          }
          final trimester = year.trimesters.firstWhere(
            (t) => t.id == _trimesterId,
            orElse: () => year.defaultTrimester ?? year.trimesters.first,
          );
          return _buildSheet(context, course, year, trimester);
        },
      ),
      bottomNavigationBar: null,
    );
  }

  Widget _buildSheet(BuildContext context, TeacherCourseModel course, TeacherAcademicYear year, TeacherTrimester trimester) {
    final textTheme = Theme.of(context).textTheme;
    final args = (assignmentId: course.id, trimesterId: trimester.id);
    final sheetState = ref.watch(gradeSheetProvider(args));
    // En el cuaderno pedagógico la planilla se calcula desde las actividades.
    final notebook = year.isNotebookMode;
    // Con una suplencia vigente, el titular solo ve las notas: las carga el suplente.
    final coveredBy = course.gradesReadOnly ? course.substitution : null;
    final editable = trimester.isOpen && !notebook && coveredBy == null;

    return Column(
      children: [
        Expanded(
          child: sheetState.when(
            loading: () => ListView(
              padding: const EdgeInsets.all(24),
              children: [
                _trimesterChips(year, trimester),
                const SizedBox(height: 16),
                const SkeletonBox(height: 100, radius: 16),
                const SizedBox(height: 16),
                const SkeletonCard(lines: 3),
              ],
            ),
            error: (error, _) => ListView(
              padding: const EdgeInsets.all(24),
              children: [
                _trimesterChips(year, trimester),
                const SizedBox(height: 16),
                AppErrorState(
                  message: apiErrorMessage(error, 'No se pudo cargar la planilla.'),
                  onRetry: () => ref.invalidate(gradeSheetProvider(args)),
                ),
              ],
            ),
            data: (sheet) {
              final effective = [
                for (final row in sheet.rows) row.withScores(_edits[row.enrollmentId] ?? const {}),
              ];
              final q = _query.trim().toLowerCase();
              final visible = q.isEmpty
                  ? effective
                  : effective.where((r) => r.fullName.toLowerCase().contains(q)).toList();
              final originals = {for (final r in sheet.rows) r.enrollmentId: r};

              return RefreshIndicator(
                color: AppTheme.swissBlue,
                onRefresh: () async {
                  ref.invalidate(gradeSheetProvider(args));
                  await ref.read(gradeSheetProvider(args).future);
                },
                // Cabecera fija + filas diferidas: con 40 estudiantes, cada nota
                // escrita (setState) reconstruye solo las tarjetas visibles.
                child: CustomScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                  slivers: [
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(24, 16, 24, 0),
                      sliver: SliverList.list(
                  children: [
                    Reveal(child: _trimesterChips(year, trimester)),
                    const SizedBox(height: 12),
                    if (coveredBy != null)
                      _banner(
                        Icons.swap_horiz_rounded,
                        '${coveredBy.note}: mientras dure la suplencia, las notas las registra el suplente. Solo lectura.',
                        AppAccent.amber.color,
                        AppAccent.amber.soft,
                      ),
                    if (!trimester.isOpen) _banner(Icons.lock_outline_rounded, 'Trimestre cerrado · solo lectura.', AppTheme.danger, AppTheme.dangerSoft),
                    if (notebook)
                      _banner(
                        Icons.calculate_outlined,
                        'Calculada desde el cuaderno pedagógico: registra las entregas en Actividades.',
                        AppTheme.swissBlue,
                        AppTheme.surfaceTint,
                      ),
                    if (sheet.fromCache)
                      _banner(Icons.cloud_off_rounded, 'Sin conexión · mostrando la última planilla guardada.', AppTheme.warning, AppTheme.warningSoft),
                    if (sheet.pendingEnrollmentIds.isNotEmpty)
                      _banner(
                        Icons.sync_problem_rounded,
                        '${sheet.pendingEnrollmentIds.length} estudiante(s) con cambios pendientes de sincronizar.',
                        AppTheme.warning,
                        AppTheme.warningSoft,
                      ),
                    Reveal(index: 1, child: _SummaryTile(rows: effective)),
                    const SizedBox(height: 12),
                    _CourseEntry(
                      key: const Key('agenda-entry'),
                      icon: Icons.event_note_outlined,
                      title: 'EXÁMENES Y TAREAS',
                      subtitle: 'Anota las fechas: el curso las ve en su agenda y recibe un recordatorio.',
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => CourseAgendaScreen(assignmentId: course.id, courseLabel: '${course.displayName} · ${course.subjectName}'),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    if (notebook) ...[
                      _CourseEntry(
                        key: const Key('continuous-entry'),
                        icon: Icons.assignment_outlined,
                        title: 'ACTIVIDADES',
                        subtitle: 'Crea tareas y valoraciones y registra quién entregó; la planilla se calcula sola.',
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => ContinuousAssessmentScreen(course: course, trimester: trimester),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    if (effective.isEmpty)
                      const AppEmptyState(
                        icon: Icons.groups_outlined,
                        title: 'SIN ESTUDIANTES',
                        message: 'Este curso aún no tiene estudiantes inscritos.',
                      )
                    else ...[
                      TextField(
                        onChanged: (v) => setState(() => _query = v),
                        textInputAction: TextInputAction.search,
                        decoration: InputDecoration(
                          hintText: 'Buscar estudiante',
                          prefixIcon: const Icon(Icons.search_rounded, size: 20),
                          isDense: true,
                          filled: true,
                          fillColor: AppTheme.surfaceTint,
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                            borderSide: BorderSide.none,
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'SER 0-10 · SABER 0-45 · HACER 0-40 · AUTO 0-5',
                        style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray),
                      ),
                      const SizedBox(height: 12),
                      if (visible.isEmpty)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 24),
                          child: Center(child: Text('Sin resultados para "$_query".', style: textTheme.bodyLarge)),
                        ),
                    ],
                  ],
                      ),
                    ),
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
                      sliver: SliverList.builder(
                        itemCount: effective.isEmpty ? 0 : visible.length,
                        itemBuilder: (context, i) {
                          final row = visible[i];
                          final prefix = '${row.enrollmentId}|';
                          final edited = _edits[row.enrollmentId]?.isNotEmpty ?? false;
                          // Una fila con cambios o con un valor inválido no se
                          // descarta al salir de pantalla (conserva lo escrito).
                          return _KeepAliveWhen(
                            key: ValueKey('${trimester.id}-${row.enrollmentId}'),
                            keep: edited || _invalid.any((k) => k.startsWith(prefix)),
                            child: _StudentGradeCard(
                          row: row,
                          original: originals[row.enrollmentId]!,
                          enabled: editable && !row.isLocked,
                          edited: edited,
                          pending: sheet.pendingEnrollmentIds.contains(row.enrollmentId),
                          invalidKeys: _invalid,
                          onChanged: _onScore,
                          onRequestChange: !trimester.isOpen && !notebook && coveredBy == null && originals[row.enrollmentId]!.gradeId != null
                              ? () async {
                                  final sent = await showGradeChangeRequestSheet(context, row: originals[row.enrollmentId]!);
                                  if (sent == true && context.mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                                      content: Text('Solicitud enviada a Dirección. Te avisaremos la respuesta.'),
                                      backgroundColor: AppTheme.success,
                                    ));
                                  }
                                }
                              : null,
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
        if (editable && (_editedStudents > 0 || _invalid.isNotEmpty))
          _SaveBar(
            count: _editedStudents,
            publish: _publish,
            saving: _saving,
            hasInvalid: _invalid.isNotEmpty,
            onPublishChanged: (v) => setState(() => _publish = v),
            onSave: () => _save(course.id, trimester.id),
          ),
      ],
    );
  }

  Widget _banner(IconData icon, String text, Color color, Color soft) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
        child: Row(
          children: [
            Icon(icon, size: 18, color: color),
            const SizedBox(width: 10),
            Expanded(child: Text(text, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: color, fontWeight: FontWeight.w600))),
          ],
        ),
      ),
    );
  }

  Widget _trimesterChips(TeacherAcademicYear year, TeacherTrimester selected) {
    final textTheme = Theme.of(context).textTheme;
    return SizedBox(
      height: 44,
      child: ListView(
        scrollDirection: Axis.horizontal,
        children: [
          for (final t in year.trimesters)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                label: Text(t.isOpen ? '${t.label} · ABIERTO' : t.label),
                selected: t.id == selected.id,
                showCheckmark: false,
                selectedColor: AppTheme.swissBlue,
                backgroundColor: AppTheme.surfaceTint,
                side: BorderSide.none,
                labelStyle: textTheme.labelSmall?.copyWith(
                  fontSize: 10.5,
                  color: t.id == selected.id ? AppTheme.onBlue : AppTheme.slateGray,
                ),
                onSelected: (_) => _selectTrimester(t.id),
              ),
            ),
        ],
      ),
    );
  }
}

/// Acceso a otra pantalla del curso.
class _CourseEntry extends StatelessWidget {
  const _CourseEntry({super.key, required this.icon, required this.title, required this.subtitle, required this.onTap});

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Material(
      color: AppTheme.surfaceTint,
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Icon(icon, color: AppTheme.swissBlue),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
                    const SizedBox(height: 2),
                    Text(subtitle,
                        style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
            ],
          ),
        ),
      ),
    );
  }
}

/// Resumen del curso: calificados, promedio y estudiantes en riesgo.
class _SummaryTile extends StatelessWidget {
  const _SummaryTile({required this.rows});

  final List<GradeSheetRow> rows;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final complete = rows.where((r) => r.hasAllScores).toList();
    final totals = complete.map((r) => r.total!).toList();
    final average = totals.isEmpty ? null : totals.reduce((a, b) => a + b) / totals.length;
    final atRisk = totals.where((t) => t < GradeInsights.passingScore).length;

    Widget cell(String label, Widget value) => Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
              const SizedBox(height: 8),
              value,
            ],
          ),
        );

    final big = textTheme.displayLarge!.copyWith(fontSize: 26, letterSpacing: -0.5);

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: AppTheme.surfaceTint, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      child: Row(
        children: [
          cell('CALIFICADOS', Text('${complete.length}/${rows.length}', style: big.copyWith(color: AppTheme.swissBlue))),
          cell(
            'PROMEDIO',
            average == null
                ? Text('—', style: big.copyWith(color: AppTheme.slateGray))
                : AnimatedCounter(
                    value: average,
                    decimals: 0,
                    style: big.copyWith(color: average >= GradeInsights.passingScore ? AppTheme.swissBlue : AppTheme.danger),
                  ),
          ),
          cell('EN RIESGO', Text('$atRisk', style: big.copyWith(color: atRisk > 0 ? AppTheme.danger : AppTheme.success))),
        ],
      ),
    );
  }
}

class _StudentGradeCard extends StatelessWidget {
  const _StudentGradeCard({
    required this.row,
    required this.original,
    required this.enabled,
    required this.edited,
    required this.pending,
    required this.invalidKeys,
    required this.onChanged,
    this.onRequestChange,
  });

  final GradeSheetRow row;
  final GradeSheetRow original;
  final bool enabled;
  final bool edited;
  final bool pending;
  final Set<String> invalidKeys;
  final void Function(GradeSheetRow original, GradeField field, int? value, bool valid) onChanged;

  /// Solo con trimestre cerrado y nota guardada: abre la solicitud a Dirección.
  final VoidCallback? onRequestChange;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final total = row.total;
    final complete = row.hasAllScores;
    final passing = (total ?? 0) >= GradeInsights.passingScore;
    final totalColor = !complete ? AppTheme.slateGray : (passing ? AppTheme.swissBlue : AppTheme.danger);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: edited ? AppTheme.swissBlue : AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              PersonAvatar(kind: PersonKind.ofStudent(row.gender), size: 36),
              const SizedBox(width: 10),
              Expanded(
                child: Text(row.fullName, maxLines: 2, overflow: TextOverflow.ellipsis, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              ),
              if (row.isLocked) Padding(padding: EdgeInsets.only(right: 8), child: Icon(Icons.lock_outline_rounded, size: 16, color: AppTheme.slateGray)),
              // Un solo botón: en celulares angostos el nombre necesita el espacio.
              PopupMenuButton<VoidCallback>(
                tooltip: 'Más acciones',
                icon: Icon(Icons.more_vert_rounded, size: 20, color: AppTheme.slateGray),
                onSelected: (action) => action(),
                itemBuilder: (_) => [
                  PopupMenuItem(
                    value: () => openStudentObservations(context, enrollmentId: row.enrollmentId, fullName: row.fullName),
                    child: const Text('Observaciones'),
                  ),
                  if (row.studentId.isNotEmpty)
                    PopupMenuItem(
                      value: () => showReportIncidentSheet(context, studentId: row.studentId, studentName: row.fullName),
                      child: const Text('Reportar incidente'),
                    ),
                ],
              ),
              if (onRequestChange != null)
                IconButton(
                  key: Key('request-change-${row.enrollmentId}'),
                  tooltip: 'Solicitar cambio de nota',
                  visualDensity: VisualDensity.compact,
                  icon: Icon(Icons.edit_note_rounded, size: 20, color: AppTheme.swissBlue),
                  onPressed: onRequestChange,
                ),
              if (pending)
                Padding(
                  padding: EdgeInsets.only(right: 8),
                  child: StatusPill(text: 'PENDIENTE', color: AppTheme.warning, soft: AppTheme.warningSoft),
                ),
              Text(
                total?.toString() ?? '—',
                style: textTheme.displayLarge?.copyWith(fontSize: 22, color: totalColor),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              for (final f in GradeField.values) ...[
                Expanded(
                  child: _ScoreField(
                    key: ValueKey('${row.enrollmentId}-${f.name}'),
                    field: f,
                    value: row.scoreOf(f),
                    enabled: enabled,
                    invalid: invalidKeys.contains('${row.enrollmentId}|${f.name}'),
                    onChanged: (value, valid) => onChanged(original, f, value, valid),
                  ),
                ),
                if (f != GradeField.values.last) const SizedBox(width: 8),
              ],
            ],
          ),
          PassingGapLine(gap: passingGap(row.finalScore, row.otherTrimesters)),
        ],
      ),
    );
  }
}

/// «Faltan 12 · Año: faltan 20» bajo las notas; nada si el estudiante va bien.
class PassingGapLine extends StatelessWidget {
  const PassingGapLine({super.key, required this.gap});

  final PassingGap gap;

  @override
  Widget build(BuildContext context) {
    final notes = [gap.trimester, gap.year].nonNulls;
    if (notes.every((n) => n.ok)) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Wrap(
        spacing: 14,
        runSpacing: 2,
        children: [
          for (final n in notes)
            Text(
              n.text,
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    fontSize: 12.5,
                    fontWeight: n.ok ? FontWeight.w400 : FontWeight.w700,
                    color: n.ok ? AppTheme.slateGray : AppTheme.danger,
                  ),
            ),
        ],
      ),
    );
  }
}

class _ScoreField extends StatefulWidget {
  const _ScoreField({
    super.key,
    required this.field,
    required this.value,
    required this.enabled,
    required this.invalid,
    required this.onChanged,
  });

  final GradeField field;
  final int? value;
  final bool enabled;
  final bool invalid;
  final void Function(int? value, bool valid) onChanged;

  @override
  State<_ScoreField> createState() => _ScoreFieldState();
}

class _ScoreFieldState extends State<_ScoreField> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.value?.toString() ?? '');
  }

  @override
  void didUpdateWidget(covariant _ScoreField oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Si el valor cambió desde fuera (recarga o sincronización) y el usuario no
    // está dejando un texto inválido, se refleja en el campo.
    final typed = int.tryParse(_controller.text);
    if (!widget.invalid && widget.value != typed && widget.value != oldWidget.value) {
      _controller.text = widget.value?.toString() ?? '';
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _changed(String text) {
    final trimmed = text.trim();
    if (trimmed.isEmpty) {
      widget.onChanged(null, true);
      return;
    }
    final parsed = int.tryParse(trimmed);
    if (parsed == null || parsed < 0 || parsed > widget.field.max) {
      widget.onChanged(null, false);
      return;
    }
    widget.onChanged(parsed, true);
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final color = widget.invalid ? AppTheme.danger : AppTheme.inkBlack;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '${widget.field.label} /${widget.field.max}',
          style: textTheme.labelSmall?.copyWith(fontSize: 8.5, color: widget.invalid ? AppTheme.danger : AppTheme.slateGray),
        ),
        const SizedBox(height: 4),
        TextField(
          controller: _controller,
          enabled: widget.enabled,
          textAlign: TextAlign.center,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(2)],
          style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: color),
          onChanged: _changed,
          decoration: InputDecoration(
            isDense: true,
            filled: true,
            fillColor: widget.invalid ? AppTheme.dangerSoft : AppTheme.surfaceTint,
            contentPadding: const EdgeInsets.symmetric(vertical: 10),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm), borderSide: BorderSide.none),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm), borderSide: BorderSide.none),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              borderSide: BorderSide(color: widget.invalid ? AppTheme.danger : AppTheme.swissBlue, width: 1.5),
            ),
            disabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm), borderSide: BorderSide.none),
          ),
        ),
      ],
    );
  }
}

class _SaveBar extends StatelessWidget {
  const _SaveBar({
    required this.count,
    required this.publish,
    required this.saving,
    required this.hasInvalid,
    required this.onPublishChanged,
    required this.onSave,
  });

  final int count;
  final bool publish;
  final bool saving;
  final bool hasInvalid;
  final ValueChanged<bool> onPublishChanged;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        border: Border(top: BorderSide(color: AppTheme.lineGray)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 10, 24, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'PUBLICAR A PADRES AL GUARDAR',
                      style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray),
                    ),
                  ),
                  Switch(value: publish, activeTrackColor: AppTheme.swissBlue, onChanged: saving ? null : onPublishChanged),
                ],
              ),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: (saving || hasInvalid) ? null : onSave,
                  child: saving
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : Text(hasInvalid ? 'CORRIGE LAS NOTAS EN ROJO' : 'GUARDAR NOTAS ($count)'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Mantiene vivo un elemento de una lista diferida mientras [keep] sea `true`.
class _KeepAliveWhen extends StatefulWidget {
  const _KeepAliveWhen({super.key, required this.keep, required this.child});

  final bool keep;
  final Widget child;

  @override
  State<_KeepAliveWhen> createState() => _KeepAliveWhenState();
}

class _KeepAliveWhenState extends State<_KeepAliveWhen> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => widget.keep;

  @override
  void didUpdateWidget(covariant _KeepAliveWhen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.keep != widget.keep) updateKeepAlive();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return widget.child;
  }
}
