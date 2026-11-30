import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../data/models/attendance_block_model.dart';
import '../../data/repositories/attendance_repository.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';

/// Stream provider de estado de conectividad de red
final connectivityStreamProvider =
    StreamProvider<List<ConnectivityResult>>((ref) {
  return Connectivity().onConnectivityChanged;
});

/// Provider booleano que determina si el dispositivo está sin conexión a internet
final isOfflineProvider = Provider<bool>((ref) {
  final connectivityAsync = ref.watch(connectivityStreamProvider);
  return connectivityAsync.when(
    data: (results) =>
        results.isEmpty || results.contains(ConnectivityResult.none),
    loading: () => false,
    error: (_, __) => false,
  );
});

final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) {
  // Cola offline y caché por usuario (ver AttendanceRepository).
  return AttendanceRepository(userId: ref.watch(currentUserIdProvider));
});

/// Obtiene la fecha local en formato YYYY-MM-DD
String getTodayDateString() {
  final now = DateTime.now();
  final year = now.year.toString().padLeft(4, '0');
  final month = now.month.toString().padLeft(2, '0');
  final day = now.day.toString().padLeft(2, '0');
  return '$year-$month-$day';
}

/// Provider para el horario diario de bloques del docente
final teacherDailyScheduleProvider =
    FutureProvider.family<List<AttendanceDailyBlockModel>, String>(
        (ref, date) async {
  final repository = ref.watch(attendanceRepositoryProvider);
  return repository.getDailySchedule(date);
});

/// Argumentos para consultar asistencia de aula
class ClassroomAttendanceQuery {
  final String classroomId;
  final String classPeriodId;
  final String date;

  const ClassroomAttendanceQuery({
    required this.classroomId,
    required this.classPeriodId,
    required this.date,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ClassroomAttendanceQuery &&
          runtimeType == other.runtimeType &&
          classroomId == other.classroomId &&
          classPeriodId == other.classPeriodId &&
          date == other.date;

  @override
  int get hashCode =>
      classroomId.hashCode ^ classPeriodId.hashCode ^ date.hashCode;
}

/// Provider para la lista de estudiantes de un aula/periodo
final classroomAttendanceProvider = FutureProvider.family<
    List<ClassroomStudentAttendanceModel>, ClassroomAttendanceQuery>(
        (ref, query) async {
  final repository = ref.watch(attendanceRepositoryProvider);
  return repository.getClassroomAttendance(
    classroomId: query.classroomId,
    classPeriodId: query.classPeriodId,
    date: query.date,
  );
});

/// Registros offline que el servidor rechazó (se muestran hasta que el docente los descarte).
final rejectedOfflineProvider = StateProvider<List<String>>((ref) => const []);

/// Texto del aviso tras sincronizar (para SnackBar).
String offlineSyncMessage(OfflineSyncResult r) {
  final parts = <String>[];
  if (r.synced > 0) parts.add('Se subieron ${r.synced} registro(s).');
  if (r.rejected.isNotEmpty) parts.add('${r.rejected.length} fue(ron) rechazado(s) por el servidor.');
  if (r.pending > 0) parts.add('${r.pending} quedan pendientes.');
  return parts.isEmpty ? 'No había registros pendientes.' : parts.join(' ');
}

/// Notifier para monitorear y sincronizar elementos offline pendientes
class OfflineSyncNotifier extends StateNotifier<int> {
  final AttendanceRepository _repository;
  final void Function(List<String>) _onRejected;

  OfflineSyncNotifier(this._repository, this._onRejected) : super(0) {
    refreshCount();
  }

  Future<void> refreshCount() async {
    final count = await _repository.getPendingOfflineCount();
    final rejected = await _repository.getRejected();
    if (!mounted) return;
    state = count;
    _onRejected(rejected);
  }

  Future<OfflineSyncResult> syncAll() async {
    final result = await _repository.syncOfflineQueue();
    await refreshCount();
    return result;
  }

  Future<void> dismissRejected() async {
    await _repository.clearRejected();
    _onRejected(const []);
  }
}

final offlineSyncProvider =
    StateNotifierProvider<OfflineSyncNotifier, int>((ref) {
  final repo = ref.watch(attendanceRepositoryProvider);
  final notifier = OfflineSyncNotifier(
    repo,
    (list) => ref.read(rejectedOfflineProvider.notifier).state = list,
  );

  // Auto-sincronización idempotente al recuperar conexión a internet
  ref.listen(connectivityStreamProvider, (previous, next) {
    next.whenData((results) {
      final isOnline =
          results.isNotEmpty && !results.contains(ConnectivityResult.none);
      if (isOnline) {
        notifier.syncAll();
      }
    });
  });

  return notifier;
});
