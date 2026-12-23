import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/survey_model.dart';
import '../../data/repositories/surveys_repository.dart';

final surveysRepositoryProvider = Provider<SurveysRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return SurveysRepository();
});

/// Encuestas abiertas para el tutor, respondidas o no.
final surveysProvider = FutureProvider.autoDispose<List<Survey>>(
  (ref) => ref.watch(surveysRepositoryProvider).mine(),
);
