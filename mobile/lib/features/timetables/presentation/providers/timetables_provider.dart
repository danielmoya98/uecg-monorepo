import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:uecg_app/features/timetables/data/repositories/timetables_repository.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/auth/presentation/providers/current_user_provider.dart';

final timetablesRepositoryProvider = Provider<TimetablesRepository>((ref) {
  return TimetablesRepository();
});

/// Estado del horario semanal completo
class MyScheduleNotifier extends StateNotifier<AsyncValue<List<ScheduleSlotModel>>> {
  final TimetablesRepository _repository;

  MyScheduleNotifier(this._repository, {bool autoLoad = true})
      : super(const AsyncValue.loading()) {
    if (autoLoad) loadSchedule();
  }

  Future<void> loadSchedule() async {
    state = const AsyncValue.loading();
    try {
      final slots = await _repository.getMySchedule();
      if (mounted) state = AsyncValue.data(slots);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }

  Future<void> refresh() async {
    try {
      final slots = await _repository.getMySchedule();
      if (mounted) state = AsyncValue.data(slots);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }
}

final myScheduleProvider =
    StateNotifierProvider<MyScheduleNotifier, AsyncValue<List<ScheduleSlotModel>>>((ref) {
  final repository = ref.watch(timetablesRepositoryProvider);
  final userId = ref.watch(currentUserIdProvider);
  return MyScheduleNotifier(repository, autoLoad: userId != null);
});

/// Estado del horario de hoy (para los dashboards)
class TodayScheduleNotifier extends StateNotifier<AsyncValue<List<ScheduleSlotModel>>> {
  final TimetablesRepository _repository;

  TodayScheduleNotifier(this._repository, {bool autoLoad = true})
      : super(const AsyncValue.loading()) {
    if (autoLoad) loadTodaySchedule();
  }

  Future<void> loadTodaySchedule() async {
    state = const AsyncValue.loading();
    try {
      final slots = await _repository.getTodaySchedule();
      if (mounted) state = AsyncValue.data(slots);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }

  Future<void> refresh() async {
    try {
      final slots = await _repository.getTodaySchedule();
      if (mounted) state = AsyncValue.data(slots);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }
}

final todayScheduleProvider =
    StateNotifierProvider<TodayScheduleNotifier, AsyncValue<List<ScheduleSlotModel>>>((ref) {
  final repository = ref.watch(timetablesRepositoryProvider);
  final userId = ref.watch(currentUserIdProvider);
  return TodayScheduleNotifier(repository, autoLoad: userId != null);
});

/// Día seleccionado para la vista semanal (1=LUN, 2=MAR, ..., 5=VIE, 6=SAB)
/// `true` = cuadrícula de toda la semana; `false` = un día a la vez.
final scheduleWeekModeProvider = StateProvider<bool>((ref) => false);

final selectedScheduleDayProvider = StateProvider<int>((ref) {
  final weekday = DateTime.now().weekday;
  // Si es domingo (7), seleccionar Lunes (1) por defecto
  return (weekday >= 1 && weekday <= 6) ? weekday : 1;
});

/// Filtro de slots para el día seleccionado
final filteredDayScheduleProvider = Provider<List<ScheduleSlotModel>>((ref) {
  final selectedDay = ref.watch(selectedScheduleDayProvider);
  final scheduleState = ref.watch(myScheduleProvider);

  return scheduleState.when(
    data: (slots) => slots.where((s) => s.dayOfWeek == selectedDay).toList(),
    loading: () => [],
    error: (_, __) => [],
  );
});
