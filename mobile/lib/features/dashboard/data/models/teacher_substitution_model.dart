import 'package:uecg_app/core/utils/grade_formatter.dart';

/// Suplencia vista por un docente: una que cubre o una de sus materias.
class TeacherSubstitutionModel {
  const TeacherSubstitutionModel({
    required this.id,
    required this.status,
    required this.startDate,
    required this.endDate,
    required this.subjectName,
    required this.course,
    required this.originalTeacherId,
    required this.originalTeacherName,
    required this.substituteTeacherId,
    required this.substituteTeacherName,
    this.reason,
  });

  final String id;

  /// ACTIVE | COMPLETED | CANCELLED
  final String status;
  final DateTime startDate;
  final DateTime endDate;
  final String subjectName;
  final String course;
  final String originalTeacherId;
  final String originalTeacherName;
  final String substituteTeacherId;
  final String substituteTeacherName;
  final String? reason;

  static DateTime _date(dynamic v) {
    final d = DateTime.tryParse(v?.toString() ?? '')?.toUtc() ?? DateTime.now().toUtc();
    // @db.Date llega como medianoche UTC: se usa el día calendario.
    return DateTime(d.year, d.month, d.day);
  }

  factory TeacherSubstitutionModel.fromJson(Map<String, dynamic> j) {
    final ta = (j['teacherAssignment'] as Map?) ?? const {};
    final classroom = (ta['classroom'] as Map?) ?? const {};
    final grade = GradeFormatter.format(classroom['grade']?.toString());
    final section = classroom['section']?.toString() ?? '';
    final level = classroom['level']?.toString() == 'SECUNDARIA' ? 'Sec.' : 'Prim.';
    final original = (j['originalTeacher'] as Map?) ?? const {};
    final substitute = (j['substituteTeacher'] as Map?) ?? const {};
    return TeacherSubstitutionModel(
      id: j['id']?.toString() ?? '',
      status: j['status']?.toString() ?? 'ACTIVE',
      startDate: _date(j['startDate']),
      endDate: _date(j['endDate']),
      subjectName: (ta['subject'] as Map?)?['name']?.toString() ?? 'Materia',
      course: [grade, if (section.isNotEmpty) '"$section"', level].where((x) => x.isNotEmpty).join(' '),
      originalTeacherId: j['originalTeacherId']?.toString() ?? original['id']?.toString() ?? '',
      originalTeacherName: original['fullName']?.toString() ?? 'Titular',
      substituteTeacherId: j['substituteTeacherId']?.toString() ?? substitute['id']?.toString() ?? '',
      substituteTeacherName: substitute['fullName']?.toString() ?? 'Suplente',
      reason: j['reason']?.toString(),
    );
  }

  /// El docente en sesión es quien cubre.
  bool coveredBy(String? userId) => userId != null && substituteTeacherId == userId;

  bool isCurrent(DateTime now) {
    final today = DateTime(now.year, now.month, now.day);
    return status == 'ACTIVE' && !today.isBefore(startDate) && !today.isAfter(endDate);
  }

  bool isUpcoming(DateTime now) =>
      status == 'ACTIVE' && DateTime(now.year, now.month, now.day).isBefore(startDate);

  String get rangeLabel {
    String d(DateTime x) => '${x.day.toString().padLeft(2, '0')}/${x.month.toString().padLeft(2, '0')}';
    return startDate == endDate ? d(startDate) : '${d(startDate)} – ${d(endDate)}';
  }
}
