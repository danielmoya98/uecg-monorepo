import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/student_observation_model.dart';
import '../../data/repositories/student_observations_repository.dart';

final studentObservationsRepositoryProvider = Provider<StudentObservationsRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return StudentObservationsRepository();
});

final studentObservationsProvider =
    FutureProvider.autoDispose.family<StudentObservations, String>((ref, enrollmentId) {
  return ref.watch(studentObservationsRepositoryProvider).list(enrollmentId);
});
