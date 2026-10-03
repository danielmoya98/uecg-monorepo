import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/repositories/discipline_mobile_repository.dart';
export '../../data/repositories/discipline_mobile_repository.dart';

final disciplineMobileRepositoryProvider =
    Provider<DisciplineMobileRepository>((ref) {
  return DisciplineMobileRepository();
});

/// Provider de citaciones para el tutor autenticado
final parentCitationsProvider =
    FutureProvider.autoDispose<List<ParentCitationModel>>((ref) async {
  final repo = ref.watch(disciplineMobileRepositoryProvider);
  return repo.getMyCitations();
});
