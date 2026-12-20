import 'time_utils.dart';

/// «20 DIC 2026».
String dateLabel(DateTime? d) =>
    d == null ? '' : '${d.day} ${TimeUtils.shortMonths[d.month - 1].toUpperCase()} ${d.year}';

/// «20 DIC 2026, 18:05».
String momentLabel(DateTime? d) => d == null
    ? ''
    : '${dateLabel(d)}, ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
