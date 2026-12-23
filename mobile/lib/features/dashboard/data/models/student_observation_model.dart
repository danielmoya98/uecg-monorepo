/// Tipos de observación, como los guarda la API.
const observationKinds = {
  'ACADEMIC': 'Académica',
  'ATTITUDE': 'Actitud',
  'SUPPORT': 'Apoyo dado',
  'FAMILY': 'Conversación con la familia',
};

class StudentObservation {
  final String id;
  final String kind;
  final String text;
  final DateTime? date;
  final bool edited;
  final String author;

  /// Null: la escribió el asesor como tal.
  final String? subject;
  final int? year;

  /// Propia y con menos de 24 horas.
  final bool canEdit;

  const StudentObservation({
    required this.id,
    required this.kind,
    required this.text,
    required this.author,
    this.date,
    this.edited = false,
    this.subject,
    this.year,
    this.canEdit = false,
  });

  factory StudentObservation.fromJson(Map<String, dynamic> json) => StudentObservation(
        id: json['id']?.toString() ?? '',
        kind: json['kind']?.toString() ?? '',
        text: json['text']?.toString() ?? '',
        author: json['author']?.toString() ?? '',
        date: DateTime.tryParse(json['createdAt']?.toString() ?? '')?.toLocal(),
        edited: json['editedAt'] != null,
        subject: json['subject']?.toString(),
        year: (json['year'] as num?)?.toInt(),
        canEdit: json['canEdit'] == true,
      );
}

/// `GET /student-observations/:enrollmentId`.
class StudentObservations {
  /// Asesor o Dirección: ve las de todos. Si no, solo las que escribió.
  final bool seesAll;
  final bool canWrite;
  final bool isAdvisor;

  /// id -> nombre de las materias que le dicta (o suple hoy).
  final Map<String, String> subjects;
  final List<StudentObservation> items;

  const StudentObservations({
    required this.seesAll,
    required this.canWrite,
    required this.isAdvisor,
    required this.subjects,
    required this.items,
  });

  factory StudentObservations.fromJson(Map<String, dynamic> json) {
    Iterable<Map> maps(Object? v) => (v is List ? v : const []).whereType<Map>();
    return StudentObservations(
      seesAll: json['scope'] == 'ALL',
      canWrite: json['canWrite'] == true,
      isAdvisor: json['isAdvisor'] == true,
      subjects: {for (final s in maps(json['subjects'])) s['id'].toString(): s['name']?.toString() ?? ''},
      items: [for (final o in maps(json['items'])) StudentObservation.fromJson(Map<String, dynamic>.from(o))],
    );
  }
}
