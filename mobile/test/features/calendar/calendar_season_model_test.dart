import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/calendar/data/models/calendar_season_model.dart';
import 'package:uecg_app/features/calendar/presentation/widgets/season_banner.dart';

void main() {
  test('interpreta las temporadas vigentes y próximas de la API', () {
    final seasons = CurrentSeasons.fromJson({
      'date': '2026-06-24',
      'active': [
        {
          'id': 'w',
          'type': 'WINTER_SCHEDULE',
          'name': 'Horario de invierno 2026',
          'startDate': '2026-06-22',
          'endDate': null,
          'shift': 'MANANA',
        },
      ],
      'upcoming': [
        {
          'id': 'b',
          'type': 'PEDAGOGICAL_BREAK',
          'name': 'Descanso pedagógico',
          'startDate': '2026-07-06T00:00:00.000Z',
          'endDate': '2026-07-17',
          'shift': null,
        },
      ],
    });

    expect(seasons.isEmpty, isFalse);
    final winter = seasons.active.single;
    expect(winter.isWinter, isTrue);
    expect(winter.endDate, isNull);
    expect(winter.startDate, DateTime(2026, 6, 22));
    expect(seasons.upcoming.single.isClosure, isTrue);
    expect(seasons.upcoming.single.endDate, DateTime(2026, 7, 17));
  });

  test('describe la vigencia en español', () {
    final winter = CalendarSeasonModel.fromJson({
      'id': 'w',
      'type': 'WINTER_SCHEDULE',
      'name': 'Invierno',
      'startDate': '2026-06-22',
      'endDate': null,
    });
    final pause = CalendarSeasonModel.fromJson({
      'id': 'b',
      'type': 'PEDAGOGICAL_BREAK',
      'name': 'Descanso',
      'startDate': '2026-07-06',
      'endDate': '2026-07-17',
    });

    expect(SeasonBanner.describe(winter, upcoming: false), contains('hasta nuevo aviso'));
    expect(SeasonBanner.describe(pause, upcoming: false), 'No hay clases hasta el viernes 17 de julio.');
    expect(SeasonBanner.describe(pause, upcoming: true), startsWith('Empieza el lunes 6 de julio'));
  });
}
