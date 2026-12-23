import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../data/models/annual_report_model.dart';
import '../../data/models/grade_model.dart';
import '../../data/repositories/grades_repository.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';

final gradesRepositoryProvider = Provider<GradesRepository>((ref) {
  return GradesRepository();
});

/// Notifier para las notas del estudiante autenticado
class StudentGradesNotifier extends StateNotifier<AsyncValue<GradesReportModel>> {
  final GradesRepository _repository;

  StudentGradesNotifier(this._repository, {bool autoLoad = true})
      : super(const AsyncValue.loading()) {
    if (autoLoad) loadGrades();
  }

  Future<void> loadGrades() async {
    state = const AsyncValue.loading();
    try {
      final report = await _repository.getMyGrades();
      if (mounted) state = AsyncValue.data(report);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }

  Future<void> refresh() async {
    try {
      final report = await _repository.getMyGrades();
      if (mounted) state = AsyncValue.data(report);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }
}

final studentGradesProvider =
    StateNotifierProvider<StudentGradesNotifier, AsyncValue<GradesReportModel>>((ref) {
  final repo = ref.watch(gradesRepositoryProvider);
  // Se recrea al cambiar de usuario y no consulta sin sesión.
  final userId = ref.watch(currentUserIdProvider);
  return StudentGradesNotifier(repo, autoLoad: userId != null);
});

/// Notifier para las notas de un hijo consultado por el padre/tutor
class ParentGradesNotifier extends StateNotifier<AsyncValue<GradesReportModel>> {
  final GradesRepository _repository;
  final String studentId;

  ParentGradesNotifier(this._repository, this.studentId) : super(const AsyncValue.loading()) {
    if (studentId.isNotEmpty) {
      loadGrades();
    }
  }

  Future<void> loadGrades() async {
    state = const AsyncValue.loading();
    try {
      final report = await _repository.getStudentGradesForGuardian(studentId);
      if (mounted) state = AsyncValue.data(report);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }

  Future<void> refresh() async {
    try {
      final report = await _repository.getStudentGradesForGuardian(studentId);
      if (mounted) state = AsyncValue.data(report);
    } catch (e, stackTrace) {
      if (mounted) state = AsyncValue.error(e, stackTrace);
    }
  }
}

final parentGradesProvider = StateNotifierProvider.family<ParentGradesNotifier,
    AsyncValue<GradesReportModel>, String>((ref, studentId) {
  final repo = ref.watch(gradesRepositoryProvider);
  return ParentGradesNotifier(repo, studentId);
});

/// Boletín anual. `childId` es el hijo del tutor (`null` = estudiante autenticado) y `yearId`,
/// la gestión (`null` = la vigente).
final annualReportProvider = FutureProvider.autoDispose
    .family<AnnualReportModel, ({String? childId, String? yearId})>((ref, key) {
  final repo = ref.watch(gradesRepositoryProvider);
  final (:childId, :yearId) = key;
  return childId == null
      ? repo.getMyAnnualReport(yearId: yearId)
      : repo.getChildAnnualReport(childId, yearId: yearId);
});
