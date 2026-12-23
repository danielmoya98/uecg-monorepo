import 'time_utils.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// «20 DIC 2026».
String dateLabel(DateTime? d) =>
    d == null ? '' : '${d.day} ${TimeUtils.shortMonth(d.month).toUpperCase()} ${d.year}';

@translatable
const _week = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

/// «Hoy», «Mañana» o «lun 15 mar».
String dayLabel(DateTime d, {DateTime? now}) {
  final today = now ?? DateTime.now();
  // En UTC para que un cambio de hora no altere la resta.
  final days = DateTime.utc(d.year, d.month, d.day).difference(DateTime.utc(today.year, today.month, today.day)).inDays;
  if (days == 0) return tr('Hoy');
  if (days == 1) return tr('Mañana');
  return '${tr(_week[d.weekday - 1])} ${d.day} ${TimeUtils.shortMonth(d.month)}';
}

/// «Hoy, 18:05» o «lun 15 mar, 18:05».
String dayTimeLabel(DateTime d) =>
    '${dayLabel(d)}, ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

/// «20 DIC 2026, 18:05».
String momentLabel(DateTime? d) => d == null
    ? ''
    : '${dateLabel(d)}, ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
