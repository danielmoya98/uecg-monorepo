import 'package:uecg_app/core/utils/grade_formatter.dart';

/// Solicitud de prórroga de notas hecha por el docente (la resuelve Dirección).
class GradeExtensionRequestModel {
  final String id;
  final String status; // PENDING | APPROVED | REJECTED | CANCELLED
  final String reason;
  final String trimesterName;
  final String? courseLabel; // null = todas sus materias
  final DateTime? requestedUntil;
  final DateTime createdAt;
  final DateTime? resolvedAt;
  final String? resolvedByName;
  final String? resolutionNote;

  const GradeExtensionRequestModel({
    required this.id,
    required this.status,
    required this.reason,
    required this.trimesterName,
    required this.createdAt,
    this.courseLabel,
    this.requestedUntil,
    this.resolvedAt,
    this.resolvedByName,
    this.resolutionNote,
  });

  bool get isPending => status == 'PENDING';

  String get statusLabel => switch (status) {
        'APPROVED' => 'APROBADA',
        'REJECTED' => 'RECHAZADA',
        'CANCELLED' => 'CANCELADA',
        _ => 'PENDIENTE',
      };

  factory GradeExtensionRequestModel.fromJson(Map<String, dynamic> json) {
    Map<String, dynamic> map(dynamic v) => v is Map ? Map<String, dynamic>.from(v) : const {};
    DateTime? date(dynamic v) => DateTime.tryParse(v?.toString() ?? '')?.toLocal();

    final assignment = map(json['teacherAssignment']);
    String? course;
    if (assignment.isNotEmpty) {
      final subject = map(assignment['subject'])['name']?.toString() ?? '';
      final classroom = map(assignment['classroom']);
      final grade = GradeFormatter.format(classroom['grade']?.toString() ?? '');
      final section = classroom['section']?.toString() ?? '';
      course = '$subject - $grade "$section"'.trim().toUpperCase();
    }

    return GradeExtensionRequestModel(
      id: json['id']?.toString() ?? '',
      status: json['status']?.toString() ?? 'PENDING',
      reason: json['reason']?.toString() ?? '',
      trimesterName: map(json['trimester'])['name']?.toString() ?? '',
      courseLabel: course,
      requestedUntil: date(json['requestedUntil']),
      createdAt: date(json['createdAt']) ?? DateTime.now(),
      resolvedAt: date(json['resolvedAt']),
      resolvedByName: map(json['resolvedBy'])['fullName']?.toString(),
      resolutionNote: json['resolutionNote']?.toString(),
    );
  }
}
