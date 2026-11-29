import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/attendance_summary_model.dart';
import '../../data/repositories/student_attendance_repository.dart';

final studentAttendanceRepositoryProvider =
    Provider<StudentAttendanceRepository>((ref) => StudentAttendanceRepository());

String _currentMonth() {
  final now = DateTime.now();
  return '${now.year}-${now.month.toString().padLeft(2, '0')}';
}

/// Mes (`YYYY-MM`) seleccionado en la tarjeta de asistencia.
final attendanceMonthProvider = StateProvider<String>((ref) => _currentMonth());

/// Resumen de asistencia del mes seleccionado del estudiante autenticado.
class StudentAttendanceNotifier
    extends StateNotifier<AsyncValue<AttendanceSummaryModel>> {
  final StudentAttendanceRepository _repository;
  final String _month;

  StudentAttendanceNotifier(this._repository, this._month, {bool autoLoad = true})
      : super(const AsyncValue.loading()) {
    if (autoLoad) load();
  }

  Future<void> load() async {
    state = const AsyncValue.loading();
    await refresh();
  }

  Future<void> refresh() async {
    try {
      final summary = await _repository.getMySummary(month: _month);
      if (mounted) state = AsyncValue.data(summary);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }
}

final studentAttendanceProvider = StateNotifierProvider<StudentAttendanceNotifier,
    AsyncValue<AttendanceSummaryModel>>((ref) {
  final repository = ref.watch(studentAttendanceRepositoryProvider);
  final userId = ref.watch(currentUserIdProvider);
  final month = ref.watch(attendanceMonthProvider);
  return StudentAttendanceNotifier(repository, month, autoLoad: userId != null);
});
