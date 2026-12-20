import '../../../../core/utils/grade_formatter.dart';

int _int(Object? v) => v is num ? v.round() : 0;
int? _score(Object? v) => v is num ? v.round() : null;
List<Map<String, dynamic>> _maps(Object? v) =>
    v is List ? v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : const [];

/// Curso que el docente asesora en la gestión activa (lo asigna Dirección).
class AdvisedCourse {
  final String id;
  final String grade;
  final String section;
  final String level;
  final int students;

  const AdvisedCourse({
    required this.id,
    required this.grade,
    required this.section,
    required this.level,
    required this.students,
  });

  factory AdvisedCourse.fromJson(Map<String, dynamic> json) => AdvisedCourse(
        id: json['id'].toString(),
        grade: json['grade']?.toString() ?? '',
        section: json['section']?.toString() ?? '',
        level: json['level']?.toString() ?? '',
        students: _int(json['students']),
      );

  String get displayName => '${GradeFormatter.format(grade)} "$section" · $level';
}

/// Alerta temprana del estudiante, con las mismas reglas que ve Dirección.
class StudentAlert {
  final bool urgent;
  final bool attended;
  final List<({String text, String details})> reasons;

  const StudentAlert({required this.urgent, required this.attended, required this.reasons});

  static StudentAlert? fromJson(Object? json) {
    if (json is! Map) return null;
    final reasons = json['reasons'] is List ? json['reasons'] as List : const [];
    return StudentAlert(
      urgent: json['level'] == 'URGENT',
      attended: json['attended'] == true,
      // La lista trae solo la frase; el detalle del estudiante, también materias o fechas.
      reasons: [
        for (final r in reasons)
          if (r is Map)
            (
              text: r['text']?.toString() ?? '',
              details: (r['details'] is List ? r['details'] as List : const []).join(' · '),
            )
          else
            (text: r.toString(), details: ''),
      ],
    );
  }
}

/// Estudiante del curso asesorado, con su resumen.
class AdvisedStudent {
  final String enrollmentId;
  final String fullName;
  final int? average;
  final int failing;
  final int absences;
  final int lates;
  final int faults;
  final StudentAlert? alert;

  const AdvisedStudent({
    required this.enrollmentId,
    required this.fullName,
    this.average,
    this.failing = 0,
    this.absences = 0,
    this.lates = 0,
    this.faults = 0,
    this.alert,
  });

  factory AdvisedStudent.fromJson(Map<String, dynamic> json) => AdvisedStudent(
        enrollmentId: json['enrollmentId'].toString(),
        fullName: json['fullName']?.toString() ?? '',
        average: _score(json['average']),
        failing: _int(json['failing']),
        absences: _int(json['absences']),
        lates: _int(json['lates']),
        faults: _int(json['faults']),
        alert: StudentAlert.fromJson(json['alert']),
      );
}

class AdvisedCourseOverview {
  /// Inicial se evalúa sin notas numéricas.
  final bool graded;

  /// Trimestre del promedio.
  final int? trimester;
  final List<AdvisedStudent> students;

  const AdvisedCourseOverview({required this.graded, this.trimester, required this.students});

  factory AdvisedCourseOverview.fromJson(Map<String, dynamic> json) => AdvisedCourseOverview(
        graded: json['graded'] != false,
        trimester: _score(json['trimester']),
        students: _maps(json['students']).map(AdvisedStudent.fromJson).toList(),
      );

  int get withAlert => students.where((s) => s.alert != null).length;
}

class AdvisedStudentDetail {
  final bool graded;
  final List<({String subject, String teacher, List<int?> scores})> subjects;
  final int absences;
  final int lates;
  final int excused;

  /// Días con novedad, del más reciente al más antiguo.
  final List<({DateTime? day, String label})> days;
  final List<({String title, String description, String fault, DateTime? date, String? sanction})> conduct;
  final StudentAlert? alert;
  final List<({String note, String author, DateTime? date})> notes;

  const AdvisedStudentDetail({
    required this.graded,
    required this.subjects,
    required this.absences,
    required this.lates,
    required this.excused,
    required this.days,
    required this.conduct,
    required this.alert,
    required this.notes,
  });

  static const _dayLabels = {
    'LATE': 'Atraso',
    'ABSENT': 'Falta',
    'PARTIAL': 'Faltó a algunas clases',
    'ESCAPE': 'Llegó y luego faltó a clases',
    'EXCUSED': 'Con licencia',
  };
  static const _faultLabels = {'LEVE': 'LEVE', 'GRAVE': 'GRAVE', 'MUY_GRAVE': 'MUY GRAVE'};

  factory AdvisedStudentDetail.fromJson(Map<String, dynamic> json) {
    final attendance = json['attendance'] is Map ? json['attendance'] as Map : const {};
    final totals = attendance['totals'] is Map ? attendance['totals'] as Map : const {};
    return AdvisedStudentDetail(
      graded: json['graded'] != false,
      subjects: [
        for (final s in _maps(json['subjects']))
          (
            subject: s['subject']?.toString() ?? '',
            teacher: s['teacher']?.toString() ?? '',
            scores: [for (final v in s['scores'] is List ? s['scores'] as List : const []) _score(v)],
          ),
      ],
      absences: _int(totals['ABSENT']),
      lates: _int(totals['LATE']),
      excused: _int(totals['EXCUSED']),
      days: [
        for (final d in _maps(attendance['days']))
          (
            // Fecha de calendario: sin hora ni zona.
            day: DateTime.tryParse(d['day']?.toString() ?? ''),
            label: _dayLabels[d['status']] ?? '',
          ),
      ],
      conduct: [
        for (final c in _maps(json['conduct']))
          (
            title: c['title']?.toString() ?? '',
            description: c['description']?.toString() ?? '',
            fault: _faultLabels[c['faultType']] ?? '',
            date: DateTime.tryParse(c['incidentDate']?.toString() ?? '')?.toLocal(),
            sanction: c['sanction']?.toString(),
          ),
      ],
      alert: StudentAlert.fromJson(json['alert']),
      notes: [
        for (final n in _maps(json['notes']))
          (
            note: n['note']?.toString() ?? '',
            author: n['author']?.toString() ?? '',
            date: DateTime.tryParse(n['createdAt']?.toString() ?? '')?.toLocal(),
          ),
      ],
    );
  }
}
