import 'package:uecg_app/features/dashboard/presentation/widgets/substitution_tag.dart';
import 'package:uecg_app/features/school_route/presentation/widgets/go_to_school_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/utils/grade_formatter.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/core/widgets/swiss_header.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_courses_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';
import 'package:uecg_app/features/dashboard/presentation/views/teacher/teacher_vacation_view.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/notifications/presentation/providers/notifications_provider.dart';
import 'package:uecg_app/features/timetables/presentation/providers/timetables_provider.dart';
import 'package:uecg_app/features/calendar/presentation/widgets/season_banner.dart';
import 'package:uecg_app/features/calendar/presentation/providers/calendar_provider.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';

/// Inicio del docente: clase en curso, resumen y avisos calculados con datos reales.
class TeacherHomeView extends ConsumerWidget {
  const TeacherHomeView({super.key, this.onNavigate});

  /// Navega a otra pestaña del panel (0 inicio, 1 cursos, 2 asistencia, 3 perfil).
  final ValueChanged<int>? onNavigate;

  /// Avisos de cierre de trimestre a partir de los cuales se alerta.
  static const int _closingSoonDays = 14;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final user = ref.watch(authProvider).user;
    final fullName = (user?['fullName'] ?? '').toString().trim();
    final firstName = (user?['firstName'] ?? (fullName.isEmpty ? '' : fullName.split(RegExp(r'\s+')).first)).toString().trim();

    // Vacaciones: sin agenda ni asistencia; resultado de la última gestión.
    final stats = ref.watch(teacherStatsProvider).value;
    if (stats != null && stats.isVacation) {
      return TeacherVacationView(
        stats: stats,
        firstName: firstName,
        onRefresh: () async {
          ref.invalidate(teacherStatsProvider);
          ref.invalidate(currentSeasonsProvider);
          await ref.read(teacherStatsProvider.future);
        },
      );
    }

    final schedule = ref.watch(todayScheduleProvider);
    final courses = ref.watch(teacherCoursesProvider);
    final year = ref.watch(teacherYearProvider);
    final pending = ref.watch(pendingGradesProvider);

    final slots = [
      ...?schedule.value?.where((s) => !s.isBreak),
    ]..sort((a, b) => (TimeUtils.toMinutes(a.startTime) ?? 0).compareTo(TimeUtils.toMinutes(b.startTime) ?? 0));
    final nowMin = TimeUtils.nowMinutes();
    ScheduleSlotModel? current;
    ScheduleSlotModel? next;
    for (final s in slots) {
      final end = TimeUtils.toMinutes(s.endTime) ?? 0;
      if (nowMin >= end) continue;
      if (TimeUtils.isNow(s.startTime, s.endTime)) {
        current = s;
      } else {
        next ??= s;
      }
    }
    final highlight = current ?? next;

    final trimester = year.value?.defaultTrimester;
    final closingIn = trimester?.isOpen == true ? trimester!.daysUntilEnd() : null;

    final alerts = <({IconData icon, String text, Color color, Color soft, VoidCallback? onTap})>[
      if (pending.count > 0)
        (
          icon: Icons.sync_problem_rounded,
          text: '${pending.count} planilla(s) de notas esperan sincronizarse.',
          color: AppTheme.warning,
          soft: AppTheme.warningSoft,
          onTap: () => onNavigate?.call(1),
        ),
      if (trimester != null && !trimester.isOpen)
        (
          icon: Icons.lock_outline_rounded,
          text: 'El ${trimester.label.toLowerCase()} está cerrado: las notas están en solo lectura.',
          color: AppTheme.danger,
          soft: AppTheme.dangerSoft,
          onTap: null,
        ),
      if (closingIn != null && closingIn <= _closingSoonDays)
        (
          icon: Icons.event_outlined,
          text: closingIn == 0
              ? 'El ${trimester!.label.toLowerCase()} cierra hoy. Revisa que las notas estén cargadas.'
              : 'El ${trimester!.label.toLowerCase()} cierra en $closingIn día(s). Revisa que las notas estén cargadas.',
          color: AppTheme.warning,
          soft: AppTheme.warningSoft,
          onTap: () => onNavigate?.call(1),
        ),
    ];

