import 'package:uecg_app/features/dashboard/presentation/widgets/substitution_tag.dart';
import 'package:uecg_app/features/school_route/presentation/widgets/go_to_school_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/level_badge.dart';
import 'package:uecg_app/core/theme/education_level.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/score_ring.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/core/widgets/swiss_header.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/student_attendance_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/agenda_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/agenda_card.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/notifications/presentation/providers/notifications_provider.dart';
import 'package:uecg_app/features/timetables/presentation/providers/timetables_provider.dart';
import 'package:uecg_app/features/calendar/presentation/widgets/season_banner.dart';
import 'package:uecg_app/features/calendar/presentation/providers/calendar_provider.dart';
import 'package:uecg_app/core/widgets/read_only_banner.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';

/// Inicio del estudiante. Todos los datos provienen de la API:
/// `/timetables/today`, `/grades/my-grades`, `/attendance/my-summary`.
class StudentHomeView extends ConsumerWidget {
  const StudentHomeView({super.key, this.onNavigate});

  /// Permite saltar a otra pestaña del panel (0 inicio, 1 notas, 2 horario...).
  final ValueChanged<int>? onNavigate;

  Future<void> _refreshAll(WidgetRef ref) async {
    ref.invalidate(currentSeasonsProvider);
    ref.invalidate(agendaProvider(null));
    await Future.wait([
      ref.read(studentGradesProvider.notifier).refresh(),
      ref.read(todayScheduleProvider.notifier).refresh(),
      ref.read(studentAttendanceProvider.notifier).refresh(),
      ref.read(notificationsProvider.notifier).refresh(),
    ]);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider.select((s) => s.user));
    final gradesState = ref.watch(studentGradesProvider);
    final fullName = (user?['fullName'] ?? '').toString().trim();

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () => _refreshAll(ref),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
        children: [
          SwissHeader(
            greeting: TimeUtils.greeting(),
            title: fullName.isEmpty ? 'Estudiante' : toTitleCase(fullName),
            avatar: PersonKind.ofStudent(user?['gender']?.toString()),
          ),
          ReadOnlyBanner.fromUser(user),
          const SeasonBanner(),
          gradesState.maybeWhen(
            data: (report) => Padding(
              padding: const EdgeInsets.only(bottom: 20),
              child: _ClassroomChips(
                classroom: report.classroomLabel,
                year: report.academicYearName,
              ),
            ),
            orElse: () => const SizedBox(height: 20),
          ),
          _TodayCard(onSeeAll: () => onNavigate?.call(2)),
          if (user?['readOnly'] != true) const AgendaCard(),
          _PerformanceCard(onSeeAll: () => onNavigate?.call(1)),
          const _AttendanceCard(),
          GoToSchoolCard(todaySlots: ref.watch(todayScheduleProvider).value ?? const []),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Chips de curso / gestión
// ─────────────────────────────────────────────────────────────────────────────
class _ClassroomChips extends StatelessWidget {
  const _ClassroomChips({required this.classroom, required this.year});

  final String classroom;
  final String year;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    Widget chip(String text, {bool filled = false}) => Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: filled ? AppTheme.swissBlue : AppTheme.surfaceTint,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            text,
            style: textTheme.labelSmall?.copyWith(
              fontSize: 10,
              letterSpacing: 1,
              color: filled ? AppTheme.onBlue : AppTheme.swissBlue,
            ),
          ),
        );

