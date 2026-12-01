/// Panel del docente según la gestión (GET /dashboard/teacher).
///
/// En vacaciones (la gestión activa aún no empezó o ya terminó) no hay agenda
/// ni asistencia: se muestra el resultado de la última gestión cerrada, cuándo
/// empieza la que viene y la carga ya asignada.
class TeacherDashboardStats {
  final bool isVacation;
  final int? upcomingYear;
  final DateTime? upcomingStart;
  final List<TeacherLoadItem> nextYearLoad;
  final TeacherYearSummary? yearSummary;

  const TeacherDashboardStats({
    required this.isVacation,
    this.upcomingYear,
    this.upcomingStart,
    this.nextYearLoad = const [],
    this.yearSummary,
  });

  factory TeacherDashboardStats.fromJson(Map<String, dynamic> json) {
    final up = json['upcomingYear'];
    final summary = json['yearSummary'];
    return TeacherDashboardStats(
      isVacation: json['mode'] == 'VACATION',
      upcomingYear: up is Map ? (up['year'] as num?)?.toInt() : null,
      upcomingStart: up is Map ? DateTime.tryParse('${up['startDate']}')?.toUtc() : null,
      nextYearLoad: [
        for (final l in (json['nextYearLoad'] as List? ?? const []))
          if (l is Map) TeacherLoadItem.fromJson(Map<String, dynamic>.from(l)),
      ],
      yearSummary: summary is Map ? TeacherYearSummary.fromJson(Map<String, dynamic>.from(summary)) : null,
    );
  }
}

class TeacherLoadItem {
  final String subject;
  final String grade;
  final String section;

  const TeacherLoadItem({required this.subject, required this.grade, required this.section});

  factory TeacherLoadItem.fromJson(Map<String, dynamic> j) => TeacherLoadItem(
        subject: '${j['subject'] ?? ''}',
        grade: '${j['grade'] ?? ''}',
        section: '${j['section'] ?? ''}',
      );
}

class TeacherCourseResult {
  final String subject;
  final String grade;
  final String section;
  final int students;
  final int? average;
  final int approved;
  final int failed;

  const TeacherCourseResult({
    required this.subject,
    required this.grade,
    required this.section,
    required this.students,
    required this.average,
    required this.approved,
    required this.failed,
  });

  factory TeacherCourseResult.fromJson(Map<String, dynamic> j) => TeacherCourseResult(
        subject: '${j['subject'] ?? ''}',
        grade: '${j['grade'] ?? ''}',
        section: '${j['section'] ?? ''}',
        students: (j['students'] as num?)?.toInt() ?? 0,
        average: (j['average'] as num?)?.toInt(),
        approved: (j['approved'] as num?)?.toInt() ?? 0,
        failed: (j['failed'] as num?)?.toInt() ?? 0,
      );
}

class TeacherYearSummary {
  final int year;
  final int studentsCount;
  final int promoted;
  final int retained;
  final int graduated;
  final int absences;
  final double? attendanceRate;
  final List<TeacherCourseResult> courses;

  const TeacherYearSummary({
    required this.year,
    required this.studentsCount,
    required this.promoted,
    required this.retained,
    required this.graduated,
    required this.absences,
    required this.attendanceRate,
    required this.courses,
  });

  factory TeacherYearSummary.fromJson(Map<String, dynamic> j) {
    final o = Map<String, dynamic>.from(j['outcomes'] as Map? ?? const {});
    final a = Map<String, dynamic>.from(j['attendance'] as Map? ?? const {});
    int n(Object? v) => (v as num?)?.toInt() ?? 0;
    return TeacherYearSummary(
      year: n((j['year'] as Map?)?['year']),
      studentsCount: n(j['studentsCount']),
      promoted: n(o['promoted']),
      retained: n(o['retained']),
      graduated: n(o['graduated']),
      absences: n(a['absent']),
      attendanceRate: (a['rate'] as num?)?.toDouble(),
      courses: [
        for (final c in (j['courses'] as List? ?? const []))
          if (c is Map) TeacherCourseResult.fromJson(Map<String, dynamic>.from(c)),
      ],
    );
  }
}
