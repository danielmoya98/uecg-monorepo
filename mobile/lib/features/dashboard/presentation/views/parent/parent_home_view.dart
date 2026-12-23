import 'package:uecg_app/features/dashboard/presentation/providers/parent_meetings_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/surveys_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/substitution_tag.dart';
import 'package:uecg_app/features/school_route/presentation/widgets/go_to_school_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/core/widgets/swiss_header.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/discipline_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/grades_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/agenda_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/agenda_card.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/child_gate.dart';
import 'package:uecg_app/features/notifications/presentation/providers/notifications_provider.dart';
import 'package:uecg_app/features/calendar/presentation/widgets/season_banner.dart';
import 'package:uecg_app/features/calendar/presentation/providers/calendar_provider.dart';
import 'package:uecg_app/core/widgets/read_only_banner.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';

/// Faltas sin justificar en el mes a partir de las cuales se muestra la alerta.
const int _absenceAlertThreshold = 3;

/// Inicio del tutor: resumen del hijo activo con datos de la API.
class ParentHomeView extends ConsumerWidget {
  const ParentHomeView({super.key, this.onNavigate});

  /// Navega a otra pestaña del panel (0 inicio, 1 seguimiento, 2 salidas, 3 avisos, 4 perfil).
  final ValueChanged<int>? onNavigate;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final firstName = (ref.watch(guardianProfileProvider).value?.firstName ??
            (ref.watch(authProvider).user?['firstName'] ?? '').toString())
        .trim();

