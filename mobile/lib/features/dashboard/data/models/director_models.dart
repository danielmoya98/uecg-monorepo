import '../../../../core/utils/grade_formatter.dart';
import 'advised_course_model.dart';

Map<String, dynamic> _map(Object? v) => v is Map ? Map<String, dynamic>.from(v) : const {};
List<Map<String, dynamic>> _maps(Object? v) =>
    v is List ? v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : const [];
int _int(Object? v) => v is num ? v.round() : 0;
int? _score(Object? v) => v is num ? v.round() : null;
String _text(Object? v) => v?.toString().trim() ?? '';
DateTime? _moment(Object? v) => DateTime.tryParse(_text(v))?.toLocal();

/// Fecha de calendario (la API la manda como medianoche UTC): se toma el día tal cual.
DateTime? _day(Object? v) {
  final s = _text(v);
  return s.length < 10 ? null : DateTime.tryParse(s.substring(0, 10));
}

String _course(Object? json) {
  final c = _map(json);
  if (c.isEmpty) return '';
  return '${GradeFormatter.format(_text(c['grade']))} "${_text(c['section'])}" · ${_text(c['level'])}';
}

String _student(Object? json) {
  final s = _map(json);
  return [s['lastNamePaterno'], s['lastNameMaterno'], s['names']].map(_text).where((p) => p.isNotEmpty).join(' ');
}

String _trimester(Object? json) => switch (_text(_map(json)['name'])) {
      'PRIMER_TRIMESTRE' => '1.er trimestre',
      'SEGUNDO_TRIMESTRE' => '2.º trimestre',
      'TERCER_TRIMESTRE' => '3.er trimestre',
      final other => other,
    };

String _join(List<String> parts) => parts.where((p) => p.isNotEmpty).join(' · ');

/// Resumen del día (`GET /dashboard/global`).
class DirectorSummary {
  /// Porcentaje de estudiantes que asistieron hoy; nulo si nadie tomó asistencia.
  final int? rate;
  final int present;
  final int late;
  final int absent;
  final int partial;
  final int excused;
  final int departures;

  /// Pendientes que se resuelven en el panel web.
  final int enrollments;
  final int dataUpdates;
  final int citations;

  const DirectorSummary({
    this.rate,
    this.present = 0,
    this.late = 0,
    this.absent = 0,
    this.partial = 0,
    this.excused = 0,
    this.departures = 0,
    this.enrollments = 0,
    this.dataUpdates = 0,
    this.citations = 0,
  });

  factory DirectorSummary.fromJson(Map<String, dynamic> json) {
    final today = _map(json['today']);
    final attendance = _map(today['attendance']);
    final pending = _map(json['pending']);
    return DirectorSummary(
      rate: _score(attendance['rate']),
      present: _int(attendance['present']),
      late: _int(attendance['late']),
      absent: _int(attendance['absent']),
      partial: _int(attendance['partial']),
      excused: _int(attendance['excused']),
      departures: _int(today['departures']),
      enrollments: _int(pending['enrollmentsInReview']),
      dataUpdates: _int(pending['dataUpdates']),
      citations: _int(pending['citations']),
    );
  }
}

/// Lo que Dirección resuelve desde la app.
enum RequestKind {
  gradeChange('CAMBIOS DE NOTA'),
  extension('PRÓRROGAS'),
  justification('JUSTIFICACIONES');

  const RequestKind(this.label);
  final String label;
}

/// Solicitud pendiente de un docente o de un tutor.
class PendingRequest {
  final RequestKind kind;
  final String id;
  final String title;
  final String subtitle;

  /// Docente que la pidió; vacío en las justificaciones (las envía un tutor).
  final String requester;
  final String reason;
  final DateTime? createdAt;

  /// Cambio de nota: antes y después de cada dimensión que cambia.
  final List<({String label, int? from, int? to})> changes;
  final int? finalFrom;
  final int? finalTo;

  /// Prórroga: hasta cuándo la pide.
  final DateTime? until;

