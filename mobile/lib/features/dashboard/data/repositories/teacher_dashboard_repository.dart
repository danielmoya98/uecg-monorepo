import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_error.dart';
import '../models/subject_risk_model.dart';
import '../models/teacher_course_model.dart';
import '../models/teacher_day_model.dart';
import '../models/teacher_year_summary_model.dart';

class TeacherDashboardRepository {
  final Dio _dio;

  TeacherDashboardRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Obtiene los cursos asignados al docente autenticado
  Future<List<TeacherCourseModel>> getAssignedCourses() async {
    try {
      // Intentamos primero consultar por asignaciones docentes (/teacher-assignments)
      final response = await _dio.get('/teacher-assignments');
      final data = response.data;

      final List<dynamic> items = data is Map && data.containsKey('data')
          ? data['data'] as List<dynamic>
          : (data is List ? data : []);

      if (items.isNotEmpty) {
        return items
            .map((item) => TeacherCourseModel.fromJson(item as Map<String, dynamic>))
            .toList();
      }

      // Fallback a /classrooms filtrado por el JWT del usuario
      final classroomsResponse = await _dio.get('/classrooms');
      final classroomsData = classroomsResponse.data;
      final List<dynamic> classroomItems = classroomsData is Map && classroomsData.containsKey('data')
          ? classroomsData['data'] as List<dynamic>
          : (classroomsData is List ? classroomsData : []);

      return classroomItems
          .map((item) => TeacherCourseModel.fromJson(item as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      final errorMessage = apiErrorMessage(e, 'Error al cargar los cursos asignados');
      throw Exception(errorMessage);
    } catch (e) {
      throw Exception('Error inesperado al obtener los cursos: $e');
    }
  }

  /// Estudiantes en riesgo en las materias del docente, lo urgente primero.
  Future<List<SubjectRisk>> getAtRisk() async {
    try {
      final data = unwrapApiData((await _dio.get('/early-alerts/mine')).data);
      final students = data is Map && data['students'] is List ? data['students'] as List : const [];
      return [
        for (final s in students.whereType<Map>()) SubjectRisk.fromJson(Map<String, dynamic>.from(s)),
      ];
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo cargar la lista'));
    }
  }

  /// Clases de hoy con su asistencia, y lo pendiente.
  Future<TeacherDay> getTeacherDay() async {
    try {
      final data = unwrapApiData((await _dio.get('/dashboard/teacher/day')).data);
      return TeacherDay.fromJson(data is Map ? Map<String, dynamic>.from(data) : const {});
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudieron cargar tus clases'));
    }
  }

  /// Panel del docente: si hay clases o está de vacaciones, con el resultado
  /// de la última gestión y la carga de la que viene.
  Future<TeacherDashboardStats> getTeacherStats() async {
    try {
      final response = await _dio.get('/dashboard/teacher');
      final data = response.data;
      return TeacherDashboardStats.fromJson(data is Map ? Map<String, dynamic>.from(data) : const {});
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al cargar el panel'));
    }
  }
}
