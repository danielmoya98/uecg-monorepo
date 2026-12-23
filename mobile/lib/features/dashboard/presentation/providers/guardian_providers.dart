import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/attendance_summary_model.dart';
import '../../data/models/guardian_models.dart';
import '../../data/models/schedule_slot_model.dart';
import '../../data/repositories/departures_mobile_repository.dart';
import '../../data/repositories/guardian_repository.dart';

final guardianRepositoryProvider = Provider<GuardianRepository>((ref) => GuardianRepository());

final departuresRepositoryProvider =
    Provider<DeparturesMobileRepository>((ref) => DeparturesMobileRepository());

/// Perfil del tutor y sus hijos. Se recrea al cambiar de cuenta.
final guardianProfileProvider = FutureProvider<GuardianProfileModel>((ref) async {
  final userId = ref.watch(currentUserIdProvider);
  if (userId == null) throw Exception(tr('Sesión no disponible'));
  return ref.watch(guardianRepositoryProvider).getProfile();
});

/// Resumen semanal: si el tutor lo recibe y cuándo lo envía el colegio.
final weeklyDigestProvider = FutureProvider.autoDispose<WeeklyDigestModel>((ref) {
  ref.watch(currentUserIdProvider);
  return ref.watch(guardianRepositoryProvider).getWeeklyDigest();
});

/// Pestaña interna de Seguimiento (0 notas, 1 asistencia, 2 conducta, 3 horario).
final parentFollowUpTabProvider = StateProvider<int>((ref) => 0);

/// Hijo elegido en el selector global (null = el primero).
final selectedChildIdProvider = StateProvider<String?>((ref) => null);

/// Hijo activo: el elegido o, por defecto, el primero vinculado.
final selectedChildProvider = Provider<GuardianChildModel?>((ref) {
  final children = ref.watch(guardianProfileProvider).value?.children ?? const <GuardianChildModel>[];
  if (children.isEmpty) return null;
  final selectedId = ref.watch(selectedChildIdProvider);
  return children.firstWhere((c) => c.id == selectedId, orElse: () => children.first);
});

String _currentMonth() {
  final now = DateTime.now();
  return '${now.year}-${now.month.toString().padLeft(2, '0')}';
}

/// Mes seleccionado en la asistencia del hijo (`YYYY-MM`).
final childAttendanceMonthProvider = StateProvider<String>((ref) => _currentMonth());

final childAttendanceProvider = FutureProvider.autoDispose
    .family<AttendanceSummaryModel, ({String childId, String month})>((ref, args) {
  return ref.watch(guardianRepositoryProvider).getAttendanceSummary(args.childId, month: args.month);
});

final childDisciplineProvider =
    FutureProvider.autoDispose.family<StudentDisciplineModel, String>((ref, childId) {
  return ref.watch(guardianRepositoryProvider).getDiscipline(childId);
});

/// Desde qué fecha el tutor puede justificar (Reglamento art. 26.III: 5 días hábiles).
final justificationEarliestDateProvider =
    FutureProvider.autoDispose.family<DateTime?, String>((ref, childId) {
  return ref.watch(guardianRepositoryProvider).getJustificationEarliestDate(childId);
});

final childJustificationsProvider = FutureProvider.autoDispose
    .family<List<JustificationRequestModel>, String>((ref, childId) {
  return ref.watch(guardianRepositoryProvider).getJustifications(childId);
});

final childScheduleProvider =
    FutureProvider.autoDispose.family<List<ScheduleSlotModel>, String>((ref, childId) {
  return ref.watch(guardianRepositoryProvider).getChildSchedule(childId);
});

final holidaysProvider = FutureProvider.autoDispose<List<HolidayModel>>((ref) {
  return ref.watch(guardianRepositoryProvider).getHolidays();
});

final childPassesProvider =
    FutureProvider.autoDispose.family<List<dynamic>, String>((ref, childId) {
  return ref.watch(departuresRepositoryProvider).getMyTemporaryPasses(studentId: childId);
});

final institutionContactProvider = FutureProvider.autoDispose<InstitutionContactModel?>((ref) {
  return ref.watch(guardianRepositoryProvider).getInstitutionContact();
});
