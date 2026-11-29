import '../../dashboard/presentation/utils/time_utils.dart';
import '../../dashboard/data/models/schedule_slot_model.dart';
import 'school_route_models.dart';

/// Último tiempo de viaje calculado, guardado en el teléfono para que el
/// inicio pueda sugerir la hora de salida sin volver a pedir la ubicación.
class TravelEstimate {
  const TravelEstimate({required this.mode, required this.seconds, required this.savedAt});

  final TravelMode mode;
  final int seconds;
  final DateTime savedAt;

  Map<String, dynamic> toJson() => {'mode': mode.name, 'seconds': seconds, 'savedAt': savedAt.toIso8601String()};

  static TravelEstimate? fromJson(Map<String, dynamic> j) {
    final mode = TravelMode.values.where((m) => m.name == j['mode']).firstOrNull;
    final seconds = (j['seconds'] as num?)?.toInt();
    final savedAt = DateTime.tryParse(j['savedAt']?.toString() ?? '');
    if (mode == null || seconds == null || savedAt == null) return null;
    return TravelEstimate(mode: mode, seconds: seconds, savedAt: savedAt);
  }
}

enum DepartureStatus {
  /// Todavía hay tiempo: salir a [DeparturePlan.leaveAt].
  onTime,

  /// Ya pasó la hora sugerida pero la clase aún no empieza.
  leaveNow,
}

/// Cuándo salir para llegar a la primera clase de hoy.
class DeparturePlan {
  const DeparturePlan({required this.firstClass, required this.leaveAt, required this.status, required this.subject});

  final DateTime firstClass;
  final DateTime leaveAt;
  final DepartureStatus status;
  final String subject;

  /// Margen para entrar, saludar en portería y llegar al aula.
  static const margin = Duration(minutes: 5);

  /// Primera clase (no recreo) de hoy que todavía no empezó, o `null`.
  static (DateTime, String)? firstClassToday(List<ScheduleSlotModel> slots, DateTime now) {
    DateTime? best;
    String subject = '';
    for (final s in slots) {
      if (s.isBreak || s.dayOfWeek != now.weekday) continue;
      final min = TimeUtils.toMinutes(s.startTime);
      if (min == null) continue;
      final start = DateTime(now.year, now.month, now.day, min ~/ 60, min % 60);
      if (best == null || start.isBefore(best)) {
        best = start;
        subject = s.subjectName;
      }
    }
    if (best == null || !best.isAfter(now)) return null;
    return (best, subject);
  }

  static DeparturePlan? compute({
    required List<ScheduleSlotModel> slots,
    required int travelSeconds,
    required DateTime now,
  }) {
    final first = firstClassToday(slots, now);
    if (first == null) return null;
    final (start, subject) = first;
    final leaveAt = start.subtract(Duration(seconds: travelSeconds) + margin);
    return DeparturePlan(
      firstClass: start,
      leaveAt: leaveAt,
      status: now.isBefore(leaveAt) ? DepartureStatus.onTime : DepartureStatus.leaveNow,
      subject: subject,
    );
  }
}

String hhmm(DateTime t) => '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
