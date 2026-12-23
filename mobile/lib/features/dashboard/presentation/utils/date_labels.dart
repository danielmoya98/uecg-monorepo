import 'time_utils.dart';

/// «20 DIC 2026».
String dateLabel(DateTime? d) =>
    d == null ? '' : '${d.day} ${TimeUtils.shortMonths[d.month - 1].toUpperCase()} ${d.year}';

/// «Hoy», «Mañana» o «lun 15 mar».
String dayLabel(DateTime d, {DateTime? now}) {
  final today = now ?? DateTime.now();
  // En UTC para que un cambio de hora no altere la resta.
  final days = DateTime.utc(d.year, d.month, d.day).difference(DateTime.utc(today.year, today.month, today.day)).inDays;
  if (days == 0) return 'Hoy';
  if (days == 1) return 'Mañana';
  const week = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
  return '${week[d.weekday - 1]} ${d.day} ${TimeUtils.shortMonths[d.month - 1]}';
}

/// «Hoy, 18:05» o «lun 15 mar, 18:05».
String dayTimeLabel(DateTime d) =>
    '${dayLabel(d)}, ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

/// «20 DIC 2026, 18:05».
String momentLabel(DateTime? d) => d == null
    ? ''
    : '${dateLabel(d)}, ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
