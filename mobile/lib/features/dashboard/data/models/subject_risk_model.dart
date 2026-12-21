import '../../../../core/utils/grade_formatter.dart';

/// Estudiante en riesgo en una materia del docente (`GET /early-alerts/mine`).
class SubjectRisk {
  final String enrollmentId;
  final String assignmentId;
  final String fullName;
  final String? gender;
  final String subject;
  final String course;
  final bool urgent;
  final List<String> reasons;

  /// Nota de los trimestres 1, 2 y 3; null si aún no tiene.
  final List<int?> scores;

  const SubjectRisk({
    required this.enrollmentId,
    required this.assignmentId,
    required this.fullName,
    required this.subject,
    required this.course,
    required this.urgent,
    required this.reasons,
    required this.scores,
    this.gender,
  });

  /// Posición del último trimestre con nota; -1 si no hay ninguna.
  int get lastIndex => scores.lastIndexWhere((s) => s != null);

  factory SubjectRisk.fromJson(Map<String, dynamic> json) {
    final c = json['classroom'] is Map ? json['classroom'] as Map : const {};
    List<dynamic> list(Object? v) => v is List ? v : const [];
    return SubjectRisk(
      enrollmentId: json['enrollmentId']?.toString() ?? '',
      assignmentId: json['assignmentId']?.toString() ?? '',
      fullName: json['fullName']?.toString() ?? 'Estudiante',
      gender: json['gender']?.toString(),
      subject: json['subject']?.toString() ?? '',
      course: '${GradeFormatter.format(c['grade']?.toString() ?? '')} "${c['section'] ?? ''}" · ${c['level'] ?? ''}',
      urgent: json['level'] == 'URGENT',
      reasons: [for (final r in list(json['reasons']).whereType<Map>()) r['text']?.toString() ?? ''],
      scores: [for (final s in list(json['scores'])) s is num ? s.round() : null],
    );
  }
}
