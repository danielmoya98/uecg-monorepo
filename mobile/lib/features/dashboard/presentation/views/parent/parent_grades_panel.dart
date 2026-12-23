import 'package:flutter/material.dart';
import '../../screens/student_activities_screen.dart';
import '../../screens/visual_report_screen.dart';
import '../../widgets/annual_report_sheet.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/score_ring.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/grade_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

/// Boletín del hijo (`GET /grades/student/:id`): notas por trimestre y anual.
class ParentGradesPanel extends ConsumerStatefulWidget {
  const ParentGradesPanel({super.key, required this.childId});

  final String childId;

  @override
  ConsumerState<ParentGradesPanel> createState() => _ParentGradesPanelState();
}

class _ParentGradesPanelState extends ConsumerState<ParentGradesPanel> {
  int? _selected; // null = se elige el último trimestre con notas

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(parentGradesProvider(widget.childId));

    return state.when(
      loading: () => ListView(
        padding: const EdgeInsets.all(24),
        children: const [SkeletonBox(height: 120, radius: 16), SizedBox(height: 16), SkeletonCard(lines: 3)],
      ),
      error: (error, _) => ListView(
        padding: const EdgeInsets.all(24),
        children: [
          AppErrorState(
            message: apiErrorMessage(error, tr('No se pudieron cargar las notas.')),
            onRetry: () => ref.read(parentGradesProvider(widget.childId).notifier).loadGrades(),
          ),
        ],
      ),
      data: (report) => _content(context, report),
    );
  }

  Widget _content(BuildContext context, GradesReportModel report) {
    final textTheme = Theme.of(context).textTheme;
    if (report.trimesters.isEmpty) {
      return ListView(padding: const EdgeInsets.all(24), children: [
        AppEmptyState(
          pose: KunturPose.think,
          title: tr('SIN TRIMESTRES'),
          message: tr('La gestión aún no tiene trimestres configurados.'),
        ),
      ]);
    }

    final ordered = [...report.trimesters]..sort((a, b) => a.order.compareTo(b.order));
    final current = GradeInsights.currentSnapshot(report);
    final defaultIndex = current == null ? 0 : ordered.indexWhere((t) => t.id == current.trimester.id).clamp(0, ordered.length - 1);
    final index = (_selected ?? defaultIndex).clamp(0, ordered.length).toInt();
    final isAnnual = index >= ordered.length;
    final trimester = isAnnual ? null : ordered[index];

    final rows = <({String name, String teacher, int? score})>[];
    for (final s in report.subjects) {
      final int? score = isAnnual
          ? (s.annualSummary?.finalAnnualScore ?? s.annualSummary?.annualAverage)
          : s.trimesterGrades[trimester!.id]?.finalScore;
      rows.add((name: s.subjectName, teacher: s.teacherName, score: score));
    }
    final graded = rows.where((r) => r.score != null).map((r) => r.score!).toList();
    final average = graded.isEmpty ? null : graded.reduce((a, b) => a + b) / graded.length;
    final passing = (average ?? 0) >= GradeInsights.passingScore;
    final atRisk = graded.where((s) => s < GradeInsights.passingScore).length;
    final color = average == null ? AppTheme.slateGray : (passing ? AppTheme.swissBlue : AppTheme.danger);

    return ListView(
      padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: AnnualReportEntry(childId: widget.childId),
        ),
        StudentActivitiesEntry(childId: widget.childId),
        Reveal(
          child: SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                for (var i = 0; i <= ordered.length; i++)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(i == ordered.length ? tr('ANUAL') : tr('{trimestre}° TRIM.', {'trimestre': ordered[i].order})),
                      selected: i == index,
                      showCheckmark: false,
                      selectedColor: AppTheme.swissBlue,
                      backgroundColor: AppTheme.surfaceTint,
                      side: BorderSide.none,
                      labelStyle: textTheme.labelSmall?.copyWith(
                        fontSize: 10.5,
                        color: i == index ? AppTheme.onBlue : AppTheme.slateGray,
                      ),
                      onSelected: (_) {
                        HapticFeedback.selectionClick();
                        setState(() => _selected = i);
                      },
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Reveal(
          index: 1,
          child: Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: AppTheme.surfaceTint,
              borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            ),
            child: Row(
              children: [
                ScoreRing(
                  value: average ?? 0,
                  size: 88,
                  strokeWidth: 8,
                  color: color,
                  child: average == null
                      ? Text('—', style: textTheme.displayLarge?.copyWith(fontSize: 22))
                      : AnimatedCounter(
                          value: average,
                          decimals: 0,
                          style: textTheme.displayLarge?.copyWith(fontSize: 24, color: color),
                        ),
                ),
                const SizedBox(width: 20),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isAnnual ? tr('PROMEDIO ANUAL') : tr('PROMEDIO · {trimestre}', {'trimestre': trimester!.displayName.toUpperCase()}),
                        style: textTheme.labelSmall?.copyWith(fontSize: 10),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        average == null
                            ? tr('Aún sin notas publicadas')
                            : (passing ? tr('Aprobando · mínimo {minimo}', {'minimo': GradeInsights.passingScore}) : tr('Bajo el mínimo de {minimo}', {'minimo': GradeInsights.passingScore})),
                        style: textTheme.bodyLarge?.copyWith(fontSize: 13),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        tr('{cantidad} de {total} materias calificadas', {'cantidad': graded.length, 'total': rows.length}),
                        style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray),
                      ),
                      if (atRisk > 0) ...[
                        const SizedBox(height: 8),
                        StatusPill(
                          text: atRisk == 1 ? tr('1 MATERIA EN RIESGO') : tr('{cantidad} MATERIAS EN RIESGO', {'cantidad': atRisk}),
                          color: AppTheme.danger,
                          soft: AppTheme.dangerSoft,
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        VisualReportEntry(report: report),
        if (isAnnual && report.promotionStatus != null) ...[
          const SizedBox(height: 12),
          Reveal(
            index: 2,
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: report.promotionStatus == 'RETENIDO' ? AppTheme.dangerSoft : AppTheme.successSoft,
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              ),
              child: Text(
                report.promotionBadgeText,
                style: textTheme.labelSmall?.copyWith(
                  color: report.promotionStatus == 'RETENIDO' ? AppTheme.danger : AppTheme.success,
                ),
              ),
            ),
          ),
          if (report.promotionStatus == 'RETENIDO') const SupportNote(),
        ],
        const SizedBox(height: 20),
        Text(isAnnual ? tr('NOTA ANUAL POR MATERIA') : tr('DETALLE POR MATERIA'), style: textTheme.labelSmall),
        const SizedBox(height: 12),
        if (rows.isEmpty)
          AppEmptyState(
            icon: Icons.menu_book_outlined,
            title: tr('SIN MATERIAS'),
            message: tr('No hay materias registradas en este curso.'),
          ),
        for (var i = 0; i < rows.length; i++)
          Reveal(index: (i + 3).clamp(0, 9).toInt(), child: _SubjectRow(row: rows[i])),
      ],
    );
  }
}

