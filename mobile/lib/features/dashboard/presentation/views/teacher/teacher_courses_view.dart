import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/level_badge.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/features/dashboard/data/models/advised_course_model.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/course_advisor_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_courses_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/advised_course_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/teacher_risk_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

/// Materias y cursos asignados al docente. Cada tarjeta abre su planilla de notas.
class TeacherCoursesView extends ConsumerWidget {
  const TeacherCoursesView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final coursesState = ref.watch(teacherCoursesProvider);
    final advised = ref.watch(advisedCoursesProvider).value ?? const <AdvisedCourse>[];
    // Sin conexión no aparece: la lista de materias no depende de esto.
    final atRisk = ref.watch(teacherRiskProvider).value?.map((r) => r.enrollmentId).toSet().length ?? 0;
    final pending = ref.watch(pendingGradesProvider);
    final pendingIds = pending.items.map((e) => e.assignmentId).toSet();

    return RefreshIndicator(
      onRefresh: () {
        ref.invalidate(advisedCoursesProvider);
        ref.invalidate(teacherRiskProvider);
        return ref.read(teacherCoursesProvider.notifier).refresh();
      },
      color: AppTheme.swissBlue,
      child: coursesState.when(
        loading: () => ListView(
          padding: const EdgeInsets.all(24),
          children: const [SkeletonCard(lines: 3), SizedBox(height: 12), SkeletonCard(lines: 3)],
        ),
        error: (error, _) => ListView(
          padding: const EdgeInsets.all(24),
          children: [
            AppErrorState(
              message: apiErrorMessage(error, 'No se pudieron cargar los cursos.'),
              onRetry: () => ref.read(teacherCoursesProvider.notifier).loadCourses(),
            ),
          ],
        ),
        data: (courses) {
          if (courses.isEmpty) {
            return ListView(
              padding: const EdgeInsets.all(24),
              children: [
                for (final c in advised) _AdvisedTile(course: c),
                const AppEmptyState(
                  icon: Icons.inbox_outlined,
                  title: 'SIN CURSOS',
                  message: 'No tienes cursos o materias asignadas para esta gestión.',
                ),
              ],
            );
          }

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
            children: [
              for (final c in advised) _AdvisedTile(course: c),
              if (atRisk > 0)
                _LinkTile(
                  icon: Icons.notification_important_outlined,
                  accent: AppAccent.orange,
                  overline: 'EN TUS MATERIAS',
                  title: '$atRisk ${atRisk == 1 ? 'estudiante' : 'estudiantes'} en riesgo',
                  subtitle: 'Por notas bajas o faltas a tu clase',
                  open: (_) => const TeacherRiskScreen(),
                ),
              Text('CURSOS ASIGNADOS · ${courses.length}', style: textTheme.labelSmall),
              const SizedBox(height: 14),
              for (var i = 0; i < courses.length; i++)
                Reveal(
                  index: i.clamp(0, 8).toInt(),
                  child: _CourseTile(course: courses[i], hasPending: pendingIds.contains(courses[i].id)),
                ),
            ],
          );
        },
      ),
    );
  }
}

/// Curso que asesora: abre la vista completa (todas las materias, asistencia y conducta).
class _AdvisedTile extends StatelessWidget {
  const _AdvisedTile({required this.course});

  final AdvisedCourse course;

  @override
  Widget build(BuildContext context) => _LinkTile(
        icon: Icons.groups_rounded,
        accent: AppAccent.violet,
        overline: 'ASESORAS ESTE CURSO',
        title: course.displayName,
        subtitle: 'Notas, asistencia y conducta de ${course.students} estudiantes',
        open: (_) => AdvisedCourseScreen(course: course),
      );
}

class _LinkTile extends StatelessWidget {
  const _LinkTile({
    required this.icon,
    required this.accent,
    required this.overline,
    required this.title,
    required this.subtitle,
    required this.open,
  });

  final IconData icon;
  final AppAccent accent;
  final String overline;
  final String title;
  final String subtitle;
  final WidgetBuilder open;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Material(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        child: InkWell(
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: open)),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                IconBadge(icon: icon, accent: accent, size: 44),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(overline, style: textTheme.labelSmall?.copyWith(fontSize: 10)),
                      const SizedBox(height: 2),
                      Text(title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                      Text(subtitle, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CourseTile extends StatelessWidget {
  const _CourseTile({required this.course, required this.hasPending});

  final TeacherCourseModel course;
  final bool hasPending;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final canGrade = course.subjectName != null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: canGrade ? () => context.push('/course-detail', extra: course) : null,
        child: Container(
          padding: const EdgeInsets.all(16),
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
                    child: Text(
                      course.displayName,
                      style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ),
                  if (hasPending) StatusPill(text: 'SIN SINCRONIZAR', color: AppTheme.warning, soft: AppTheme.warningSoft),
                ],
              ),
              const SizedBox(height: 6),
              LevelBadge(level: course.level),
              if (course.substitution != null) ...[
                const SizedBox(height: 6),
                _Meta(icon: Icons.swap_horiz_rounded, text: course.substitution!.note),
              ],
              const SizedBox(height: 10),
              Wrap(
                spacing: 16,
                runSpacing: 6,
                children: [
                  _Meta(icon: Icons.groups_outlined, text: '${course.enrolledCount} / ${course.capacity} estudiantes'),
                  _Meta(icon: Icons.schedule_outlined, text: course.shift),
                  if (course.baseRoomName != null) _Meta(icon: Icons.meeting_room_outlined, text: course.baseRoomName!),
                ],
              ),
              if (canGrade) ...[
                const SizedBox(height: 12),
                Row(
                  children: [
                    Text('VER ESTUDIANTES Y NOTAS', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.swissBlue)),
                    const SizedBox(width: 4),
                    Icon(Icons.arrow_forward_rounded, size: 14, color: AppTheme.swissBlue),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  const _Meta({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: AppTheme.slateGray),
        const SizedBox(width: 6),
        Text(text, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
      ],
    );
  }
}
