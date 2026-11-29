import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/continuous_models.dart';

/// Evaluación continua (`/grades/continuous/*`) y cambios de nota (`/grades/change-requests*`).
class ContinuousAssessmentRepository {
  ContinuousAssessmentRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

  Future<T> _guard<T>(String fallback, Future<T> Function() run) async {
    try {
      return await run();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    }
  }

  String _date(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  Future<ContinuousBoard> getBoard(String assignmentId, String trimesterId) =>
      _guard('No se pudieron cargar las actividades', () async {
        final r = await _dio.get('/grades/continuous/items/assignment/$assignmentId/trimester/$trimesterId');
        return ContinuousBoard.fromJson(Map<String, dynamic>.from(unwrapApiData(r.data) as Map));
      });

  Future<void> createItem({
    required String assignmentId,
    required String trimesterId,
    required AssessmentDimension dimension,
    required String title,
    required DateTime activityDate,
    int maxScore = 100,
    String? description,
  }) =>
      _guard('No se pudo crear la actividad', () async {
        await _dio.post('/grades/continuous/items', data: {
          'teacherAssignmentId': assignmentId,
          'trimesterId': trimesterId,
          'dimension': dimension.apiValue,
          'title': title.trim(),
          'activityDate': _date(activityDate),
          'maxScore': maxScore,
          if (description != null && description.trim().isNotEmpty) 'description': description.trim(),
        });
      });

  Future<void> deleteItem(String itemId) => _guard('No se pudo eliminar la actividad', () async {
        await _dio.delete('/grades/continuous/items/$itemId');
      });

  /// Guarda las notas de una actividad. `score: null` deja al estudiante sin nota.
  Future<void> saveScores(String itemId, List<ContinuousScore> scores) =>
      _guard('No se pudieron guardar las notas de la actividad', () async {
        await _dio.put('/grades/continuous/items/$itemId/scores', data: {
          'scores': [
            for (final s in scores)
              {
                'enrollmentId': s.enrollmentId,
                if (s.isExempt) 'isExempt': true else if (s.score != null) 'score': s.score,
                if (s.notes != null && s.notes!.trim().isNotEmpty) 'notes': s.notes!.trim(),
              },
          ],
        });
      });

  /// Promedios por dimensión de cada estudiante (enrollmentId → promedio).
  Future<Map<String, ContinuousAverage>> getSummary(String assignmentId, String trimesterId) =>
      _guard('No se pudieron calcular los promedios', () async {
        final r = await _dio.get('/grades/continuous/summary/assignment/$assignmentId/trimester/$trimesterId');
        final data = unwrapApiData(r.data);
        if (data is! Map) return const {};
        return {
          for (final e in data.entries)
            if (e.value is Map) '${e.key}': ContinuousAverage.fromJson(Map<String, dynamic>.from(e.value as Map)),
        };
      });

  /// Lleva los promedios de las actividades a la libreta trimestral oficial.
  Future<void> syncToTrimester(String assignmentId, String trimesterId) =>
      _guard('No se pudieron consolidar las notas', () async {
        await _dio.post('/grades/continuous/sync', data: {'teacherAssignmentId': assignmentId, 'trimesterId': trimesterId});
      });

  // ── Cambio de nota con trimestre cerrado ────────────────────────────────

  Future<void> requestGradeChange({
    required String gradeId,
    required String reason,
    int? ser,
    int? saber,
    int? hacer,
    int? auto,
  }) =>
      _guard('No se pudo enviar la solicitud de cambio', () async {
        await _dio.post('/grades/change-requests', data: {
          'gradeId': gradeId,
          'reason': reason.trim(),
          if (ser != null) 'proposedSer': ser,
          if (saber != null) 'proposedSaber': saber,
          if (hacer != null) 'proposedHacer': hacer,
          if (auto != null) 'proposedAuto': auto,
        });
      });

  Future<List<GradeChangeRequestModel>> myChangeRequests() =>
      _guard('No se pudieron cargar tus solicitudes de cambio', () async {
        final r = await _dio.get('/grades/change-requests/mine');
        final data = unwrapApiData(r.data);
        return data is List
            ? data.whereType<Map>().map((e) => GradeChangeRequestModel.fromJson(Map<String, dynamic>.from(e))).toList()
            : const [];
      });
}