    final totalStudents = courses.value == null ? null : distinctStudentCount(courses.value!);
    final totalCourses = courses.value?.length;

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(teacherYearProvider);
        ref.invalidate(teacherStatsProvider);
        ref.invalidate(currentSeasonsProvider);
        await Future.wait([
          ref.read(todayScheduleProvider.notifier).refresh(),
          ref.read(teacherCoursesProvider.notifier).refresh(),
          ref.read(notificationsProvider.notifier).refresh(),
        ]);
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
        children: [
          SwissHeader(
            greeting: TimeUtils.greeting(),
            title: firstName.isEmpty ? 'DOCENTE' : firstName.toUpperCase(),
            avatar: PersonKind.teacher,
          ),
          const SizedBox(height: 16),
          const SeasonBanner(),
          for (var i = 0; i < alerts.length; i++) ...[
            Reveal(
              index: i,
              child: InkWell(
                borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                onTap: alerts[i].onTap,
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(color: alerts[i].soft, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
                  child: Row(
                    children: [
                      Icon(alerts[i].icon, color: alerts[i].color),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          alerts[i].text,
                          style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: alerts[i].color, fontWeight: FontWeight.w600),
                        ),
                      ),
                      if (alerts[i].onTap != null) Icon(Icons.chevron_right_rounded, color: alerts[i].color),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (highlight != null) ...[
            Reveal(index: 1, child: _HighlightClass(slot: highlight, inProgress: current != null)),
            const SizedBox(height: 12),
          ],
          Reveal(
            index: 2,
            child: Row(
              children: [
                Expanded(
                  child: _StatTile(
                    label: 'CURSOS',
                    loading: courses.isLoading,
                    onTap: () => onNavigate?.call(1),
                    value: totalCourses == null ? const Text('—') : AnimatedCounter(value: totalCourses, decimals: 0),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _StatTile(
                    label: 'ESTUDIANTES',
                    loading: courses.isLoading,
                    onTap: () => onNavigate?.call(1),
                    value: totalStudents == null ? const Text('—') : AnimatedCounter(value: totalStudents, decimals: 0),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Reveal(
            index: 3,
            child: Row(
              children: [
                Expanded(
                  child: _StatTile(
                    label: 'CLASES HOY',
                    loading: schedule.isLoading,
                    onTap: () => context.push('/attendance/qr'),
                    value: AnimatedCounter(value: slots.length, decimals: 0),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _StatTile(
                    label: 'TRIMESTRE',
                    loading: year.isLoading,
                    onTap: () => onNavigate?.call(1),
                    tint: trimester == null
                        ? AppTheme.slateGray
                        : (trimester.isOpen ? AppTheme.success : AppTheme.danger),
                    value: Text(trimester == null ? '—' : '${trimester.order}° ${trimester.isOpen ? 'ABIERTO' : 'CERRADO'}'),
                    compact: true,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          GoToSchoolCard(todaySlots: schedule.value ?? const []),
          SwissCard(
            index: 4,
            label: 'HORARIO DE HOY',
            content: schedule.when(
              loading: () => const SkeletonBox(height: 60),
              error: (_, __) => Text('No se pudo cargar el horario de hoy.', style: textTheme.bodyLarge),
              data: (_) => slots.isEmpty
                  ? const EmptyLine(icon: Icons.event_available_outlined, text: 'No tienes clases asignadas para hoy.')
                  : Column(
                      children: [
                        for (final s in slots)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Row(
                              children: [
                                SizedBox(width: 52, child: Text(s.startTime, style: textTheme.labelSmall?.copyWith(fontSize: 11))),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        _slotTitle(s),
                                        style: textTheme.titleMedium?.copyWith(
                                          fontWeight: TimeUtils.isNow(s.startTime, s.endTime) ? FontWeight.w800 : FontWeight.w600,
                                          color: TimeUtils.isNow(s.startTime, s.endTime) ? AppTheme.swissBlue : AppTheme.inkBlack,
                                        ),
                                      ),
                                      SubstitutionTag(slot: s),
                                    ],
                                  ),
                                ),
                                if (TimeUtils.isNow(s.startTime, s.endTime))
                                  StatusPill(text: 'AHORA', color: AppTheme.swissBlue, soft: AppTheme.surfaceTint),
                              ],
                            ),
                          ),
                      ],
                    ),
            ),
            actionText: 'TOMAR ASISTENCIA (QR)',
            onAction: () => context.push('/attendance/qr'),
          ),
          SwissCard(
            index: 5,
            label: 'NOTAS DEL TRIMESTRE',
            content: Text(
              trimester == null
                  ? 'Aún no hay trimestres configurados para la gestión.'
                  : trimester.isOpen
                      ? 'Carga y guarda las notas SER, SABER, HACER y AUTO de tus cursos. Funciona también sin conexión: se sincronizan solas al volver la red.'
                      : 'El trimestre está cerrado. Puedes consultar las planillas pero no modificarlas.',
              style: textTheme.bodyLarge,
            ),
            actionText: 'IR A MIS CURSOS',
            onAction: () => onNavigate?.call(1),
          ),
        ],
      ),
    );
  }

  static String _slotTitle(ScheduleSlotModel s) {
    final grade = GradeFormatter.format(s.classroomGrade);
    final section = s.classroomSection ?? '';
    if (grade.isEmpty && section.isEmpty) return s.subjectName;
    return '${s.subjectName} · $grade ${section.isEmpty ? '' : '"$section"'}'.trim();
  }
}

class _HighlightClass extends StatelessWidget {
  const _HighlightClass({required this.slot, required this.inProgress});

  final ScheduleSlotModel slot;
  final bool inProgress;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  inProgress ? 'CLASE EN CURSO' : 'PRÓXIMA CLASE',
                  style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.onBlue.withValues(alpha: 0.75)),
                ),
                const SizedBox(height: 6),
                Text(
                  TeacherHomeView._slotTitle(slot),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleMedium?.copyWith(color: AppTheme.onBlue, fontWeight: FontWeight.w800, fontSize: 17),
                ),
                const SizedBox(height: 2),
                Text(
                  '${slot.timeRange} · ${slot.locationName}',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.onBlue.withValues(alpha: 0.85)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.loading,
    this.onTap,
    this.tint,
    this.compact = false,
  });

  final String label;
  final Widget value;
  final bool loading;
  final VoidCallback? onTap;
  final Color? tint;
  Color get color => tint ?? AppTheme.swissBlue;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return InkWell(
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Color.alphaBlend(color.withValues(alpha: AppTheme.isDark ? 0.14 : 0.07), AppTheme.pureWhite), border: Border.all(color: color.withValues(alpha: 0.22)), borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
            const SizedBox(height: 10),
            loading
                ? const SkeletonBox(width: 56, height: 28)
                : DefaultTextStyle(
                    style: textTheme.displayLarge!.copyWith(fontSize: compact ? 16 : 28, color: color, letterSpacing: compact ? 0.5 : -0.5),
                    child: value,
                  ),
          ],
        ),
      ),
    );
  }
}
