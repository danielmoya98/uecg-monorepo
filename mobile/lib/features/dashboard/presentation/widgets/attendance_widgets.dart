import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/animated_counter.dart';
import 'package:uecg_app/core/widgets/score_ring.dart';
import 'package:uecg_app/features/dashboard/data/models/attendance_summary_model.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';

/// Widgets de asistencia compartidos por los roles estudiante y tutor.
class AttendanceMonthSelector extends StatelessWidget {
  const AttendanceMonthSelector({super.key, 
    required this.label,
    required this.canGoBack,
    required this.canGoForward,
    required this.onBack,
    required this.onForward,
  });

  final String label;
  final bool canGoBack;
  final bool canGoForward;
  final VoidCallback onBack;
  final VoidCallback onForward;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      ),
      child: Row(
        children: [
          IconButton(
            tooltip: tr('Mes anterior'),
            visualDensity: VisualDensity.compact,
            onPressed: canGoBack ? onBack : null,
            icon: const Icon(Icons.chevron_left_rounded),
            color: AppTheme.swissBlue,
          ),
          Expanded(
            child: AnimatedSwitcher(
              duration: AppMotion.fast,
              child: Text(
                label,
                key: ValueKey(label),
                textAlign: TextAlign.center,
                style: textTheme.labelSmall?.copyWith(
                  fontSize: 12,
                  letterSpacing: 1.2,
                  color: AppTheme.swissBlue,
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: tr('Mes siguiente'),
            visualDensity: VisualDensity.compact,
            onPressed: canGoForward ? onForward : null,
            icon: const Icon(Icons.chevron_right_rounded),
            color: AppTheme.swissBlue,
          ),
        ],
      ),
    );
  }
}

/// Racha de asistencia. Tras una falta solo queda la mejor del año, sin reproche.
class AttendanceStreakLine extends StatelessWidget {
  const AttendanceStreakLine({super.key, required this.summary, this.margin = const EdgeInsets.only(bottom: 14)});

  final AttendanceSummaryModel summary;
  final EdgeInsets margin;

