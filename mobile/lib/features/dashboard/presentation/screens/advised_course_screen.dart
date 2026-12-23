import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import '../../data/models/advised_course_model.dart';
import '../providers/course_advisor_provider.dart';
import '../widgets/attendance_widgets.dart';
import 'advised_student_screen.dart';

/// El curso completo del asesor: todas las materias, asistencia y conducta, solo para consulta.
class AdvisedCourseScreen extends ConsumerStatefulWidget {
  const AdvisedCourseScreen({super.key, required this.course});

  final AdvisedCourse course;

  @override
  ConsumerState<AdvisedCourseScreen> createState() => _AdvisedCourseScreenState();
}

class _AdvisedCourseScreenState extends ConsumerState<AdvisedCourseScreen> {
  bool _onlyAlerts = false;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final provider = advisedCourseProvider(widget.course.id);
    final state = ref.watch(provider);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('MI CURSO', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(provider.future),
        child: state.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(24),
            children: const [SkeletonCard(lines: 3), SizedBox(height: 12), SkeletonCard(lines: 3)],
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(24),
            children: [
              AppErrorState(
                message: apiErrorMessage(error, 'No se pudo cargar tu curso.'),
                onRetry: () => ref.invalidate(provider),
              ),
            ],
          ),
          data: (overview) {
            final students =
                _onlyAlerts ? overview.students.where((s) => s.alert != null).toList() : overview.students;
            return ListView.builder(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
              itemCount: students.isEmpty ? 2 : students.length + 1,
              itemBuilder: (context, i) {
                if (i == 0) return _header(textTheme, overview);
                if (students.isEmpty) {
                  return AppEmptyState(
                    icon: Icons.groups_outlined,
                    pose: _onlyAlerts ? KunturPose.rest : null,
                    title: _onlyAlerts ? 'SIN ALERTAS' : 'SIN ESTUDIANTES',
                    message: _onlyAlerts
                        ? 'Ningún estudiante de tu curso tiene una alerta.'
                        : 'Aparecerán cuando se inscriban en esta gestión.',
                  );
                }
                return _StudentTile(student: students[i - 1], graded: overview.graded);
              },
            );
          },
        ),
      ),
    );
  }

  Widget _header(TextTheme textTheme, AdvisedCourseOverview overview) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.course.displayName, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
          const SizedBox(height: 4),
          Text(
            '${overview.students.length} estudiantes'
            '${overview.trimester == null ? '' : ' · promedios del trimestre ${overview.trimester}'}',
            style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.slateGray),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              ChoiceChip(
                label: const Text('TODOS'),
                selected: !_onlyAlerts,
                onSelected: (_) => setState(() => _onlyAlerts = false),
              ),
              ChoiceChip(
                label: Text('CON ALERTA (${overview.withAlert})'),
                selected: _onlyAlerts,
                onSelected: (_) => setState(() => _onlyAlerts = true),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StudentTile extends StatelessWidget {
  const _StudentTile({required this.student, required this.graded});

  final AdvisedStudent student;
  final bool graded;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final alert = student.alert;
    final low = student.average != null && student.average! < 51;
    final facts = [
      if (graded && student.failing > 0)
        '${student.failing} ${student.failing == 1 ? 'materia' : 'materias'} bajo 51',
      if (student.absences > 0) '${student.absences} ${student.absences == 1 ? 'falta' : 'faltas'}',
      if (student.lates > 0) '${student.lates} ${student.lates == 1 ? 'atraso' : 'atrasos'}',
      if (student.faults > 0) '${student.faults} de conducta',
    ];

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => AdvisedStudentScreen(enrollmentId: student.enrollmentId, fullName: student.fullName),
          ),
        ),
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
                    Text(student.fullName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 3),
                    Text(
                      facts.isEmpty ? 'Sin novedades' : facts.join(' · '),
                      style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray),
                    ),
                    if (alert != null) ...[const SizedBox(height: 8), AlertPill(alert: alert)],
                  ],
                ),
              ),
              if (graded) ...[
                const SizedBox(width: 12),
                Text(
                  student.average?.toString() ?? '—',
                  semanticsLabel: student.average == null ? 'Sin promedio' : 'Promedio ${student.average}',
                  style: textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w800,
                    color: low ? AppTheme.danger : AppTheme.inkBlack,
                  ),
                ),
              ],
              Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
            ],
          ),
        ),
      ),
    );
  }
}

class AlertPill extends StatelessWidget {
  const AlertPill({super.key, required this.alert});

  final StudentAlert alert;

  @override
  Widget build(BuildContext context) => StatusPill(
        text: alert.urgent ? 'URGENTE' : 'EN OBSERVACIÓN',
        color: alert.urgent ? AppTheme.danger : AppTheme.warning,
        soft: alert.urgent ? AppTheme.dangerSoft : AppTheme.warningSoft,
      );
}
