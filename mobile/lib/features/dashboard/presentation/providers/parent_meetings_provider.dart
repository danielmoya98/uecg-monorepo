import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/parent_meeting_model.dart';
import '../../data/repositories/parent_meetings_repository.dart';

final parentMeetingsRepositoryProvider = Provider<ParentMeetingsRepository>((ref) {
  // Se recrea al cambiar de cuenta.
  ref.watch(currentUserIdProvider);
  return ParentMeetingsRepository();
});

/// Reuniones de hoy en adelante a las que está convocado el tutor.
final parentMeetingsProvider = FutureProvider.autoDispose<List<ParentMeeting>>(
  (ref) => ref.watch(parentMeetingsRepositoryProvider).mine(),
);