  @override
  Widget build(BuildContext context) {
    final current = summary.streak;
    final best = summary.bestStreak;
    if (best == 0) return const SizedBox.shrink();
    final textTheme = Theme.of(context).textTheme;
    String days(int n) => n == 1 ? tr('1 día') : tr('{cantidad} días', {'cantidad': n});
    final title = current == 0
        ? tr('Mejor racha del año: {dias}', {'dias': days(best)})
        : current == 1
            ? tr('1 día sin faltar')
            : tr('{dias} días seguidos sin faltar', {'dias': current});
    final detail = current == 0
        ? null
        : best > current
            ? tr('Mejor racha del año: {dias}', {'dias': days(best)})
            : current > 1
                ? tr('Es la mejor racha del año')
                : null;
    return Container(
      width: double.infinity,
      margin: margin,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: current > 0 ? AppTheme.successSoft : AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      ),
      child: Row(
        children: [
          Icon(
            Icons.local_fire_department_rounded,
            size: 22,
            color: current > 0 ? AppTheme.success : AppTheme.slateGray,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: textTheme.titleMedium?.copyWith(fontSize: 14, fontWeight: FontWeight.w700)),
                if (detail != null) Text(detail, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class AttendanceSummaryBody extends StatelessWidget {
  const AttendanceSummaryBody({
    super.key,
    required this.summary,
    required this.isCurrent,
    this.onJustify,
  });

  final AttendanceSummaryModel summary;
  final bool isCurrent;

  /// Si se informa, las faltas y atrasos muestran el botón "JUSTIFICAR".
  final ValueChanged<AttendanceIncidentModel>? onJustify;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    if (!summary.hasRecords) {
      return Column(
        children: [
          AttendanceStreakLine(summary: summary),
          EmptyLine(
            icon: Icons.event_available_outlined,
            text: isCurrent
                ? tr('Aún no hay registros de asistencia este mes.')
                : tr('No hay registros de asistencia en este mes.'),
          ),
        ],
      );
    }
    final rate = summary.attendanceRate ?? 0;
    final days = summary.daysWithAbsence;
    final absences = switch ((days, isCurrent)) {
      (0, true) => tr('Sin días con falta este mes. ¡Sigue así!'),
      (0, false) => tr('Sin días con falta en este mes.'),
      (1, true) => tr('1 día con falta este mes.'),
      (1, false) => tr('1 día con falta en este mes.'),
      (_, true) => tr('{dias} días con falta este mes.', {'dias': days}),
      (_, false) => tr('{dias} días con falta en este mes.', {'dias': days}),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AttendanceStreakLine(summary: summary),
        Row(
          children: [
            ScoreRing(
              value: rate,
              size: 96,
              strokeWidth: 8,
              color: rate >= 80 ? AppTheme.success : AppTheme.warning,
              child: AnimatedCounter(
                value: rate,
                decimals: 0,
                suffix: '%',
                style: textTheme.displayLarge?.copyWith(fontSize: 22, letterSpacing: -0.5),
              ),
            ),
            const SizedBox(width: 20),
            Expanded(
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  CountChip(label: tr('PRESENTES'), value: summary.present, color: AppTheme.success, soft: AppTheme.successSoft),
                  CountChip(label: tr('ATRASOS'), value: summary.late, color: AppTheme.warning, soft: AppTheme.warningSoft),
                  CountChip(label: tr('FALTAS'), value: summary.absent, color: AppTheme.danger, soft: AppTheme.dangerSoft),
                  CountChip(label: tr('LICENCIAS'), value: summary.excused, color: AppTheme.swissBlue, soft: AppTheme.surfaceTint),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Text(
          absences,
          style: textTheme.bodyLarge?.copyWith(fontSize: 13),
        ),
        if (summary.recentIncidents.isNotEmpty) ...[
          const SizedBox(height: 16),
          const Divider(height: 1),
          const SizedBox(height: 12),
          for (final incident in summary.recentIncidents.take(6))
            IncidentRow(incident: incident, onJustify: onJustify),
        ],
      ],
    );
  }
}

class CountChip extends StatelessWidget {
  const CountChip({super.key, 
    required this.label,
    required this.value,
    required this.color,
    required this.soft,
  });

  final String label;
  final int value;
  final Color color;
  final Color soft;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      width: 72,
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
      decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Column(
        children: [
          Text('$value', style: textTheme.titleMedium?.copyWith(fontSize: 18, color: color, fontWeight: FontWeight.w800)),
          const SizedBox(height: 2),
          Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 7.5, letterSpacing: 0.8, color: color)),
        ],
      ),
    );
  }
}

class IncidentRow extends StatelessWidget {
  const IncidentRow({super.key, required this.incident, this.onJustify});

  final AttendanceIncidentModel incident;
  final ValueChanged<AttendanceIncidentModel>? onJustify;

  bool get _canJustify =>
      onJustify != null && (incident.status == 'ABSENT' || incident.status == 'LATE');

  Color get _color {
    switch (incident.status) {
      case 'ABSENT':
        return AppTheme.danger;
      case 'LATE':
        return AppTheme.warning;
      default:
        return AppTheme.swissBlue;
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final date = incident.parsedDate;
    final dateLabel = date == null
        ? incident.date
        : '${date.day} ${TimeUtils.shortMonth(date.month)}';

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          Container(width: 8, height: 8, decoration: BoxDecoration(color: _color, shape: BoxShape.circle)),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              '$dateLabel · ${incident.periodName ?? tr('Periodo')}',
              style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.inkBlack),
            ),
          ),
          const SizedBox(width: 6),
          // Con letra grande o textos largos, el estado y el botón quedan uno debajo del otro.
          Flexible(
            child: Wrap(
              alignment: WrapAlignment.end,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 6,
              children: [
                Text(incident.statusLabel, style: textTheme.labelSmall?.copyWith(fontSize: 10, color: _color)),
                if (_canJustify)
                  InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () => onJustify!(incident),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                      child: Text(tr('JUSTIFICAR'),
                          style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.swissBlue)),
                    ),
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
// Piezas compartidas
// ─────────────────────────────────────────────────────────────────────────────
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.text, required this.color, required this.soft});

  final String text;
  final Color color;
  final Color soft;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(20)),
      child: Text(
        text,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(fontSize: 9.5, letterSpacing: 1.2, color: color),
      ),
    );
  }
}

class EmptyLine extends StatelessWidget {
  const EmptyLine({super.key, required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 22, color: AppTheme.swissBlue.withValues(alpha: 0.6)),
        const SizedBox(width: 12),
        Expanded(
          child: Text(text, style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 14, height: 1.4)),
        ),
      ],
    );
  }
}
