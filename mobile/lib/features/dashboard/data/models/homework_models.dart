DateTime _moment(Object? raw) => (DateTime.tryParse(raw?.toString() ?? '') ?? DateTime(0)).toLocal();
String? _text(Object? raw) {
  final text = raw?.toString().trim() ?? '';
  return text.isEmpty ? null : text;
}

List<T> _list<T>(Object? raw, T Function(Map<String, dynamic>) parse) =>
    raw is List ? [for (final e in raw.whereType<Map>()) parse(Map<String, dynamic>.from(e))] : const [];

/// Lo que entregó un estudiante.
class HomeworkSubmission {
  final String id;
  final String? text;
  final bool hasDocument;
  final DateTime submittedAt;
  final bool late;
  final String? feedback;

  /// Falso también si cambió la entrega después del comentario.
  final bool reviewed;

  HomeworkSubmission.fromJson(Map<String, dynamic> json)
      : id = json['id']?.toString() ?? '',
        text = _text(json['text']),
        hasDocument = json['hasDocument'] == true,
        submittedAt = _moment(json['submittedAt']),
        late = json['late'] == true,
        feedback = _text(json['feedback']),
        reviewed = json['reviewed'] == true;

  static HomeworkSubmission? maybe(Object? raw) =>
      raw is Map ? HomeworkSubmission.fromJson(Map<String, dynamic>.from(raw)) : null;
}

/// Tarea que se entrega por la app, como la ven el estudiante y su tutor.
class Homework {
  final String id;
  final String title;
  final String? notes;
  final String subject;
  final DateTime submitBy;
  final bool acceptsLate;

  /// Solo el propio estudiante, dentro del plazo.
  final bool canSubmit;
  final HomeworkSubmission? submission;

  Homework.fromJson(Map<String, dynamic> json)
      : id = json['id']?.toString() ?? '',
        title = json['title']?.toString() ?? '',
        notes = _text(json['notes']),
        subject = json['subject']?.toString() ?? '',
        submitBy = _moment(json['submitBy']),
        acceptsLate = json['acceptsLate'] == true,
        canSubmit = json['canSubmit'] == true,
        submission = HomeworkSubmission.maybe(json['submission']);

  static List<Homework> listFrom(Object? raw) => _list(raw, Homework.fromJson);

  bool isOpen(DateTime now) => acceptsLate || now.isBefore(submitBy);
}

/// Tarea en línea de una materia, con cuántos entregaron.
class CourseHomework {
  final String id;
  final String title;
  final DateTime submitBy;
  final int students;
  final int submitted;
  final int toReview;

  CourseHomework.fromJson(Map<String, dynamic> json)
      : id = json['id']?.toString() ?? '',
        title = json['title']?.toString() ?? '',
        submitBy = _moment(json['submitBy']),
        students = (json['students'] as num?)?.toInt() ?? 0,
        submitted = (json['submitted'] as num?)?.toInt() ?? 0,
        toReview = (json['toReview'] as num?)?.toInt() ?? 0;

  static List<CourseHomework> listFrom(Object? raw) => _list(raw, CourseHomework.fromJson);
}

/// Todo el curso frente a una tarea.
class HomeworkRoster {
  final String title;
  final String? notes;
  final DateTime submitBy;
  final bool acceptsLate;
  final bool canReview;
  final List<({String name, HomeworkSubmission? submission})> students;

  HomeworkRoster.fromJson(Map<String, dynamic> json)
      : title = json['title']?.toString() ?? '',
        notes = _text(json['notes']),
        submitBy = _moment(json['submitBy']),
        acceptsLate = json['acceptsLate'] == true,
        canReview = json['canReview'] == true,
        students = _list(
          json['students'],
          (s) => (name: s['name']?.toString() ?? '', submission: HomeworkSubmission.maybe(s['submission'])),
        );
}
