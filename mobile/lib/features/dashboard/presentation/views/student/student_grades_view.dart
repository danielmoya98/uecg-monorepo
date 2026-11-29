import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/score_ring.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/features/dashboard/data/models/grade_model.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/annual_report_sheet.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/student_activities_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';

/// Boletín del estudiante (Ley 070). Datos de `GET /grades/my-grades`.
class StudentGradesView extends ConsumerStatefulWidget {
  const StudentGradesView({super.key});

  @override
  ConsumerState<StudentGradesView> createState() => _StudentGradesViewState();
}

class _StudentGradesViewState extends ConsumerState<StudentGradesView> {
  int _selectedTrimesterIndex = 0;
  bool _selectionInitialized = false;

  @override
  Widget build(BuildContext context) {
    final gradesState = ref.watch(studentGradesProvider);

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () => ref.read(studentGradesProvider.notifier).refresh(),
      child: gradesState.when(
        loading: () => ListView(
          padding: const EdgeInsets.all(24),
          children: const [
            SkeletonCard(lines: 1),
            SkeletonCard(lines: 3, height: 190),
            SkeletonCard(lines: 2),
            SkeletonCard(lines: 2),
          ],
        ),
        error: (error, _) => ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(24),
          children: [
            AppErrorState(
              message: apiErrorMessage(error, 'No se pudieron cargar las calificaciones.'),
              onRetry: () => ref.read(studentGradesProvider.notifier).refresh(),
            ),
          ],
        ),
        data: (report) => _buildReport(context, report),
      ),
    );
  }

  Widget _buildReport(BuildContext context, GradesReportModel report) {
    final textTheme = Theme.of(context).textTheme;

    if (report.trimesters.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: const [
          AppEmptyState(
            icon: Icons.event_busy_outlined,
            title: 'SIN TRIMESTRES CONFIGURADOS',
            message: 'La gestión escolar aún no tiene trimestres habilitados.',
          ),
        ],
      );
    }

    // Primera vez: se abre el trimestre más reciente con notas publicadas.
    if (!_selectionInitialized) {
      final current = GradeInsights.currentSnapshot(report);
      if (current != null) {
        final idx = report.trimesters.indexWhere((t) => t.id == current.trimester.id);
        if (idx >= 0) _selectedTrimesterIndex = idx;
      }
      _selectionInitialized = true;
    }

    final isAnnualTab = _selectedTrimesterIndex >= report.trimesters.length;
    final safeIndex =
        _selectedTrimesterIndex < report.trimesters.length ? _selectedTrimesterIndex : 0;
    final currentTrimester = report.trimesters[safeIndex];

    // Notas del periodo seleccionado
    final List<int> validScores = [];
    for (final sub in report.subjects) {
      final int? score = isAnnualTab
          ? (sub.annualSummary?.finalAnnualScore ?? sub.annualSummary?.annualAverage)
          : sub.trimesterGrades[currentTrimester.id]?.finalScore;
      if (score != null) validScores.add(score);
    }
    final double? average = validScores.isEmpty
        ? null
        : validScores.reduce((a, b) => a + b) / validScores.length;
    final isPassing = (average ?? 0) >= GradeInsights.passingScore;
    final ringColor = average == null
        ? AppTheme.slateGray
        : (isPassing ? AppTheme.swissBlue : AppTheme.danger);

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
      children: [
        const Padding(
          padding: EdgeInsets.only(bottom: 16),
          child: AnnualReportEntry(),
        ),
        const StudentActivitiesEntry(),
        Reveal(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('BOLETÍN DE CALIFICACIONES', style: textTheme.labelSmall),
              const SizedBox(height: 6),
              Text(
                report.classroomLabel,
                style: textTheme.headlineMedium?.copyWith(fontSize: 22),
              ),
              if (report.academicYearName.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text('Gestión ${report.academicYearName}',
                      style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
                ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Reveal(
          index: 1,
          child: _PeriodSelector(
            trimesters: report.trimesters,
            selectedIndex: _selectedTrimesterIndex.clamp(0, report.trimesters.length).toInt(),
            onSelected: (index) {
              HapticFeedback.selectionClick();
              setState(() => _selectedTrimesterIndex = index);
            },
          ),
        ),
        const SizedBox(height: 20),
        if (isAnnualTab && report.promotionStatus != null) ...[
          Reveal(index: 2, child: _PromotionBanner(report: report)),
          const SizedBox(height: 16),
        ],
        Reveal(
          index: 2,
          child: _AverageHero(
            average: average,
            color: ringColor,
            title: isAnnualTab
                ? 'PROMEDIO ANUAL (T1 + T2 + T3) / 3'
                : 'PROMEDIO · ${currentTrimester.displayName.toUpperCase()}',
            graded: validScores.length,
            total: report.subjects.length,
          ),
        ),
        if (isAnnualTab) ...[
          const SizedBox(height: 16),
          Reveal(index: 3, child: _TrimesterEvolution(report: report)),
        ],
        const SizedBox(height: 24),
        Text(
          isAnnualTab ? 'SÁBANA ANUAL POR MATERIA' : 'DETALLE POR MATERIA',
          style: textTheme.labelSmall,
        ),
        const SizedBox(height: 12),
        if (report.subjects.isEmpty)
          const AppEmptyState(
            icon: Icons.menu_book_outlined,
            title: 'SIN MATERIAS',
            message: 'No hay materias registradas en este curso.',
          ),
        for (var i = 0; i < report.subjects.length; i++)
          Reveal(
            index: (i + 3).clamp(0, 9).toInt(),
            child: isAnnualTab
                ? _AnnualSubjectTile(subject: report.subjects[i])
                : _TrimesterSubjectTile(
                    subject: report.subjects[i],
                    score: report.subjects[i].trimesterGrades[currentTrimester.id],
                  ),
          ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Selector de periodo con indicador deslizante
// ─────────────────────────────────────────────────────────────────────────────
class _PeriodSelector extends StatelessWidget {
  const _PeriodSelector({
    required this.trimesters,
    required this.selectedIndex,
    required this.onSelected,
  });

  final List<TrimesterInfo> trimesters;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final count = trimesters.length + 1; // + Anual
    final duration = AppMotion.scaled(context, AppMotion.base);
    final alignX = count == 1 ? 0.0 : -1.0 + 2.0 * selectedIndex / (count - 1);

    return Container(
      height: 62,
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Stack(
        children: [
          AnimatedAlign(
            duration: duration,
            curve: AppMotion.emphasized,
            alignment: Alignment(alignX, 0),
            child: FractionallySizedBox(
              widthFactor: 1 / count,
              heightFactor: 1,
              child: Container(
                decoration: BoxDecoration(
                  color: AppTheme.swissBlue,
                  borderRadius: BorderRadius.circular(AppTheme.radiusMd - 4),
                  boxShadow: [
                    BoxShadow(
                      color: AppTheme.swissBlue.withValues(alpha: 0.25),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Row(
            children: [
              for (var i = 0; i < count; i++)
                Expanded(
                  child: Semantics(
                    button: true,
                    selected: i == selectedIndex,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(AppTheme.radiusMd - 4),
                      onTap: () => onSelected(i),
                      child: _tab(textTheme, i, i == selectedIndex),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _tab(TextTheme textTheme, int i, bool selected) {
    final isAnnual = i == trimesters.length;
    final title = isAnnual ? 'ANUAL' : trimesters[i].displayName.split(' ').first.toUpperCase();
    final subtitle = isAnnual ? 'LEY 070' : trimesters[i].statusLabel;
    final isOpen = !isAnnual && trimesters[i].isOpen;

    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(
          isAnnual ? title : '$title TRIM.',
          style: textTheme.labelSmall?.copyWith(
            fontSize: 10,
            letterSpacing: 1,
            fontWeight: FontWeight.w800,
            color: selected ? AppTheme.pureWhite : AppTheme.inkBlack,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          subtitle,
          style: TextStyle(
            fontSize: 8,
            fontWeight: FontWeight.w900,
            letterSpacing: 0.6,
            color: selected
                ? AppTheme.pureWhite.withValues(alpha: 0.75)
                : (isOpen ? AppTheme.success : AppTheme.slateGray),
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Promedio
// ─────────────────────────────────────────────────────────────────────────────
class _AverageHero extends StatelessWidget {
  const _AverageHero({
    required this.average,
    required this.color,
    required this.title,
    required this.graded,
    required this.total,
  });

  final double? average;
  final Color color;
  final String title;
  final int graded;
  final int total;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: color.withValues(alpha: 0.35), width: 1.5),
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.08),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Row(
        children: [
          ScoreRing(
            value: average ?? 0,
            size: 112,
            strokeWidth: 9,
            color: color,
            child: average == null
                ? Text('--', style: textTheme.displayLarge?.copyWith(fontSize: 28, color: color))
                : AnimatedCounter(
                    value: average!,
                    decimals: 1,
                    style: textTheme.displayLarge?.copyWith(fontSize: 28, color: color, letterSpacing: -1),
                  ),
          ),
          const SizedBox(width: 20),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: textTheme.labelSmall?.copyWith(fontSize: 10, height: 1.4)),
                const SizedBox(height: 8),
                Text('$graded de $total materias calificadas',
                    style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
                const SizedBox(height: 4),
                Text(
                  'Escala Ley 070 · 0 a 100 pts\nMínimo aprobatorio ${GradeInsights.passingScore} pts',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, height: 1.35),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Dictamen anual
// ─────────────────────────────────────────────────────────────────────────────
class _PromotionBanner extends StatelessWidget {
  const _PromotionBanner({required this.report});

  final GradesReportModel report;

  @override
  Widget build(BuildContext context) {
    final status = report.promotionStatus;
    final good = status == 'PROMOVIDO' || status == 'EGRESADO';
    final bad = status == 'RETENIDO';
    final color = good ? AppTheme.success : (bad ? AppTheme.danger : AppTheme.warning);
    final soft = good ? AppTheme.successSoft : (bad ? AppTheme.dangerSoft : AppTheme.warningSoft);
    final icon = good ? Icons.verified_rounded : (bad ? Icons.error_outline : Icons.pending_actions);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      child: Row(
        children: [
          Icon(icon, color: color, size: 30),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('DICTAMEN DE PROMOCIÓN ANUAL',
                    style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: color)),
                const SizedBox(height: 3),
                Text(report.promotionBadgeText,
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: color)),
                if (report.promotionNotes != null && report.promotionNotes!.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(report.promotionNotes!,
                      style: const TextStyle(fontSize: 11, color: AppTheme.slateGray, fontStyle: FontStyle.italic)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Tarjetas de materia
// ─────────────────────────────────────────────────────────────────────────────
class _ScoreBadge extends StatelessWidget {
  const _ScoreBadge({required this.score, this.caption});

  final int? score;
  final String? caption;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final passing = (score ?? 0) >= GradeInsights.passingScore;
    final color = score == null ? AppTheme.slateGray : (passing ? AppTheme.success : AppTheme.danger);
    final soft = score == null ? AppTheme.surfaceTint : (passing ? AppTheme.successSoft : AppTheme.dangerSoft);

    return Container(
      width: 62,
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            score?.toString() ?? '--',
            style: textTheme.titleMedium?.copyWith(fontSize: 20, color: color, fontWeight: FontWeight.w900),
          ),
          if (caption != null || score != null)
            Text(caption ?? QualitativeLevel.of(score)!.code, style: TextStyle(fontSize: 7, fontWeight: FontWeight.w900, color: color)),
        ],
      ),
    );
  }
}

BoxDecoration _tileDecoration({Color? border}) => BoxDecoration(
      color: AppTheme.pureWhite,
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      border: Border.all(color: border ?? AppTheme.lineGray),
    );

class _TrimesterSubjectTile extends StatelessWidget {
  const _TrimesterSubjectTile({required this.subject, required this.score});

  final SubjectGradesModel subject;
  final TrimesterScore? score;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final finalScore = score?.finalScore;
    final failing = finalScore != null && finalScore < GradeInsights.passingScore;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _tileDecoration(border: failing ? AppTheme.danger.withValues(alpha: 0.4) : null),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(subject.subjectName, style: textTheme.titleMedium),
                    const SizedBox(height: 2),
                    Text('Prof. ${subject.teacherName}', style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              _ScoreBadge(score: finalScore),
            ],
          ),
          if (finalScore == null)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text('Sin calificar',
                    style: textTheme.bodyLarge?.copyWith(fontSize: 12, fontStyle: FontStyle.italic)),
              ),
            )
          else ...[
            const SizedBox(height: 14),
            Row(
              children: [
                _ComponentBar(label: 'SER', value: score?.scoreSer, max: 10),
                const SizedBox(width: 10),
                _ComponentBar(label: 'SABER', value: score?.scoreSaber, max: 45),
                const SizedBox(width: 10),
                _ComponentBar(label: 'HACER', value: score?.scoreHacer, max: 40),
                const SizedBox(width: 10),
                _ComponentBar(label: 'AUTO', value: score?.scoreAuto, max: 5),
              ],
            ),
            if (score?.recoveryScore != null)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text('Reforzamiento: ${score!.recoveryScore} pts',
                    style: const TextStyle(fontSize: 11, color: AppTheme.warning, fontWeight: FontWeight.w800)),
              ),
          ],
        ],
      ),
    );
  }
}

class _ComponentBar extends StatelessWidget {
  const _ComponentBar({required this.label, required this.value, required this.max});

  final String label;
  final int? value;
  final int max;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 8, letterSpacing: 0.8, color: AppTheme.slateGray)),
              Text('${value ?? '-'}', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.inkBlack)),
            ],
          ),
          const SizedBox(height: 5),
          AnimatedBar(value: value == null ? 0 : value! / max, height: 5),
        ],
      ),
    );
  }
}

class _AnnualSubjectTile extends StatelessWidget {
  const _AnnualSubjectTile({required this.subject});

  final SubjectGradesModel subject;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final summary = subject.annualSummary;
    final finalScore = summary?.finalAnnualScore ?? summary?.annualAverage;
    final passing = finalScore != null && finalScore >= GradeInsights.passingScore;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _tileDecoration(
        border: finalScore != null && !passing ? AppTheme.danger.withValues(alpha: 0.4) : null,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(subject.subjectName, style: textTheme.titleMedium),
                Text('Prof. ${subject.teacherName}', style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
                const SizedBox(height: 8),
                if (summary != null) ...[
                  Text(
                    'T1: ${summary.t1FinalScore ?? '-'}  ·  T2: ${summary.t2FinalScore ?? '-'}  ·  T3: ${summary.t3FinalScore ?? '-'}  ·  Prom: ${summary.annualAverage ?? '-'}',
                    style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, color: AppTheme.inkBlack),
                  ),
                  if (summary.decemberExamScore != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text('Recuperatorio de diciembre: ${summary.decemberExamScore} pts',
                          style: const TextStyle(fontSize: 11, color: AppTheme.warning, fontWeight: FontWeight.w800)),
                    ),
                ] else
                  Text('Promedio anual pendiente de consolidación',
                      style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, fontStyle: FontStyle.italic)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          _ScoreBadge(
            score: finalScore,
            caption: finalScore == null
                ? null
                : '${QualitativeLevel.of(finalScore)!.code} · ${passing ? 'APROBADO' : 'REPROBADO'}',
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Evolución del promedio por trimestre (calculada con las notas del boletín)
// ─────────────────────────────────────────────────────────────────────────────
class _TrimesterEvolution extends StatelessWidget {
  const _TrimesterEvolution({required this.report});

  final GradesReportModel report;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final ordered = [...report.trimesters]..sort((a, b) => a.order.compareTo(b.order));
    final snapshots = [for (final t in ordered) GradeInsights.snapshotFor(report, t)];
    if (snapshots.every((s) => s.average == null)) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('EVOLUCIÓN POR TRIMESTRE', style: textTheme.labelSmall),
          const SizedBox(height: 14),
          for (var i = 0; i < snapshots.length; i++) ...[
            _EvolutionRow(
              label: '${snapshots[i].trimester.order}° TRIM.',
              average: snapshots[i].average,
              previous: i > 0 ? snapshots[i - 1].average : null,
            ),
            if (i < snapshots.length - 1) const SizedBox(height: 12),
          ],
        ],
      ),
    );
  }
}

class _EvolutionRow extends StatelessWidget {
  const _EvolutionRow({required this.label, required this.average, required this.previous});

  final String label;
  final double? average;
  final double? previous;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final avg = average;
    final delta = (avg != null && previous != null) ? avg - previous! : null;
    final passing = (avg ?? 0) >= GradeInsights.passingScore;

    return Row(
      children: [
        SizedBox(width: 64, child: Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 10))),
        Expanded(
          child: AnimatedBar(
            value: (avg ?? 0) / 100,
            color: avg == null ? AppTheme.lineGray : (passing ? AppTheme.swissBlue : AppTheme.danger),
            markerAt: GradeInsights.passingScore / 100,
          ),
        ),
        const SizedBox(width: 12),
        SizedBox(
          width: 74,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              Text(
                avg == null ? '—' : avg.toStringAsFixed(1),
                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
              if (delta != null && delta.abs() >= 0.1) ...[
                const SizedBox(width: 4),
                Icon(
                  delta > 0 ? Icons.arrow_upward_rounded : Icons.arrow_downward_rounded,
                  size: 14,
                  color: delta > 0 ? AppTheme.success : AppTheme.danger,
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
