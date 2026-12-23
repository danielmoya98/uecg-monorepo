import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import '../../data/models/subject_risk_model.dart';
import '../providers/teacher_courses_provider.dart';
import '../utils/passing_gap.dart';
import '../widgets/attendance_widgets.dart';
import 'student_observations_screen.dart';

/// Quiénes van mal en las materias del docente y por qué. Cada uno abre su planilla.
class TeacherRiskScreen extends ConsumerWidget {
  const TeacherRiskScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(teacherRiskProvider);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('ESTUDIANTES EN RIESGO', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(teacherRiskProvider.future),
        child: state.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(24),
            children: const [SkeletonCard(lines: 3), SizedBox(height: 12), SkeletonCard(lines: 3)],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(24),
            children: [
              AppErrorState(
                message: apiErrorMessage(error, 'No se pudo cargar la lista.'),
                onRetry: () => ref.invalidate(teacherRiskProvider),
              ),
            ],
          ),
          data: (risks) => ListView.builder(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
            itemCount: risks.isEmpty ? 1 : risks.length + 1,
            itemBuilder: (context, i) {
              if (risks.isEmpty) {
                return const AppEmptyState(
                  pose: KunturPose.greet,
                  title: 'NADIE EN RIESGO',
                  message: 'Aquí aparecerán los estudiantes con notas bajas o que faltan seguido a tu clase.',
                );
              }
              if (i == 0) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Text(
                    'Lo urgente primero. Toca un estudiante para abrir su planilla.',
                    style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.slateGray),
                  ),
                );
              }
              return _RiskTile(risk: risks[i - 1]);
            },
          ),
        ),
      ),
    );
  }
}

class _RiskTile extends ConsumerWidget {
  const _RiskTile({required this.risk});

  final SubjectRisk risk;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final last = risk.lastIndex;
    final score = last < 0 ? null : risk.scores[last];
    final year = passingGap(score, {
      for (var i = 0; i < risk.scores.length; i++)
        if (i != last) i + 1: risk.scores[i],
    }).year;
    final course =
        ref.watch(teacherCoursesProvider).value?.where((c) => c.id == risk.assignmentId).firstOrNull;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: course == null ? null : () => context.push('/course-detail', extra: course),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            border: Border.all(color: AppTheme.lineGray),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(risk.fullName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(
                      '${risk.subject} · ${risk.course}',
                      style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray),
                    ),
                    const SizedBox(height: 8),
                    StatusPill(
                      text: risk.urgent ? 'URGENTE' : 'EN OBSERVACIÓN',
                      color: risk.urgent ? AppTheme.danger : AppTheme.warning,
                      soft: risk.urgent ? AppTheme.dangerSoft : AppTheme.warningSoft,
                    ),
                    const SizedBox(height: 6),
                    for (final line in [...risk.reasons, if (year != null) year.text])
                      Text(line, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
                    TextButton.icon(
                      style: TextButton.styleFrom(padding: EdgeInsets.zero),
                      onPressed: () => openStudentObservations(
                        context,
                        enrollmentId: risk.enrollmentId,
                        fullName: risk.fullName,
                      ),
                      icon: const Icon(Icons.rate_review_outlined, size: 18),
                      label: const Text('Observaciones'),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Text(
                score?.toString() ?? '—',
                semanticsLabel: score == null ? 'Sin notas' : 'Última nota $score',
                style: textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                  color: score != null && score < 51 ? AppTheme.danger : AppTheme.inkBlack,
                ),
              ),
              if (course != null) Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
            ],
          ),
        ),
      ),
    );
  }
}
