import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/advised_course_model.dart';
import '../../data/repositories/course_advisor_repository.dart';

final courseAdvisorRepositoryProvider = Provider<CourseAdvisorRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return CourseAdvisorRepository();
});

/// Cursos que asesora el docente. Si falla (sin conexión), la tarjeta no aparece: la lista de
/// materias no depende de esto.
final advisedCoursesProvider = FutureProvider.autoDispose<List<AdvisedCourse>>((ref) async {
  try {
    return await ref.watch(courseAdvisorRepositoryProvider).courses();
  } catch (_) {
    return const [];
  }
});

final advisedCourseProvider = FutureProvider.autoDispose.family<AdvisedCourseOverview, String>((ref, id) {
  return ref.watch(courseAdvisorRepositoryProvider).course(id);
});

final advisedStudentProvider = FutureProvider.autoDispose.family<AdvisedStudentDetail, String>((ref, enrollmentId) {
  return ref.watch(courseAdvisorRepositoryProvider).student(enrollmentId);
});