    return Reveal(
      index: 1,
      child: Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          // El curso lleva el color de su nivel (IDEAS §11); sin nivel reconocido, el azul de marca.
          if (classroom.trim().isNotEmpty)
            EducationLevel.tryParse(classroom) != null
                ? LevelBadge(level: classroom, text: classroom, filled: true)
                : chip(classroom.toUpperCase(), filled: true),
          if (year.trim().isNotEmpty) chip('GESTIÓN $year'),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Horario de hoy
// ─────────────────────────────────────────────────────────────────────────────
class _TodayCard extends ConsumerWidget {
  const _TodayCard({required this.onSeeAll});

  final VoidCallback onSeeAll;

  static const int _maxVisible = 5;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(todayScheduleProvider);

    return state.when(
      loading: () => const SkeletonCard(lines: 3),
      error: (error, _) => AppErrorState(
        message: apiErrorMessage(error, 'No se pudo cargar el horario de hoy.'),
        onRetry: () => ref.read(todayScheduleProvider.notifier).refresh(),
      ),
      data: (slots) {
        final classes = slots.where((s) => !s.isBreak).toList();
        return SwissCard(
          index: 2,
          label: 'HORARIO DE HOY',
          trailing: classes.isEmpty
              ? null
              : Text('${classes.length} ${classes.length == 1 ? 'CLASE' : 'CLASES'}',
                  style: Theme.of(context)
                      .textTheme
                      .labelSmall
                      ?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
          actionText: slots.length > _maxVisible ? 'VER HORARIO COMPLETO' : null,
          onAction: slots.length > _maxVisible ? onSeeAll : null,
          content: slots.isEmpty
              ? const EmptyLine(
                  icon: Icons.wb_sunny_outlined,
                  text: 'Hoy no tienes clases programadas.',
                )
              : Column(
                  children: [
                    for (final slot in slots.take(_maxVisible)) _SlotRow(slot: slot),
                  ],
                ),
        );
      },
    );
  }
}

class _SlotRow extends StatelessWidget {
  const _SlotRow({required this.slot});

  final ScheduleSlotModel slot;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isNow = !slot.isBreak && TimeUtils.isNow(slot.startTime, slot.endTime);
    final startMinutes = TimeUtils.toMinutes(slot.startTime);
    final isNext = !slot.isBreak &&
        !isNow &&
        startMinutes != null &&
        startMinutes > TimeUtils.nowMinutes();

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        color: isNow
            ? AppTheme.swissBlue.withValues(alpha: 0.07)
            : (slot.isBreak ? AppTheme.surfaceTint : Colors.transparent),
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
        border: Border(
          left: BorderSide(
            color: slot.isBreak
                ? AppTheme.slateGray.withValues(alpha: 0.4)
                : (isNow ? AppTheme.swissBlue : AppTheme.lineGray),
            width: 3,
          ),
        ),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 52,
            child: Text(
              slot.startTime,
              style: textTheme.titleMedium?.copyWith(
                fontSize: 15,
                color: isNow ? AppTheme.swissBlue : AppTheme.inkBlack,
              ),
            ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  slot.isBreak ? 'Recreo' : slot.subjectName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleMedium?.copyWith(
                    fontSize: 15,
                    fontWeight: slot.isBreak ? FontWeight.w500 : FontWeight.w700,
                    color: slot.isBreak ? AppTheme.slateGray : AppTheme.inkBlack,
                  ),
                ),
                if (!slot.isBreak)
                  Text(
                    slot.locationName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.bodyLarge?.copyWith(fontSize: 12),
                  ),
                if (!slot.isBreak) SubstitutionTag(slot: slot),
              ],
            ),
          ),
          if (isNow || isNext)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: isNow ? AppTheme.swissBlue : AppTheme.surfaceTint,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                isNow ? 'AHORA' : 'SIGUE',
                style: textTheme.labelSmall?.copyWith(
                  fontSize: 8,
                  letterSpacing: 1.2,
                  color: isNow ? AppTheme.onBlue : AppTheme.swissBlue,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Rendimiento académico (Ley 070, escala 0-100)
// ─────────────────────────────────────────────────────────────────────────────
class _PerformanceCard extends ConsumerWidget {
  const _PerformanceCard({required this.onSeeAll});

  final VoidCallback onSeeAll;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(studentGradesProvider);
    final textTheme = Theme.of(context).textTheme;

    return state.when(
      loading: () => const SkeletonCard(lines: 4),
      error: (error, _) => AppErrorState(
        message: apiErrorMessage(error, 'No se pudieron cargar tus calificaciones.'),
        onRetry: () => ref.read(studentGradesProvider.notifier).refresh(),
      ),
      data: (report) {
        final snapshot = GradeInsights.currentSnapshot(report);

        if (snapshot == null || snapshot.scores.isEmpty) {
          return SwissCard(
            index: 3,
            label: 'RENDIMIENTO ACADÉMICO',
            content: const EmptyLine(
              icon: Icons.hourglass_empty_rounded,
              text: 'Aún no hay notas publicadas en esta gestión.',
            ),
          );
        }

        final average = snapshot.average!;
        final ringColor = snapshot.isPassing ? AppTheme.swissBlue : AppTheme.danger;
        final topSubjects = snapshot.scores.take(5).toList();

        return SwissCard(
          index: 3,
          label: 'RENDIMIENTO ACADÉMICO',
          trailing: Text(
            snapshot.trimester.displayName.toUpperCase(),
            style: textTheme.labelSmall
                ?.copyWith(fontSize: 10, color: AppTheme.slateGray),
          ),
          actionText: 'VER BOLETÍN COMPLETO',
          onAction: onSeeAll,
          content: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  ScoreRing(
                    value: average,
                    size: 116,
                    strokeWidth: 9,
                    color: ringColor,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        AnimatedCounter(
                          value: average,
                          decimals: 1,
                          style: textTheme.displayLarge?.copyWith(
                            fontSize: 28,
                            color: ringColor,
                            letterSpacing: -1,
                          ),
                        ),
                        Text('/ 100', style: textTheme.bodyLarge?.copyWith(fontSize: 11)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 20),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('PROMEDIO DEL TRIMESTRE', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
                        const SizedBox(height: 6),
                        StatusPill(
                          text: snapshot.isPassing ? 'APROBANDO' : 'EN RIESGO',
                          color: snapshot.isPassing ? AppTheme.success : AppTheme.danger,
                          soft: snapshot.isPassing ? AppTheme.successSoft : AppTheme.dangerSoft,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          '${snapshot.scores.length} de ${snapshot.totalSubjects} materias calificadas',
                          style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, height: 1.3),
                        ),
                        Text(
                          'Mínimo aprobatorio: ${GradeInsights.passingScore} pts',
                          style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              const Divider(height: 1),
              const SizedBox(height: 16),
              for (final subject in topSubjects) _SubjectBar(subject: subject),
            ],
          ),
        );
      },
    );
  }
}

