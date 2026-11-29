import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/grade_extension_request_model.dart';
import '../../data/repositories/teacher_requests_repository.dart';

final teacherRequestsRepositoryProvider = Provider<TeacherRequestsRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return TeacherRequestsRepository();
});

/// Mis solicitudes de prórroga (más recientes primero, lo ordena la API).
final myExtensionRequestsProvider = FutureProvider.autoDispose<List<GradeExtensionRequestModel>>((ref) {
  return ref.watch(teacherRequestsRepositoryProvider).listMine();
});
