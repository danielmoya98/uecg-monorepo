import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/director_models.dart';
import '../../data/repositories/director_repository.dart';

final directorRepositoryProvider = Provider<DirectorRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return DirectorRepository();
});

final directorSummaryProvider =
    FutureProvider.autoDispose<DirectorSummary>((ref) => ref.watch(directorRepositoryProvider).summary());

/// Cada tipo se carga aparte: si uno falla, los demás se siguen viendo.
final pendingRequestsProvider = FutureProvider.autoDispose
    .family<List<PendingRequest>, RequestKind>((ref, kind) => ref.watch(directorRepositoryProvider).pending(kind));

final directorAlertsProvider =
    FutureProvider.autoDispose<List<DirectorAlert>>((ref) => ref.watch(directorRepositoryProvider).alerts());

/// Tipo de solicitud elegido en la pestaña «Solicitudes».
class SelectedRequestKind extends Notifier<RequestKind> {
  @override
  RequestKind build() => RequestKind.gradeChange;

  void set(RequestKind kind) => state = kind;
}

final selectedRequestKindProvider = NotifierProvider<SelectedRequestKind, RequestKind>(SelectedRequestKind.new);
