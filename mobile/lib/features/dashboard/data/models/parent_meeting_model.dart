/// `GET /parent-meetings/mine`: reunión de padres a la que está convocado el tutor.
class ParentMeeting {
  final String id;
  final String title;
  final String? topics;

  /// Día, sin hora.
  final DateTime date;

  /// «18:00», hora de Bolivia.
  final String time;
  final String place;
  final bool wholeSchool;

  /// Nombres de los hijos por los que se lo convoca.
  final List<String> children;
  final bool cancelled;

  /// Su respuesta; null si aún no respondió.
  final bool? attending;
  final String? comment;
  final bool canReply;

  const ParentMeeting({
    required this.id,
    required this.title,
    this.topics,
    required this.date,
    required this.time,
    required this.place,
    this.wholeSchool = false,
    this.children = const [],
    this.cancelled = false,
    this.attending,
    this.comment,
    this.canReply = false,
  });

  bool get needsReply => canReply && attending == null;

  static ParentMeeting? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final date = DateTime.tryParse(raw['date']?.toString() ?? '');
    if (date == null) return null;
    return ParentMeeting(
      id: raw['id']?.toString() ?? '',
      title: raw['title']?.toString() ?? '',
      topics: raw['topics']?.toString(),
      date: DateTime(date.year, date.month, date.day),
      time: raw['time']?.toString() ?? '',
      place: raw['place']?.toString() ?? '',
      wholeSchool: raw['wholeSchool'] == true,
      children: raw['children'] is List ? [for (final c in raw['children'] as List) '$c'] : const [],
      cancelled: raw['cancelled'] == true,
      attending: raw['attending'] as bool?,
      comment: raw['comment']?.toString(),
      canReply: raw['canReply'] == true,
    );
  }

  static List<ParentMeeting> listFrom(Object? raw) =>
      raw is List ? raw.map(tryParse).whereType<ParentMeeting>().toList() : const [];
}
