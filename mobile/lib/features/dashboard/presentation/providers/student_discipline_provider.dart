import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/student_discipline_model.dart';
import '../../data/repositories/student_discipline_repository.dart';

final studentDisciplineRepositoryProvider =
    Provider<StudentDisciplineRepository>((ref) => StudentDisciplineRepository());

/// Kárdex disciplinario del estudiante autenticado.
class StudentDisciplineNotifier
    extends StateNotifier<AsyncValue<StudentDisciplineModel>> {
  final StudentDisciplineRepository _repository;

  StudentDisciplineNotifier(this._repository, {bool autoLoad = true})
      : super(const AsyncValue.loading()) {
    if (autoLoad) load();
  }

  Future<void> load() async {
    state = const AsyncValue.loading();
    await refresh();
  }

  Future<void> refresh() async {
    try {
      final data = await _repository.getMyRecords();
      if (mounted) state = AsyncValue.data(data);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }
}

final studentDisciplineProvider = StateNotifierProvider<StudentDisciplineNotifier,
    AsyncValue<StudentDisciplineModel>>((ref) {
  final repository = ref.watch(studentDisciplineRepositoryProvider);
  final userId = ref.watch(currentUserIdProvider);
  return StudentDisciplineNotifier(repository, autoLoad: userId != null);
});
