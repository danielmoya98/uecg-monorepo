import 'package:uecg_app/core/i18n/app_language.dart';
int _asInt(dynamic value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '') ?? 0;
}

/// Incidencia (falta, atraso o licencia) reciente del estudiante.
class AttendanceIncidentModel {
  final String id;
  final String date; // YYYY-MM-DD
  final String status; // ABSENT | LATE | EXCUSED
  final String? periodName;
  final String? justification;

  const AttendanceIncidentModel({
    required this.id,
    required this.date,
    required this.status,
    this.periodName,
    this.justification,
  });

  String get statusLabel {
    switch (status) {
      case 'ABSENT':
        return tr('Falta');
      case 'LATE':
        return tr('Atraso');
      case 'EXCUSED':
        return tr('Licencia');
      default:
        return status;
    }
  }

  DateTime? get parsedDate => DateTime.tryParse(date);

  factory AttendanceIncidentModel.fromJson(Map<String, dynamic> json) {
    return AttendanceIncidentModel(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      status: json['status']?.toString() ?? '',
      periodName: json['periodName'] as String?,
      justification: json['justification'] as String?,
    );
  }
}

/// Resumen mensual de asistencia (`GET /attendance/my-summary`).
class AttendanceSummaryModel {
  final String month; // YYYY-MM
  final int present;
  final int late;
  final int absent;
  final int excused;
  final int total;
  final int daysRecorded;
  final int daysWithAbsence;
  final int daysWithLate;
  final double? attendanceRate; // 0-100, null si no hay registros
  final List<AttendanceIncidentModel> recentIncidents;

  /// Días de clase seguidos sin faltar, y la mejor racha de la gestión.
  /// Cero en meses anteriores o con una API que no la envía.
  final int streak;
  final int bestStreak;

  const AttendanceSummaryModel({
    required this.month,
    required this.present,
    required this.late,
    required this.absent,
    required this.excused,
    required this.total,
    required this.daysRecorded,
    required this.daysWithAbsence,
    required this.daysWithLate,
    required this.attendanceRate,
    required this.recentIncidents,
    this.streak = 0,
    this.bestStreak = 0,
  });

  bool get hasRecords => total > 0;

  factory AttendanceSummaryModel.fromJson(Map<String, dynamic> json) {
    final totals = json['totals'] is Map
        ? Map<String, dynamic>.from(json['totals'] as Map)
        : <String, dynamic>{};
    final days = json['days'] is Map
        ? Map<String, dynamic>.from(json['days'] as Map)
        : <String, dynamic>{};
    final streak = json['streak'] is Map ? json['streak'] as Map : const {};
    final rawIncidents = json['recentIncidents'] is List
        ? json['recentIncidents'] as List<dynamic>
        : const <dynamic>[];

    return AttendanceSummaryModel(
      month: json['month']?.toString() ?? '',
      present: _asInt(totals['present']),
      late: _asInt(totals['late']),
      absent: _asInt(totals['absent']),
      excused: _asInt(totals['excused']),
      total: _asInt(totals['total']),
      daysRecorded: _asInt(days['recorded']),
      daysWithAbsence: _asInt(days['withAbsence']),
      daysWithLate: _asInt(days['withLate']),
      attendanceRate: (json['attendanceRate'] as num?)?.toDouble(),
      recentIncidents: rawIncidents
          .whereType<Map>()
          .map((e) => AttendanceIncidentModel.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
      streak: _asInt(streak['current']),
      bestStreak: _asInt(streak['best']),
    );
  }
}
