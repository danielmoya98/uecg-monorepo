import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/annual_report_model.dart';
import '../models/grade_model.dart';

class GradesRepository {
  final Dio _dio;

  GradesRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Obtiene el boletín de calificaciones para el estudiante autenticado
  Future<GradesReportModel> getMyGrades() async {
    try {
      final response = await _dio.get('/grades/my-grades');
      final data = unwrapApiData(response.data);
      return GradesReportModel.fromJson(Map<String, dynamic>.from(data as Map));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener calificaciones'));
    } catch (e) {
      throw Exception('Error inesperado al cargar calificaciones: $e');
    }
  }

  /// Obtiene el boletín de calificaciones de un estudiante para el padre/tutor
  Future<GradesReportModel> getStudentGradesForGuardian(String studentId) async {
    try {
      final response = await _dio.get('/grades/student/$studentId');
      final data = response.data['data'] ?? response.data;
      return GradesReportModel.fromJson(data as Map<String, dynamic>);
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener calificaciones del alumno'));
    } catch (e) {
      throw Exception('Error inesperado al cargar calificaciones del alumno: $e');
    }
  }

  /// Boletín anual (cierre de gestión) del estudiante autenticado.
  Future<AnnualReportModel> getMyAnnualReport() => _annual('/annual-closure/my-report');

  /// Boletín anual de un hijo (tutor). La API valida el vínculo.
  Future<AnnualReportModel> getChildAnnualReport(String studentId) =>
      _annual('/annual-closure/student-report/$studentId');

  Future<AnnualReportModel> _annual(String path) async {
    try {
      final response = await _dio.get(path);
      final data = unwrapApiData(response.data);
      return AnnualReportModel.fromJson(Map<String, dynamic>.from(data as Map));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo cargar el boletín anual'));
    }
  }
}