    return ChildGate(
      builder: (context, ref, child) {
        final textTheme = Theme.of(context).textTheme;
        final month = DateTime.now();
        final monthKey = '${month.year}-${month.month.toString().padLeft(2, '0')}';

        final grades = ref.watch(parentGradesProvider(child.id));
        final attendance = ref.watch(childAttendanceProvider((childId: child.id, month: monthKey)));
        final discipline = ref.watch(childDisciplineProvider(child.id));
        final citations = ref.watch(parentCitationsProvider);
        final schedule = ref.watch(childScheduleProvider(child.id));

        final pendingCitations = citations.value
                ?.where((c) => c.studentId == child.id && c.needsConfirmation)
                .length ??
            0;

        final pendingMeetings = ref.watch(parentMeetingsProvider).value?.where((m) => m.needsReply).length ?? 0;
        final pendingSurveys = ref.watch(surveysProvider).value?.where((s) => !s.answered).length ?? 0;

        double? average;
        final report = grades.value;
        if (report != null) {
          average = GradeInsights.currentSnapshot(report)?.average;
        }

        final absences = attendance.value?.absent ?? 0;
        final nextClass = schedule.value == null ? null : _NextClass.find(schedule.value!);

        return RefreshIndicator(
          color: AppTheme.swissBlue,
          onRefresh: () async {
            ref.invalidate(guardianProfileProvider);
            ref.invalidate(childAttendanceProvider((childId: child.id, month: monthKey)));
            ref.invalidate(childDisciplineProvider(child.id));
            ref.invalidate(childScheduleProvider(child.id));
            ref.invalidate(parentCitationsProvider);
            ref.invalidate(parentMeetingsProvider);
            ref.invalidate(surveysProvider);
            ref.invalidate(currentSeasonsProvider);
            ref.invalidate(agendaProvider(child.id));
            await Future.wait([
              ref.read(parentGradesProvider(child.id).notifier).refresh(),
              ref.read(notificationsProvider.notifier).refresh(),
            ]);
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
            children: [
              SwissHeader(
                greeting: TimeUtils.greeting(),
                title: firstName.isEmpty ? tr('TUTOR') : firstName.toUpperCase(),
                avatar: PersonKind.ofGuardian(gender: ref.watch(authProvider.select((s) => s.user?['gender']))?.toString()),
              ),
              const SizedBox(height: 16),
              ReadOnlyBanner.fromUser(ref.watch(authProvider.select((s) => s.user))),
              if (!child.enrolled && ref.watch(authProvider.select((s) => s.user?['readOnly'])) != true)
                ReadOnlyBanner(message: tr('{nombre} ya no está inscrito en la gestión vigente: puedes ver sus notas y boletines anteriores.', {'nombre': child.firstName})),
              const SeasonBanner(),
              if (pendingMeetings > 0)
                _PendingBanner(
                  icon: Icons.groups_outlined,
                  text: pendingMeetings == 1
                      ? tr('Hay una reunión de padres. Confirma si asistirás.')
                      : tr('Hay {cantidad} reuniones de padres. Confirma si asistirás.', {'cantidad': pendingMeetings}),
                  onTap: () => onNavigate?.call(3),
                ),
              if (pendingSurveys > 0)
                _PendingBanner(
                  icon: Icons.how_to_vote_outlined,
                  text: pendingSurveys == 1
                      ? tr('El colegio te hace una pregunta. Responde la encuesta.')
                      : tr('Hay {cantidad} encuestas del colegio por responder.', {'cantidad': pendingSurveys}),
                  onTap: () => onNavigate?.call(3),
                ),
              if (pendingCitations > 0)
                _PendingBanner(
                  icon: Icons.mark_email_unread_outlined,
                  text: pendingCitations == 1
                      ? tr('Tienes 1 citación pendiente de confirmar.')
                      : tr('Tienes {cantidad} citaciones pendientes de confirmar.', {'cantidad': pendingCitations}),
                  onTap: () => onNavigate?.call(3),
                ),
              if (absences >= _absenceAlertThreshold) ...[
                Reveal(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                    onTap: () {
                      ref.read(parentFollowUpTabProvider.notifier).state = 1;
                      onNavigate?.call(1);
                    },
                    child: Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppTheme.dangerSoft,
                        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                      ),
                      child: Row(
                        children: [
                          Icon(Icons.event_busy_outlined, color: AppTheme.danger),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              tr('{nombre} acumula {cantidad} faltas sin justificar este mes. Toca para justificarlas.', {'nombre': child.firstName, 'cantidad': absences}),
                              style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.danger, fontWeight: FontWeight.w600),
                            ),
                          ),
                          Icon(Icons.chevron_right_rounded, color: AppTheme.danger),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
              ],
              if (nextClass != null) ...[
                Reveal(index: 1, child: _NextClassCard(next: nextClass)),
                const SizedBox(height: 12),
              ],
              Reveal(
                index: 1,
                child: Row(
                  children: [
                    Expanded(
                      child: _StatTile(
                        label: tr('PROMEDIO'),
                        loading: grades.isLoading,
                        onTap: () => onNavigate?.call(1),
                        value: average == null
                            ? const Text('—')
                            : AnimatedCounter(value: average, decimals: 0),
                        color: average == null
                            ? AppTheme.slateGray
                            : (average >= GradeInsights.passingScore ? AppTheme.swissBlue : AppTheme.danger),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _StatTile(
                        label: tr('ASISTENCIA'),
                        loading: attendance.isLoading,
                        onTap: () {
                          ref.read(parentFollowUpTabProvider.notifier).state = 1;
                          onNavigate?.call(1);
                        },
                        value: attendance.value?.attendanceRate == null
                            ? const Text('—')
                            : AnimatedCounter(value: attendance.value!.attendanceRate!, decimals: 0, suffix: '%'),
                        color: (attendance.value?.attendanceRate ?? 100) >= 80 ? AppTheme.success : AppTheme.warning,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Reveal(
                index: 2,
                child: Row(
                  children: [
                    Expanded(
                      child: _StatTile(
                        label: tr('SANCIONES ACTIVAS'),
                        loading: discipline.isLoading,
                        onTap: () {
                          ref.read(parentFollowUpTabProvider.notifier).state = 2;
                          onNavigate?.call(1);
                        },
                        value: discipline.value == null
                            ? const Text('—')
                            : AnimatedCounter(value: discipline.value!.activeSanctions, decimals: 0),
                        color: (discipline.value?.activeSanctions ?? 0) > 0 ? AppTheme.warning : AppTheme.success,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _StatTile(
                        label: tr('CITACIONES'),
                        loading: citations.isLoading,
                        onTap: () => onNavigate?.call(3),
                        value: AnimatedCounter(value: pendingCitations, decimals: 0),
                        color: pendingCitations > 0 ? AppTheme.warning : AppTheme.success,
                      ),
                    ),
                  ],
                ),
              ),
              if (attendance.value != null)
                AttendanceStreakLine(summary: attendance.value!, margin: const EdgeInsets.only(top: 12)),
              const SizedBox(height: 20),
              GoToSchoolCard(todaySlots: schedule.value ?? const [], forChild: true),
              if (child.enrolled) AgendaCard(childId: child.id, childName: child.firstName),
              SwissCard(
                index: 3,
                label: tr('CLASES DE HOY · {nombre}', {'nombre': child.firstName.toUpperCase()}),
                actionText: tr('VER HORARIO'),
                onAction: () {
                  ref.read(parentFollowUpTabProvider.notifier).state = 3;
                  onNavigate?.call(1);
                },
                content: schedule.when(
                  loading: () => const SkeletonBox(height: 60),
                  error: (_, __) => Text(tr('No se pudo cargar el horario.'), style: textTheme.bodyLarge),
                  data: (slots) => _TodayList(slots: slots),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.color,
    required this.loading,
    this.onTap,
  });

  final String label;
  final Widget value;
  final Color color;
  final bool loading;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return InkWell(
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Color.alphaBlend(color.withValues(alpha: AppTheme.isDark ? 0.14 : 0.07), AppTheme.pureWhite),
          border: Border.all(color: color.withValues(alpha: 0.22)),
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
            const SizedBox(height: 10),
            loading
                ? const SkeletonBox(width: 56, height: 28)
                : DefaultTextStyle(
                    style: textTheme.displayLarge!.copyWith(fontSize: 28, color: color, letterSpacing: -0.5),
                    child: value,
                  ),
          ],
        ),
      ),
    );
  }
}

class _TodayList extends StatelessWidget {
  const _TodayList({required this.slots});

  final List<ScheduleSlotModel> slots;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final today = DateTime.now().weekday;
    final items = slots.where((s) => s.dayOfWeek == today && !s.isBreak).toList()
      ..sort((a, b) => (TimeUtils.toMinutes(a.startTime) ?? 0).compareTo(TimeUtils.toMinutes(b.startTime) ?? 0));

    if (items.isEmpty) {
      return EmptyLine(
        icon: Icons.event_available_outlined,
        text: tr('No hay clases programadas para hoy.'),
      );
    }

    return Column(
      children: [
        for (final s in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              children: [
                SizedBox(
                  width: 52,
                  child: Text(s.startTime, style: textTheme.labelSmall?.copyWith(fontSize: 11)),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        s.subjectName,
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
                  StatusPill(text: tr('AHORA'), color: AppTheme.swissBlue, soft: AppTheme.surfaceTint),
              ],
            ),
          ),
      ],
    );
  }
}

/// Próxima clase del horario del hijo (hoy si queda alguna, si no el siguiente día con clases).
class _NextClass {
  const _NextClass({required this.slot, required this.dayOffset, required this.inProgress});

  final ScheduleSlotModel slot;
  final int dayOffset; // 0 = hoy
  final bool inProgress;

  @translatable
  static const _days = ['', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO'];

  String get dayLabel {
    if (dayOffset == 0) return tr('HOY');
    if (dayOffset == 1) return tr('MAÑANA');
    return tr(_days[slot.dayOfWeek.clamp(1, 7).toInt()]);
  }

  static _NextClass? find(List<ScheduleSlotModel> slots, [DateTime? now]) {
    final current = now ?? DateTime.now();
    final classes = slots.where((s) => !s.isBreak && s.startTime.isNotEmpty).toList();
    if (classes.isEmpty) return null;
    final nowMin = TimeUtils.nowMinutes(current);

    for (var offset = 0; offset < 7; offset++) {
      final day = ((current.weekday - 1 + offset) % 7) + 1;
      final ofDay = classes.where((s) => s.dayOfWeek == day).toList()
        ..sort((a, b) => (TimeUtils.toMinutes(a.startTime) ?? 0).compareTo(TimeUtils.toMinutes(b.startTime) ?? 0));
      for (final s in ofDay) {
        final start = TimeUtils.toMinutes(s.startTime) ?? 0;
        final end = TimeUtils.toMinutes(s.endTime) ?? start;
        if (offset == 0) {
          if (nowMin < end) {
            return _NextClass(slot: s, dayOffset: 0, inProgress: nowMin >= start);
          }
        } else {
          return _NextClass(slot: s, dayOffset: offset, inProgress: false);
        }
      }
    }
    return null;
  }
}

class _NextClassCard extends StatelessWidget {
  const _NextClassCard({required this.next});

  final _NextClass next;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final slot = next.slot;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.swissBlue,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  next.inProgress ? tr('CLASE EN CURSO') : tr('PRÓXIMA CLASE · {dia}', {'dia': next.dayLabel}),
                  style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.onBlue.withValues(alpha: 0.75)),
                ),
                const SizedBox(height: 6),
                Text(
                  slot.subjectName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleMedium?.copyWith(color: AppTheme.onBlue, fontWeight: FontWeight.w800, fontSize: 17),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    if ((slot.teacherName ?? '').isNotEmpty) tr('Prof. {docente}', {'docente': slot.teacherName}),
                    slot.locationName,
                  ].join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.onBlue.withValues(alpha: 0.85)),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Text(
            slot.startTime,
            style: textTheme.displayLarge?.copyWith(fontSize: 24, color: AppTheme.onBlue, letterSpacing: -0.5),
          ),
        ],
      ),
    );
  }
}

/// Algo que espera respuesta del tutor: lleva a «Avisos».
class _PendingBanner extends StatelessWidget {
  const _PendingBanner({required this.icon, required this.text, required this.onTap});

  final IconData icon;
  final String text;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: Reveal(
          child: InkWell(
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            onTap: onTap,
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppTheme.warningSoft,
                borderRadius: BorderRadius.circular(AppTheme.radiusMd),
              ),
              child: Row(
                children: [
                  Icon(icon, color: AppTheme.warning),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      text,
                      style: Theme.of(context)
                          .textTheme
                          .bodyLarge
                          ?.copyWith(fontSize: 13, color: AppTheme.warning, fontWeight: FontWeight.w600),
                    ),
                  ),
                  Icon(Icons.chevron_right_rounded, color: AppTheme.warning),
                ],
              ),
            ),
          ),
        ),
      );
}
