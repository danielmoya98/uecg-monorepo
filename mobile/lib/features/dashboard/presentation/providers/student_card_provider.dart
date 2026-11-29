import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/student_card_model.dart';
import '../../data/repositories/student_card_repository.dart';

final studentCardRepositoryProvider =
    Provider<StudentCardRepository>((ref) => StudentCardRepository());

/// Carnet digital del estudiante autenticado (se carga al abrirlo).
final studentCardProvider =
    FutureProvider.autoDispose<StudentCardModel>((ref) async {
  final userId = ref.watch(currentUserIdProvider);
  if (userId == null) throw Exception('Sesión no disponible');
  return ref.watch(studentCardRepositoryProvider).getMyCard();
});
