import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/advised_course_model.dart';

/// Vista del asesor de curso: `GET /my-classroom`, `GET /my-classroom/:id`,
/// `GET /my-classroom/students/:enrollmentId` y `POST .../notes`.
/// La API solo entrega los cursos que el docente asesora.
class CourseAdvisorRepository {
  final Dio _dio;

  CourseAdvisorRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<dynamic> _get(String path, String fallback) async {
    try {
      return unwrapApiData((await _dio.get(path)).data);
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    }
  }

  Map<String, dynamic> _map(dynamic data) => data is Map ? Map<String, dynamic>.from(data) : const {};

  Future<List<AdvisedCourse>> courses() async {
    final data = await _get('/my-classroom', 'No se pudo cargar tu curso');
    return (data is List ? data : const [])
        .whereType<Map>()
        .map((e) => AdvisedCourse.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<AdvisedCourseOverview> course(String id) async =>
      AdvisedCourseOverview.fromJson(_map(await _get('/my-classroom/$id', 'No se pudo cargar tu curso')));

  Future<AdvisedStudentDetail> student(String enrollmentId) async => AdvisedStudentDetail.fromJson(
      _map(await _get('/my-classroom/students/$enrollmentId', 'No se pudo cargar el estudiante')));

  Future<void> addNote(String enrollmentId, String note) async {
    try {
      await _dio.post('/my-classroom/students/$enrollmentId/notes', data: {'note': note.trim()});
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo guardar la nota'));
    }
  }
}
