import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/grade_extension_request_model.dart';
import '../models/teacher_substitution_model.dart';

/// Gestiones del docente ante Dirección: prórrogas de notas e incidentes.
///
/// Endpoints: `POST/GET /grades/extension-requests(/mine)`,
/// `PATCH /grades/extension-requests/:id/cancel`, `POST /discipline/records`.
/// Las reglas (propiedad del curso, plazos, permisos) las valida la API.
class TeacherRequestsRepository {
  final Dio _dio;

  TeacherRequestsRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  dynamic _data(dynamic body) => unwrapApiData(unwrapApiData(body));

  Future<List<GradeExtensionRequestModel>> listMine() async {
    try {
      final response = await _dio.get('/grades/extension-requests/mine');
      final data = _data(response.data);
      final list = data is List ? data : const [];
      return list
          .whereType<Map>()
          .map((e) => GradeExtensionRequestModel.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudieron cargar tus solicitudes'));
    }
  }

  /// Suplencias que el docente cubre y las de sus materias (`GET /teacher-substitutions/mine`).
  Future<List<TeacherSubstitutionModel>> listMySubstitutions() async {
    try {
      final response = await _dio.get('/teacher-substitutions/mine');
      final data = _data(response.data);
      final list = data is List ? data : const [];
      return list
          .whereType<Map>()
          .map((e) => TeacherSubstitutionModel.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudieron cargar tus suplencias'));
    }
  }

  Future<void> createExtensionRequest({
    required String trimesterId,
    required String reason,
    String? teacherAssignmentId,
    DateTime? requestedUntil,
  }) async {
    try {
      await _dio.post('/grades/extension-requests', data: {
        'trimesterId': trimesterId,
        'reason': reason.trim(),
        if (teacherAssignmentId != null) 'teacherAssignmentId': teacherAssignmentId,
        if (requestedUntil != null) 'requestedUntil': requestedUntil.toUtc().toIso8601String(),
      });
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo enviar la solicitud'));
    }
  }

  Future<void> cancel(String id) async {
    try {
      await _dio.patch('/grades/extension-requests/$id/cancel');
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo cancelar la solicitud'));
    }
  }

  /// Reporta un incidente de conducta (queda en el kárdex disciplinario).
  Future<void> reportIncident({
    required String studentId,
    required String academicYearId,
    required String faultType, // LEVE | GRAVE | MUY_GRAVE
    required String title,
    required String description,
    String? location,
  }) async {
    try {
      await _dio.post('/discipline/records', data: {
        'studentId': studentId,
        'academicYearId': academicYearId,
        'faultType': faultType,
        'title': title.trim(),
        'description': description.trim(),
        if (location != null && location.trim().isNotEmpty) 'location': location.trim(),
        'incidentDate': DateTime.now().toUtc().toIso8601String(),
      });
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo registrar el incidente'));
    }
  }
}
