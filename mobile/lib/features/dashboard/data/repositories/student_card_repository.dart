import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/student_card_model.dart';

/// Carnet digital del propio estudiante (`GET /identity/my-card`).
class StudentCardRepository {
  final Dio _dio;

  StudentCardRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<StudentCardModel> getMyCard() async {
    try {
      final response = await _dio.get('/identity/my-card');
      final data = unwrapApiData(response.data);
      return StudentCardModel.fromJson(Map<String, dynamic>.from(data as Map));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener tu carnet'));
    } catch (e) {
      throw Exception('Error inesperado al cargar tu carnet: $e');
    }
  }
}
