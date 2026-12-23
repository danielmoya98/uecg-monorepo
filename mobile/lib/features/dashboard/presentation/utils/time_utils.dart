import 'package:uecg_app/core/i18n/app_language.dart';
/// Utilidades de hora para horarios escolares ("HH:mm").
class TimeUtils {
  TimeUtils._();

  /// "08:30" -> 510 (minutos desde medianoche). null si no es válida.
  static int? toMinutes(String? hhmm) {
    if (hhmm == null) return null;
    final parts = hhmm.split(':');
    if (parts.length < 2) return null;
    final h = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    if (h == null || m == null) return null;
    return h * 60 + m;
  }

  static int nowMinutes([DateTime? now]) {
    final t = now ?? DateTime.now();
    return t.hour * 60 + t.minute;
  }

  /// ¿La clase está en curso ahora?
  static bool isNow(String start, String end, [DateTime? now]) {
    final s = toMinutes(start);
    final e = toMinutes(end);
    if (s == null || e == null) return false;
    final current = nowMinutes(now);
    return current >= s && current < e;
  }

  static String greeting([DateTime? now]) {
    final hour = (now ?? DateTime.now()).hour;
    if (hour < 12) return tr('BUENOS DÍAS');
    if (hour < 19) return tr('BUENAS TARDES');
    return tr('BUENAS NOCHES');
  }

  static String shortMonth(int month) => tr(_shortMonths[month - 1]);

  @translatable
  static const List<String> _monthNames = [
    'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
    'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE',
  ];

  @translatable
  static const List<String> _shortMonths = [
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
  ];

  /// "2026-11" -> "NOVIEMBRE"
  static String monthLabel(String yyyyMm) {
    final parts = yyyyMm.split('-');
    if (parts.length < 2) return '';
    final m = int.tryParse(parts[1]);
    if (m == null || m < 1 || m > 12) return '';
    return tr(_monthNames[m - 1]);
  }
}