class _SubjectBar extends StatelessWidget {
  const _SubjectBar({required this.subject});

  final SubjectScore subject;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final color = subject.isPassing ? AppTheme.swissBlue : AppTheme.danger;

    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  subject.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleMedium?.copyWith(fontSize: 14, fontWeight: FontWeight.w600),
                ),
              ),
              Text(
                '${subject.score}',
                style: textTheme.titleMedium?.copyWith(fontSize: 14, color: color, fontWeight: FontWeight.w800),
              ),
            ],
          ),
          const SizedBox(height: 6),
          AnimatedBar(value: subject.score / 100, color: color, markerAt: 0.51),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Asistencia del mes (GET /attendance/my-summary)
// ─────────────────────────────────────────────────────────────────────────────
class _AttendanceCard extends ConsumerWidget {
  const _AttendanceCard();

  static const int _maxMonthsBack = 11;

  String _shift(String yyyyMm, int delta) {
    final p = yyyyMm.split('-');
    final d = DateTime(int.parse(p[0]), int.parse(p[1]) + delta, 1);
    return '${d.year}-${d.month.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(studentAttendanceProvider);
    final month = ref.watch(attendanceMonthProvider);
    final now = DateTime.now();
    final currentMonth = '${now.year}-${now.month.toString().padLeft(2, '0')}';
    final oldestMonth = _shift(currentMonth, -_maxMonthsBack);
    final isCurrent = month == currentMonth;

    void go(int delta) {
      HapticFeedback.selectionClick();
      ref.read(attendanceMonthProvider.notifier).state = _shift(month, delta);
    }

    return SwissCard(
      index: 4,
      label: 'ASISTENCIA',
      content: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AttendanceMonthSelector(
            label: '${TimeUtils.monthLabel(month)} ${month.split('-').first}',
            canGoBack: month.compareTo(oldestMonth) > 0,
            canGoForward: !isCurrent,
            onBack: () => go(-1),
            onForward: () => go(1),
          ),
          const SizedBox(height: 16),
          AnimatedSwitcher(
            duration: AppMotion.base,
            switchInCurve: AppMotion.enter,
            child: KeyedSubtree(
              key: ValueKey('$month-${state.isLoading}-${state.hasError}'),
              child: state.when(
                loading: () => const Column(
                  children: [
                    SkeletonBox(height: 96),
                    SizedBox(height: 12),
                    SkeletonBox(height: 14),
                  ],
                ),
                error: (error, _) => AppErrorState(
                  message: apiErrorMessage(error, 'No se pudo cargar tu asistencia.'),
                  onRetry: () => ref.read(studentAttendanceProvider.notifier).refresh(),
                ),
                data: (summary) => AttendanceSummaryBody(summary: summary, isCurrent: isCurrent),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
