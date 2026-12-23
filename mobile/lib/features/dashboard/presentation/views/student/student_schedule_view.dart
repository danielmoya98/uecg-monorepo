import 'package:uecg_app/features/dashboard/presentation/widgets/substitution_tag.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/timetables/presentation/providers/timetables_provider.dart';

/// Horario semanal del estudiante. Datos de `GET /timetables/my-schedule`.
class StudentScheduleView extends ConsumerWidget {
  const StudentScheduleView({super.key});

  @translatable
  static const _days = [
    (id: 1, label: 'LUN'),
    (id: 2, label: 'MAR'),
    (id: 3, label: 'MIE'),
    (id: 4, label: 'JUE'),
    (id: 5, label: 'VIE'),
    (id: 6, label: 'SAB'),
  ];

  /// Lunes de la semana en curso (si hoy es domingo, el de la semana próxima).
  static DateTime _weekStart(DateTime now) {
    final today = DateTime(now.year, now.month, now.day);
    return now.weekday == DateTime.sunday
        ? today.add(const Duration(days: 1))
        : today.subtract(Duration(days: now.weekday - 1));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final selectedDay = ref.watch(selectedScheduleDayProvider);
    final scheduleState = ref.watch(myScheduleProvider);
    final daySlots = ref.watch(filteredDayScheduleProvider);
    final weekMode = ref.watch(scheduleWeekModeProvider);

    final now = DateTime.now();
    final monday = _weekStart(now);
    final saturday = monday.add(const Duration(days: 5));
    final weekLabel =
        '${monday.day} ${TimeUtils.shortMonth(monday.month)} – ${saturday.day} ${TimeUtils.shortMonth(saturday.month)}';
    final isTodaySelected = now.weekday == selectedDay;

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () => ref.read(myScheduleProvider.notifier).refresh(),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          Reveal(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('HORARIO SEMANAL', style: textTheme.labelSmall),
                const SizedBox(height: 6),
                Text('Semana del $weekLabel', style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
              ],
            ),
          ),
          const SizedBox(height: 20),
          Reveal(
            index: 1,
            child: _ModeToggle(
              weekMode: weekMode,
              onChanged: (value) {
                HapticFeedback.selectionClick();
                ref.read(scheduleWeekModeProvider.notifier).state = value;
              },
            ),
          ),
          if (!weekMode) ...[
            const SizedBox(height: 12),
            Reveal(
              index: 2,
              child: _DaySelector(
                monday: monday,
                todayWeekday: now.weekday,
                selectedDay: selectedDay,
                onSelected: (id) {
                  HapticFeedback.selectionClick();
                  ref.read(selectedScheduleDayProvider.notifier).state = id;
                },
              ),
            ),
          ],
          const SizedBox(height: 24),
          scheduleState.when(
            loading: () => const Column(
              children: [
                SkeletonCard(lines: 2),
                SkeletonCard(lines: 2),
                SkeletonCard(lines: 2),
              ],
            ),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, 'No se pudo cargar el horario.'),
              onRetry: () => ref.read(myScheduleProvider.notifier).refresh(),
            ),
            data: (all) => weekMode
                ? ScheduleWeekGrid(slots: all, todayWeekday: now.weekday)
                : AnimatedSwitcher(
                    duration: AppMotion.scaled(context, AppMotion.base),
                    switchInCurve: AppMotion.enter,
                    child: KeyedSubtree(
                      key: ValueKey(selectedDay),
                      child: daySlots.isEmpty
                          ? const AppEmptyState(
                              pose: KunturPose.rest,
                              title: 'SIN CLASES ESTE DÍA',
                              message: 'No hay clases programadas para el día seleccionado.',
                            )
                          : Column(
                              children: [
                                for (var i = 0; i < daySlots.length; i++)
                                  Reveal(
                                    index: i.clamp(0, 8).toInt(),
                                    child: _TimelineRow(
                                      slot: daySlots[i],
                                      isLast: i == daySlots.length - 1,
                                      highlightNow: isTodaySelected,
                                    ),
                                  ),
                              ],
                            ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Selector de día con indicador deslizante
// ─────────────────────────────────────────────────────────────────────────────
class _DaySelector extends StatelessWidget {
  const _DaySelector({
    required this.monday,
    required this.todayWeekday,
    required this.selectedDay,
    required this.onSelected,
  });

  final DateTime monday;
  final int todayWeekday;
  final int selectedDay;
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final days = StudentScheduleView._days;
    final count = days.length;
    final index = (selectedDay - 1).clamp(0, count - 1).toInt();
    final duration = AppMotion.scaled(context, AppMotion.base);

    return Container(
      height: 72,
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
            alignment: Alignment(-1.0 + 2.0 * index / (count - 1), 0),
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
              for (final day in days)
                Expanded(
                  child: Builder(builder: (context) {
                    final selected = day.id == selectedDay;
                    final isToday = day.id == todayWeekday;
                    final date = monday.add(Duration(days: day.id - 1));
                    return Semantics(
                      button: true,
                      selected: selected,
                      label: '${tr(day.label)} ${date.day}',
                      child: InkWell(
                        borderRadius: BorderRadius.circular(AppTheme.radiusMd - 4),
                        onTap: () => onSelected(day.id),
                        // La franja tiene alto fijo: con letra ampliada el día
                        // se reduce en lugar de desbordarse.
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                tr(day.label),
                                style: textTheme.labelSmall?.copyWith(
                                  fontSize: 9.5,
                                  letterSpacing: 1,
                                  color: selected ? AppTheme.onBlue.withValues(alpha: 0.8) : AppTheme.slateGray,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '${date.day}',
                                style: textTheme.titleMedium?.copyWith(
                                  fontSize: 17,
                                  fontWeight: FontWeight.w800,
                                  color: selected ? AppTheme.onBlue : AppTheme.inkBlack,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Container(
                                width: 5,
                                height: 5,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color:
                                      isToday ? (selected ? AppTheme.onBlue : AppTheme.swissBlue) : Colors.transparent,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  }),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Fila de línea de tiempo
// ─────────────────────────────────────────────────────────────────────────────
class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.slot,
    required this.isLast,
    required this.highlightNow,
  });

  final ScheduleSlotModel slot;
  final bool isLast;
  final bool highlightNow;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isNow = highlightNow && !slot.isBreak && TimeUtils.isNow(slot.startTime, slot.endTime);

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 48,
            child: Padding(
              padding: const EdgeInsets.only(top: 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(slot.startTime,
                      style: textTheme.titleMedium?.copyWith(
                        fontSize: 14,
                        color: isNow ? AppTheme.swissBlue : AppTheme.inkBlack,
                      )),
                  Text(slot.endTime, style: textTheme.bodyLarge?.copyWith(fontSize: 11)),
                ],
              ),
            ),
          ),
          SizedBox(
            width: 24,
            child: Column(
              children: [
                const SizedBox(height: 18),
                Container(
                  width: isNow ? 12 : 9,
                  height: isNow ? 12 : 9,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: slot.isBreak ? AppTheme.slateGray.withValues(alpha: 0.4) : AppTheme.swissBlue,
                    boxShadow: isNow
                        ? [BoxShadow(color: AppTheme.swissBlue.withValues(alpha: 0.35), blurRadius: 8, spreadRadius: 3)]
                        : null,
                  ),
                ),
                if (!isLast) Expanded(child: Container(width: 1.5, color: AppTheme.lineGray)),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : 12),
              child: slot.isBreak ? _BreakCard(slot: slot) : _ClassCard(slot: slot, isNow: isNow),
            ),
          ),
        ],
      ),
    );
  }
}

class _ClassCard extends StatelessWidget {
  const _ClassCard({required this.slot, required this.isNow});

  final ScheduleSlotModel slot;
  final bool isNow;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isNow ? AppTheme.swissBlue.withValues(alpha: 0.06) : AppTheme.pureWhite,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: isNow ? AppTheme.swissBlue : AppTheme.lineGray, width: isNow ? 1.5 : 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(slot.subjectName, style: textTheme.titleMedium),
                    SubstitutionTag(slot: slot),
                  ],
                ),
              ),
              if (isNow)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(8)),
                  child: Text(tr('AHORA'),
                      style: textTheme.labelSmall?.copyWith(fontSize: 8, letterSpacing: 1.2, color: AppTheme.onBlue)),
                ),
            ],
          ),
          if (slot.teacherName != null && slot.teacherName!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(tr('Prof. {docente}', {'docente': slot.teacherName}), style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
          ],
          const SizedBox(height: 10),
          Row(
            children: [
              Icon(Icons.place_outlined, size: 15, color: AppTheme.slateGray),
              const SizedBox(width: 4),
              Expanded(
                child: Text(slot.locationName,
                    maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _BreakCard extends StatelessWidget {
  const _BreakCard({required this.slot});

  final ScheduleSlotModel slot;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: AppTheme.surfaceTint, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      child: Row(
        children: [
          Icon(Icons.local_cafe_outlined, size: 18, color: AppTheme.slateGray),
          const SizedBox(width: 10),
          Text(tr('RECREO'), style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Alternar entre vista por día y semana completa
// ─────────────────────────────────────────────────────────────────────────────
class _ModeToggle extends StatelessWidget {
  const _ModeToggle({required this.weekMode, required this.onChanged});

  final bool weekMode;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    Widget option(String label, bool value) {
      final selected = weekMode == value;
      return Expanded(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => onChanged(value),
          child: AnimatedContainer(
            duration: AppMotion.scaled(context, AppMotion.fast),
            curve: AppMotion.enter,
            padding: const EdgeInsets.symmetric(vertical: 10),
            decoration: BoxDecoration(
              color: selected ? AppTheme.swissBlue : Colors.transparent,
              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
            ),
            alignment: Alignment.center,
            child: Text(
              label,
              style: textTheme.labelSmall?.copyWith(
                fontSize: 10.5,
                color: selected ? AppTheme.onBlue : AppTheme.slateGray,
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd - 2),
      ),
      child: Row(children: [option('POR DÍA', false), option('SEMANA COMPLETA', true)]),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Cuadrícula semanal: filas = periodos, columnas = días (scroll horizontal)
// ─────────────────────────────────────────────────────────────────────────────
class ScheduleWeekGrid extends StatelessWidget {
  const ScheduleWeekGrid({super.key, required this.slots, required this.todayWeekday});

  final List<ScheduleSlotModel> slots;
  final int todayWeekday;

  static const double _timeW = 54;
  static const double _cellW = 104;
  static const double _cellH = 64;

  @override
  Widget build(BuildContext context) {
    if (slots.isEmpty) {
      return const AppEmptyState(
        pose: KunturPose.think,
        title: 'SIN HORARIO',
        message: 'Aún no hay clases programadas para tu curso.',
      );
    }

    final textTheme = Theme.of(context).textTheme;
    final days = StudentScheduleView._days;

    // Periodos únicos ordenados por hora de inicio.
    final rowsMap = <String, ScheduleSlotModel>{};
    for (final s in slots) {
      rowsMap.putIfAbsent('${s.startTime}-${s.endTime}', () => s);
    }
    final rows = rowsMap.values.toList()
      ..sort((a, b) => (TimeUtils.toMinutes(a.startTime) ?? 0).compareTo(TimeUtils.toMinutes(b.startTime) ?? 0));

    ScheduleSlotModel? cellFor(ScheduleSlotModel row, int day) {
      for (final s in slots) {
        if (s.dayOfWeek == day && s.startTime == row.startTime && s.endTime == row.endTime) return s;
      }
      return null;
    }

    return Reveal(
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const SizedBox(width: _timeW),
                for (final d in days)
                  Container(
                    width: _cellW,
                    padding: const EdgeInsets.only(bottom: 8),
                    alignment: Alignment.center,
                    child: Text(
                      tr(d.label),
                      style: textTheme.labelSmall?.copyWith(
                        fontSize: 10.5,
                        color: d.id == todayWeekday ? AppTheme.swissBlue : AppTheme.slateGray,
                      ),
                    ),
                  ),
              ],
            ),
            for (final row in rows)
              Row(
                children: [
                  SizedBox(
                    width: _timeW,
                    height: _cellH,
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Text(row.startTime, style: textTheme.labelSmall?.copyWith(fontSize: 10)),
                    ),
                  ),
                  for (final d in days)
                    _GridCell(
                      slot: cellFor(row, d.id),
                      isToday: d.id == todayWeekday,
                      width: _cellW,
                      height: _cellH,
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class _GridCell extends StatelessWidget {
  const _GridCell({required this.slot, required this.isToday, required this.width, required this.height});

  final ScheduleSlotModel? slot;
  final bool isToday;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final s = slot;
    final isBreak = s?.isBreak ?? false;

    return Container(
      width: width,
      height: height,
      padding: const EdgeInsets.all(3),
      child: s == null
          ? const SizedBox.shrink()
          : Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
              decoration: BoxDecoration(
                color: isBreak
                    ? AppTheme.surfaceTint
                    : (isToday ? AppTheme.swissBlue.withValues(alpha: 0.1) : AppTheme.surfaceTint),
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                border: isToday && !isBreak ? Border.all(color: AppTheme.swissBlue.withValues(alpha: 0.35)) : null,
              ),
              alignment: Alignment.centerLeft,
              child: Text(
                isBreak ? tr('RECREO') : s.subjectName,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: textTheme.bodyLarge?.copyWith(
                  fontSize: 11,
                  height: 1.25,
                  fontWeight: isBreak ? FontWeight.w400 : FontWeight.w600,
                  color: isBreak ? AppTheme.slateGray : AppTheme.inkBlack,
                ),
              ),
            ),
    );
  }
}
