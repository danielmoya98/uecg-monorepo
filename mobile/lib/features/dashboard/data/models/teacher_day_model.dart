import '../../../../core/utils/grade_formatter.dart';
import 'attendance_block_model.dart';

int _int(Object? v) => (v as num?)?.toInt() ?? 0;
List<Map<String, dynamic>> _maps(Object? v) =>
    [for (final m in (v is List ? v : const []).whereType<Map>()) Map<String, dynamic>.from(m)];
String _course(Object? c) => c is Map
    ? '${GradeFormatter.format(c['grade']?.toString() ?? '')} "${c['section'] ?? ''}" · ${c['level'] ?? ''}'
    : '';

/// Clase del día (periodos seguidos de la misma materia) y su asistencia.
class TeacherDayClass {
  final AttendanceDailyBlockModel block;
  final String? room;

  /// null: sin conexión no se sabe si ya se pasó lista.
  final bool? taken;

  const TeacherDayClass({required this.block, this.room, this.taken});

  factory TeacherDayClass.fromJson(Map<String, dynamic> json) => TeacherDayClass(
        block: AttendanceDailyBlockModel.fromJson(json),
        room: json['room']?.toString(),
        taken: json['attendance'] == 'TAKEN',
      );
}

class PendingGradeItem {
  final String assignmentId;
  final String subject;
  final String course;
  final int missing;
  final int total;
  final int drafts;
  final bool overdue;

  const PendingGradeItem({
    required this.assignmentId,
    required this.subject,
    required this.course,
    required this.missing,
    required this.total,
    required this.drafts,
    required this.overdue,
  });

  factory PendingGradeItem.fromJson(Map<String, dynamic> json) => PendingGradeItem(
        assignmentId: json['assignmentId']?.toString() ?? '',
        subject: json['subject']?.toString() ?? '',
        course: _course(json['classroom']),
        missing: _int(json['missing']),
        total: _int(json['total']),
        drafts: _int(json['drafts']),
        overdue: json['overdue'] == true,
      );
}

/// Clase de un día anterior en la que nadie pasó lista.
class MissedClass {
  final DateTime date;
  final String startTime;
  final String subject;
  final String course;

  const MissedClass({required this.date, required this.startTime, required this.subject, required this.course});

  factory MissedClass.fromJson(Map<String, dynamic> json) => MissedClass(
        date: DateTime.tryParse(json['date']?.toString() ?? '') ?? DateTime(2000),
        startTime: json['startTime']?.toString() ?? '',
        subject: json['subject']?.toString() ?? '',
        course: _course(json['classroom']),
      );
}

/// «Mi día» del docente (`GET /dashboard/teacher/day`).
class TeacherDay {
  final String? noClassesToday;
  final List<TeacherDayClass> classes;

  /// Primera clase de otro día, cuando hoy ya no queda ninguna.
  final AttendanceDailyBlockModel? next;
  final DateTime? nextDate;
  final List<MissedClass> missed;
  final List<PendingGradeItem> pendingGrades;
  final int atRisk;
  final int atRiskUrgent;

  /// Solo el horario guardado en el teléfono: no se conocen los pendientes.
  final bool offline;

  const TeacherDay({
    this.noClassesToday,
    this.classes = const [],
    this.next,
    this.nextDate,
    this.missed = const [],
    this.pendingGrades = const [],
    this.atRisk = 0,
    this.atRiskUrgent = 0,
    this.offline = false,
  });

  factory TeacherDay.fromJson(Map<String, dynamic> json) {
    final next = json['next'];
    final risk = json['atRisk'] is Map ? json['atRisk'] as Map : const {};
    return TeacherDay(
      noClassesToday: json['noClassesToday']?.toString(),
      classes: _maps(json['classes']).map(TeacherDayClass.fromJson).toList(),
      next: next is Map ? AttendanceDailyBlockModel.fromJson(Map<String, dynamic>.from(next)) : null,
      nextDate: next is Map ? DateTime.tryParse(next['date']?.toString() ?? '') : null,
      missed: _maps(json['missedAttendance']).map(MissedClass.fromJson).toList(),
      pendingGrades: _maps(json['pendingGrades']).map(PendingGradeItem.fromJson).toList(),
      atRisk: _int(risk['total']),
      atRiskUrgent: _int(risk['urgent']),
    );
  }

  factory TeacherDay.fromSavedSchedule(List<AttendanceDailyBlockModel> blocks) =>
      TeacherDay(classes: [for (final b in blocks) TeacherDayClass(block: b)], offline: true);
}
