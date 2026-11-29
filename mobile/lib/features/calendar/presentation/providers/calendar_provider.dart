import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/features/calendar/data/models/calendar_season_model.dart';
import 'package:uecg_app/features/calendar/data/repositories/calendar_repository.dart';

final calendarRepositoryProvider = Provider<CalendarRepository>((ref) => CalendarRepository());

/// Temporadas vigentes y próximas (horario de invierno, descanso, suspensiones).
final currentSeasonsProvider = FutureProvider.autoDispose<CurrentSeasons>(
  (ref) => ref.watch(calendarRepositoryProvider).getCurrentSeasons(),
);
