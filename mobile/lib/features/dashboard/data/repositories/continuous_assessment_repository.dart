import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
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
    ContinuousItemKind kind = ContinuousItemKind.activity,
    DateTime? dueDate,
    int maxScore = 100,
    String? description,
  }) =>
      _guard('No se pudo crear la actividad', () async {
        await _dio.post('/grades/continuous/items', data: {
          'teacherAssignmentId': assignmentId,
          'trimesterId': trimesterId,
          'dimension': dimension.apiValue,
          'kind': kind.apiValue,
          'title': title.trim(),
          'activityDate': _date(activityDate),
          if (kind == ContinuousItemKind.activity && dueDate != null) 'dueDate': _date(dueDate),
          'maxScore': maxScore,
          if (description != null && description.trim().isNotEmpty) 'description': description.trim(),
        });
      });

  Future<void> deleteItem(String itemId) => _guard('No se pudo eliminar la actividad', () async {
        await _dio.delete('/grades/continuous/items/$itemId');
      });

  /// Guarda el estado de cada estudiante: entregó (con nota), no entregó (cuenta 0),
  /// exento (no entra al promedio) o pendiente (borra el registro). La API
  /// recalcula la planilla y avisa a los tutores de los "no entregó".
  Future<void> saveScores(String itemId, List<ContinuousScore> scores) =>
      _guard('No se pudo guardar el registro de la actividad', () async {
        await _dio.put('/grades/continuous/items/$itemId/scores', data: {
          'scores': [
            for (final s in scores)
              {
                'enrollmentId': s.enrollmentId,
                'status': s.status.apiValue,
                if (s.status == ContinuousScoreStatus.delivered && s.score != null) 'score': s.score,
                if (s.notes != null && s.notes!.trim().isNotEmpty) 'notes': s.notes!.trim(),
              },
          ],
        });
      });

  /// Actividades del estudiante en sesión.
  Future<StudentActivities> myActivities() => _guard('No se pudieron cargar tus actividades', () async {
        final r = await _dio.get('/grades/continuous/my-activities');
        return StudentActivities.fromJson(unwrapApiData(r.data));
      });

  /// Actividades de un hijo (tutor).
  Future<StudentActivities> studentActivities(String studentId) =>
      _guard('No se pudieron cargar las actividades', () async {
        final r = await _dio.get('/grades/continuous/student/$studentId/activities');
        return StudentActivities.fromJson(unwrapApiData(r.data));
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

  // ── Cambio de nota con trimestre cerrado ────────────────────────────────

  Future<void> requestGradeChange({
    required String gradeId,
    required String reason,
    int? ser,
    int? saber,
    int? hacer,
    int? auto,
    Uint8List? document,
  }) =>
      _guard('No se pudo enviar la solicitud de cambio', () async {
        final fields = {
          'gradeId': gradeId,
          'reason': reason.trim(),
          if (ser != null) 'proposedSer': ser,
          if (saber != null) 'proposedSaber': saber,
          if (hacer != null) 'proposedHacer': hacer,
          if (auto != null) 'proposedAuto': auto,
        };
        await _dio.post(
          '/grades/change-requests',
          data: document == null
              ? fields
              : FormData.fromMap({
                  ...fields,
                  // La API reconoce el tipo por el contenido; el nombre no importa.
                  'file': MultipartFile.fromBytes(document, filename: 'respaldo'),
                }),
        );
      });

  /// Respaldo que el docente adjuntó a su solicitud.
  Future<Uint8List> changeRequestDocument(String id) => fetchDocument(_dio, '/grades/change-requests/$id/document');

  Future<List<GradeChangeRequestModel>> myChangeRequests() =>
      _guard('No se pudieron cargar tus solicitudes de cambio', () async {
        final r = await _dio.get('/grades/change-requests/mine');
        final data = unwrapApiData(r.data);
        return data is List
            ? data.whereType<Map>().map((e) => GradeChangeRequestModel.fromJson(Map<String, dynamic>.from(e))).toList()
            : const [];
      });
}
