import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/views/student/student_schedule_view.dart';

/// Horario semanal del hijo y próximos feriados.
class ParentSchedulePanel extends ConsumerWidget {
  const ParentSchedulePanel({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final schedule = ref.watch(childScheduleProvider(childId));
    final holidays = ref.watch(holidaysProvider);

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(childScheduleProvider(childId));
        ref.invalidate(holidaysProvider);
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          Text(tr('HORARIO SEMANAL'), style: textTheme.labelSmall),
          const SizedBox(height: 14),
          schedule.when(
            loading: () => const Column(children: [SkeletonCard(lines: 2), SkeletonCard(lines: 2)]),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, tr('No se pudo cargar el horario.')),
              onRetry: () => ref.invalidate(childScheduleProvider(childId)),
            ),
            data: (slots) => ScheduleWeekGrid(slots: slots, todayWeekday: DateTime.now().weekday),
          ),
          const SizedBox(height: 28),
          Text(tr('PRÓXIMOS FERIADOS'), style: textTheme.labelSmall),
          const SizedBox(height: 12),
          holidays.when(
            loading: () => const SkeletonCard(lines: 2),
            error: (_, __) => const SizedBox.shrink(),
            data: (items) {
              final today = DateTime.now();
              final start = DateTime(today.year, today.month, today.day);
              final upcoming = items.where((h) => !h.date.isBefore(start)).take(6).toList();
              if (upcoming.isEmpty) {
                return AppEmptyState(
                  pose: KunturPose.rest,
                  title: tr('SIN FERIADOS PRÓXIMOS'),
                  message: tr('No hay días no lectivos registrados por delante.'),
                );
              }
              return Column(
                children: [
                  for (var i = 0; i < upcoming.length; i++)
                    Reveal(
                      index: i,
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                          border: Border.all(color: AppTheme.lineGray),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 48,
                              padding: const EdgeInsets.symmetric(vertical: 6),
                              decoration: BoxDecoration(
                                color: AppTheme.surfaceTint,
                                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                              ),
                              child: Column(
                                children: [
                                  Text('${upcoming[i].date.day}',
                                      style: textTheme.displayLarge?.copyWith(fontSize: 20)),
                                  Text(TimeUtils.shortMonth(upcoming[i].date.month).toUpperCase(),
                                      style: textTheme.labelSmall?.copyWith(fontSize: 9)),
                                ],
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Text(upcoming[i].name,
                                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
