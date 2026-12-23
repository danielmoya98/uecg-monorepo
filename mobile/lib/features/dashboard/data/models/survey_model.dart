/// `GET /surveys/mine`: encuesta abierta del colegio para el tutor.
class Survey {
  final String id;
  final String question;

  /// Último día para responder, sin hora.
  final DateTime closesOn;
  final List<({String id, String text})> options;

  /// Si ya respondió. La app no sabe qué eligió: la encuesta es anónima.
  final bool answered;

  const Survey({
    required this.id,
    required this.question,
    required this.closesOn,
    this.options = const [],
    this.answered = false,
  });

  static Survey? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final date = DateTime.tryParse(raw['closesOn']?.toString() ?? '');
    if (date == null) return null;
    return Survey(
      id: raw['id']?.toString() ?? '',
      question: raw['question']?.toString() ?? '',
      closesOn: DateTime(date.year, date.month, date.day),
      options: [
        if (raw['options'] is List)
          for (final o in (raw['options'] as List).whereType<Map>()) (id: '${o['id']}', text: '${o['text']}'),
      ],
      answered: raw['answered'] == true,
    );
  }

  static List<Survey> listFrom(Object? raw) =>
      raw is List ? raw.map(tryParse).whereType<Survey>().toList() : const [];
}