  /// Justificación: días que cubre.
  final DateTime? start;
  final DateTime? end;

  /// Justificación o cambio de nota: si trae un documento adjunto.
  final bool hasDocument;

  const PendingRequest({
    required this.kind,
    required this.id,
    required this.title,
    required this.subtitle,
    required this.reason,
    this.requester = '',
    this.createdAt,
    this.changes = const [],
    this.finalFrom,
    this.finalTo,
    this.until,
    this.start,
    this.end,
    this.hasDocument = false,
  });

  factory PendingRequest.fromJson(RequestKind kind, Map<String, dynamic> json) {
    final id = _text(json['id']);
    final reason = _text(json['reason']);
    final createdAt = _moment(json['createdAt']);
    switch (kind) {
      case RequestKind.gradeChange:
        final grade = _map(json['grade']);
        final assignment = _map(grade['teacherAssignment']);
        return PendingRequest(
          kind: kind,
          id: id,
          title: _student(_map(grade['enrollment'])['student']),
          subtitle: _join([
            _text(_map(assignment['subject'])['name']),
            _course(assignment['classroom']),
            _trimester(grade['trimester']),
          ]),
          requester: _text(_map(json['requestedBy'])['fullName']),
          reason: reason,
          createdAt: createdAt,
          changes: [
            for (final (label, key) in const [
              ('SER', 'Ser'),
              ('SABER', 'Saber'),
              ('HACER', 'Hacer'),
              ('AUTOEVALUACIÓN', 'Auto'),
            ])
              if (json['proposed$key'] != null && json['proposed$key'] != grade['score$key'])
                (label: label, from: _score(grade['score$key']), to: _score(json['proposed$key'])),
            if (json['proposedRecovery'] != null && json['proposedRecovery'] != grade['recoveryScore'])
              (label: 'RECUPERACIÓN', from: _score(grade['recoveryScore']), to: _score(json['proposedRecovery'])),
          ],
          finalFrom: _score(grade['finalScore']),
          finalTo: _score(json['projectedFinal']),
          hasDocument: json['documentFileId'] != null,
        );
      case RequestKind.extension:
        final assignment = _map(json['teacherAssignment']);
        final teacher = _text(_map(json['teacher'])['fullName']);
        return PendingRequest(
          kind: kind,
          id: id,
          title: teacher,
          subtitle: _join([
            // Sin materia: la prórroga vale para todas las del docente.
            assignment.isEmpty ? 'Todas sus materias' : _text(_map(assignment['subject'])['name']),
            _course(assignment['classroom']),
            _trimester(json['trimester']),
          ]),
          requester: teacher,
          reason: reason,
          createdAt: createdAt,
          until: _moment(json['requestedUntil']),
        );
      case RequestKind.justification:
        final enrollment = _map(json['enrollment']);
        return PendingRequest(
          kind: kind,
          id: id,
          title: _student(enrollment['student']),
          subtitle: _course(enrollment['classroom']),
          reason: reason,
          createdAt: createdAt,
          start: _day(json['startDate']),
          end: _day(json['endDate']),
          hasDocument: json['documentFileId'] != null,
        );
    }
  }
}

/// Estudiante con alerta temprana (`GET /early-alerts`).
class DirectorAlert {
  final String enrollmentId;
  final String fullName;
  final String course;
  final StudentAlert alert;
  final List<({String note, String author, DateTime? date})> followUps;

  const DirectorAlert({
    required this.enrollmentId,
    required this.fullName,
    required this.course,
    required this.alert,
    required this.followUps,
  });

  factory DirectorAlert.fromJson(Map<String, dynamic> json) => DirectorAlert(
        enrollmentId: _text(json['enrollmentId']),
        fullName: _text(json['fullName']),
        course: _course(json['classroom']),
        alert: StudentAlert.fromJson(json)!,
        followUps: [
          for (final f in _maps(json['followUps']))
            (note: _text(f['note']), author: _text(f['author']), date: _moment(f['createdAt'])),
        ],
      );
}
