import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/attendance_summary_model.dart';

/// Asistencia del propio estudiante (`GET /attendance/my-summary`).
class StudentAttendanceRepository {
  final Dio _dio;

  StudentAttendanceRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// [month] en formato `YYYY-MM`; por defecto, el mes en curso.
  Future<AttendanceSummaryModel> getMySummary({String? month}) async {
    try {
      final response = await _dio.get(
        '/attendance/my-summary',
        queryParameters: {if (month != null) 'month': month},
      );
      final data = unwrapApiData(response.data);
      return AttendanceSummaryModel.fromJson(Map<String, dynamic>.from(data as Map));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener la asistencia'));
    } catch (e) {
      throw Exception('Error inesperado al cargar la asistencia: $e');
    }
  }
}
