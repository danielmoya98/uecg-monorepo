import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/agenda_models.dart';
import '../../data/repositories/agenda_repository.dart';

final agendaRepositoryProvider = Provider<AgendaRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return AgendaRepository();
});

/// Lo que viene para el estudiante en sesión (`null`) o para un hijo.
final agendaProvider = FutureProvider.autoDispose.family<List<AgendaEntry>, String?>(
  (ref, childId) => ref.watch(agendaRepositoryProvider).upcoming(childId),
);

/// Lo anotado en una materia del docente.
final assignmentAgendaProvider = FutureProvider.autoDispose.family<AssignmentAgenda, String>(
  (ref, assignmentId) => ref.watch(agendaRepositoryProvider).forAssignment(assignmentId),
);
