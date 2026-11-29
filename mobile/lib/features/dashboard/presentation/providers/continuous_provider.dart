import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/continuous_models.dart';
import '../../data/repositories/continuous_assessment_repository.dart';

final continuousRepositoryProvider = Provider<ContinuousAssessmentRepository>((ref) => ContinuousAssessmentRepository());

typedef CourseTrimester = ({String assignmentId, String trimesterId});

/// Actividades y estudiantes del curso en el trimestre.
final continuousBoardProvider = FutureProvider.autoDispose.family<ContinuousBoard, CourseTrimester>(
  (ref, a) => ref.read(continuousRepositoryProvider).getBoard(a.assignmentId, a.trimesterId),
);

/// Promedios por dimensión y estado de consolidación.
final continuousSummaryProvider = FutureProvider.autoDispose.family<Map<String, ContinuousAverage>, CourseTrimester>(
  (ref, a) => ref.read(continuousRepositoryProvider).getSummary(a.assignmentId, a.trimesterId),
);

/// Solicitudes de cambio de nota del docente.
final myGradeChangeRequestsProvider = FutureProvider.autoDispose<List<GradeChangeRequestModel>>(
  (ref) => ref.read(continuousRepositoryProvider).myChangeRequests(),
);

/// Actividades del estudiante en sesión.
final myActivitiesProvider = FutureProvider.autoDispose<StudentActivities>(
  (ref) => ref.read(continuousRepositoryProvider).myActivities(),
);

/// Actividades de un hijo, para el tutor.
final childActivitiesProvider = FutureProvider.autoDispose.family<StudentActivities, String>(
  (ref, studentId) => ref.read(continuousRepositoryProvider).studentActivities(studentId),
);
