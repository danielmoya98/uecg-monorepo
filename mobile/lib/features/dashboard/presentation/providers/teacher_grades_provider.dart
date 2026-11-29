import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/teacher_grades_models.dart';
import '../../data/repositories/teacher_grades_repository.dart';
import 'attendance_provider.dart' show connectivityStreamProvider;

/// Repositorio de notas ligado al usuario en sesión (la cola es por usuario).
final teacherGradesRepositoryProvider = Provider<TeacherGradesRepository>((ref) {
  final userId = ref.watch(currentUserIdProvider) ?? 'anonymous';
  return TeacherGradesRepository(userId: userId);
});

/// Gestión vigente con sus trimestres.
final teacherYearProvider = FutureProvider.autoDispose<TeacherAcademicYear?>((ref) {
  return ref.watch(teacherGradesRepositoryProvider).getCurrentYear();
});

typedef GradeSheetArgs = ({String assignmentId, String trimesterId});

/// Planilla de un curso y trimestre (con cambios pendientes superpuestos).
final gradeSheetProvider = FutureProvider.autoDispose.family<GradeSheet, GradeSheetArgs>((ref, args) {
  return ref.watch(teacherGradesRepositoryProvider).getSheet(args.assignmentId, args.trimesterId);
});

/// Planillas esperando sincronización.
class PendingGradesState {
  final List<PendingGradeSheet> items;
  final bool syncing;

  const PendingGradesState({this.items = const [], this.syncing = false});

  int get count => items.length;
  int get rejected => items.where((i) => i.error != null).length;
}

class PendingGradesNotifier extends StateNotifier<PendingGradesState> {
  PendingGradesNotifier(this._ref) : super(const PendingGradesState()) {
    refresh();
  }

  final Ref _ref;

  TeacherGradesRepository get _repo => _ref.read(teacherGradesRepositoryProvider);

  Future<void> refresh() async {
    final items = await _repo.getPending();
    if (mounted) state = PendingGradesState(items: items, syncing: state.syncing);
  }

  /// Envía la cola. Devuelve el resultado para informar al docente.
  Future<GradesSyncResult> syncAll() async {
    if (state.syncing || state.items.isEmpty) return const GradesSyncResult();
    state = PendingGradesState(items: state.items, syncing: true);
    final result = await _repo.syncPending();
    final items = await _repo.getPending();
    if (mounted) state = PendingGradesState(items: items);
    if (result.synced > 0) _ref.invalidate(gradeSheetProvider);
    return result;
  }

  Future<void> discard(PendingGradeSheet item) async {
    await _repo.discardPending(item.assignmentId, item.trimesterId);
    _ref.invalidate(gradeSheetProvider);
    await refresh();
  }
}

final pendingGradesProvider = StateNotifierProvider<PendingGradesNotifier, PendingGradesState>((ref) {
  // Se recrea al cambiar de cuenta (la cola es por usuario).
  ref.watch(currentUserIdProvider);
  final notifier = PendingGradesNotifier(ref);

  // Sincronización automática al recuperar la conexión.
  ref.listen(connectivityStreamProvider, (previous, next) {
    next.whenData((results) {
      final online = results.isNotEmpty && !results.contains(ConnectivityResult.none);
      if (online) notifier.syncAll();
    });
  });

  return notifier;
});
