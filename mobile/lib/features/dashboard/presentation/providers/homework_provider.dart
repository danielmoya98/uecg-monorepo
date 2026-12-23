import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/homework_models.dart';
import '../../data/repositories/homework_repository.dart';

final homeworkRepositoryProvider = Provider<HomeworkRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return HomeworkRepository();
});

/// Tareas en línea del estudiante en sesión (`null`) o de un hijo.
final homeworkProvider = FutureProvider.autoDispose.family<List<Homework>, String?>(
  (ref, childId) => ref.watch(homeworkRepositoryProvider).list(childId),
);

/// Tareas en línea de una materia del docente.
final courseHomeworkProvider = FutureProvider.autoDispose.family<List<CourseHomework>, String>(
  (ref, assignmentId) => ref.watch(homeworkRepositoryProvider).forAssignment(assignmentId),
);

final homeworkRosterProvider = FutureProvider.autoDispose.family<HomeworkRoster, String>(
  (ref, id) => ref.watch(homeworkRepositoryProvider).submissions(id),
);
