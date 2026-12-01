import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../data/models/teacher_course_model.dart';
import '../../data/models/teacher_year_summary_model.dart';
import '../../data/repositories/teacher_dashboard_repository.dart';

final teacherDashboardRepositoryProvider = Provider<TeacherDashboardRepository>((ref) {
  return TeacherDashboardRepository();
});

/// Panel del docente (modo clases o vacaciones). Si falla, el inicio muestra
/// el panel normal: nunca bloquea la agenda.
final teacherStatsProvider = FutureProvider.autoDispose<TeacherDashboardStats?>((ref) async {
  try {
    return await ref.watch(teacherDashboardRepositoryProvider).getTeacherStats();
  } catch (_) {
    return null;
  }
});

class TeacherCoursesNotifier extends StateNotifier<AsyncValue<List<TeacherCourseModel>>> {
  final TeacherDashboardRepository _repository;

  TeacherCoursesNotifier(this._repository) : super(const AsyncValue.loading()) {
    loadCourses();
  }

  Future<void> loadCourses() async {
    state = const AsyncValue.loading();
    try {
      final courses = await _repository.getAssignedCourses();
      state = AsyncValue.data(courses);
    } catch (e, stackTrace) {
      state = AsyncValue.error(e, stackTrace);
    }
  }

  Future<void> refresh() async {
    try {
      final courses = await _repository.getAssignedCourses();
      state = AsyncValue.data(courses);
    } catch (e, stackTrace) {
      state = AsyncValue.error(e, stackTrace);
    }
  }
}

final teacherCoursesProvider =
    StateNotifierProvider<TeacherCoursesNotifier, AsyncValue<List<TeacherCourseModel>>>((ref) {
  final repository = ref.watch(teacherDashboardRepositoryProvider);
  return TeacherCoursesNotifier(repository);
});
