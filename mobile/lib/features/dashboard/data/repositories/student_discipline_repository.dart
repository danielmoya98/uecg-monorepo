import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/student_discipline_model.dart';

/// Kárdex disciplinario del propio estudiante (`GET /discipline/my-records`).
class StudentDisciplineRepository {
  final Dio _dio;

  StudentDisciplineRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<StudentDisciplineModel> getMyRecords() async {
    try {
      final response = await _dio.get('/discipline/my-records');
      final data = unwrapApiData(response.data);
      return StudentDisciplineModel.fromJson(Map<String, dynamic>.from(data as Map));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener tu conducta'));
    } catch (e) {
      throw Exception('Error inesperado al cargar tu conducta: $e');
    }
  }
}