class _SubjectRow extends StatelessWidget {
  const _SubjectRow({required this.row});

  final ({String name, String teacher, int? score}) row;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final score = row.score;
    final passing = (score ?? 0) >= GradeInsights.passingScore;
    final color = score == null ? AppTheme.lineGray : (passing ? AppTheme.swissBlue : AppTheme.danger);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(row.name, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              ),
              if (score != null) ...[
                Flexible(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: StatusPill(
                      text: '${QualitativeLevel.of(score)!.code} · ${passing ? tr('APROBADA') : tr('REPROBADA')}',
                      color: passing ? AppTheme.success : AppTheme.danger,
                      soft: passing ? AppTheme.successSoft : AppTheme.dangerSoft,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
              ],
              Text(
                score?.toString() ?? '—',
                style: textTheme.displayLarge?.copyWith(fontSize: 22, color: score == null ? AppTheme.slateGray : color),
              ),
            ],
          ),
          if (row.teacher.trim().isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 2, bottom: 8),
              child: Text(tr('Prof. {docente}', {'docente': row.teacher}), style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
            )
          else
            const SizedBox(height: 8),
          AnimatedBar(
            value: (score ?? 0) / 100,
            color: color,
            height: 6,
            markerAt: GradeInsights.passingScore / 100,
          ),
        ],
      ),
    );
  }
}
