import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/student_observation_model.dart';

/// Observaciones de seguimiento. La API decide cuáles ve cada uno y quién escribe.
class StudentObservationsRepository {
  final Dio _dio;

  StudentObservationsRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<T> _run<T>(Future<T> Function() request, String fallback) async {
    try {
      return await request();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    }
  }

  Future<StudentObservations> list(String enrollmentId) => _run(() async {
        final data = unwrapApiData((await _dio.get('/student-observations/$enrollmentId')).data);
        return StudentObservations.fromJson(data is Map ? Map<String, dynamic>.from(data) : const {});
      }, 'No se pudieron cargar las observaciones');

  Future<void> create(String enrollmentId, {required String kind, required String text, String? subjectId}) => _run(
        () => _dio.post('/student-observations/$enrollmentId', data: {
          'kind': kind,
          'text': text.trim(),
          if (subjectId != null) 'subjectId': subjectId,
        }),
        'No se pudo guardar la observación',
      );

  Future<void> update(String id, {required String kind, required String text}) => _run(
        () => _dio.patch('/student-observations/$id', data: {'kind': kind, 'text': text.trim()}),
        'No se pudo corregir la observación',
      );

  Future<void> remove(String id) =>
      _run(() => _dio.delete('/student-observations/$id'), 'No se pudo borrar la observación');
}
