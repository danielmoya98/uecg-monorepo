/// Temporada del calendario escolar definida por Dirección
/// (descanso pedagógico, horario de invierno o suspensión de clases).
class CalendarSeasonModel {
  final String id;
  final String type;
  final String name;
  final DateTime startDate;

  /// null = hasta nuevo aviso.
  final DateTime? endDate;
  final String? shift;

  const CalendarSeasonModel({
    required this.id,
    required this.type,
    required this.name,
    required this.startDate,
    this.endDate,
    this.shift,
  });

  bool get isWinter => type == 'WINTER_SCHEDULE';

  /// Descanso pedagógico o suspensión: ese día no hay clases.
  bool get isClosure => type == 'PEDAGOGICAL_BREAK' || type == 'CLASS_SUSPENSION';

  static DateTime _date(String iso) {
    final p = iso.substring(0, 10).split('-').map(int.parse).toList();
    return DateTime(p[0], p[1], p[2]);
  }

  factory CalendarSeasonModel.fromJson(Map<String, dynamic> json) {
    final end = json['endDate'];
    return CalendarSeasonModel(
      id: json['id'].toString(),
      type: (json['type'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      startDate: _date(json['startDate'].toString()),
      endDate: end == null ? null : _date(end.toString()),
      shift: json['shift']?.toString(),
    );
  }
}

class CurrentSeasons {
  final List<CalendarSeasonModel> active;
  final List<CalendarSeasonModel> upcoming;

  const CurrentSeasons({this.active = const [], this.upcoming = const []});

  bool get isEmpty => active.isEmpty && upcoming.isEmpty;

  factory CurrentSeasons.fromJson(Map<String, dynamic> json) {
    List<CalendarSeasonModel> parse(dynamic raw) => raw is List
        ? raw
            .whereType<Map>()
            .map((e) => CalendarSeasonModel.fromJson(Map<String, dynamic>.from(e)))
            .toList()
        : const [];
    return CurrentSeasons(active: parse(json['active']), upcoming: parse(json['upcoming']));
  }
}
