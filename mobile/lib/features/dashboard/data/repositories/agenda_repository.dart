import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/agenda_models.dart';

/// Agenda de exámenes, tareas y eventos.
class AgendaRepository {
  final Dio _dio;

  AgendaRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<T> _run<T>(Future<T> Function() request, String fallback) async {
    try {
      return await request();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    }
  }

  /// Del estudiante en sesión, o de un hijo si hay [childId].
  Future<List<AgendaEntry>> upcoming(String? childId) => _run(
        () async {
          final response = await _dio.get(childId == null ? '/agenda/mine' : '/agenda/student/$childId');
          final now = DateTime.now();
          final today = DateTime(now.year, now.month, now.day);
          // Una copia sin conexión puede traer días que ya pasaron.
          return AgendaEntry.listFrom(unwrapApiData(response.data)).where((e) => !e.date.isBefore(today)).toList();
        },
        'No se pudo cargar la agenda',
      );

  Future<AssignmentAgenda> forAssignment(String assignmentId) => _run(() async {
        final data = unwrapApiData((await _dio.get('/agenda/assignments/$assignmentId')).data);
        return AssignmentAgenda.fromJson(data is Map ? Map<String, dynamic>.from(data) : const {});
      }, 'No se pudo cargar la agenda');

  Future<void> create(
    String assignmentId, {
    required AgendaKind kind,
    required String title,
    required DateTime date,
    String notes = '',
    String? submitTime,
    bool acceptsLate = false,
  }) =>
      _run(
        () => _dio.post('/agenda/assignments/$assignmentId', data: {
          'kind': kind == AgendaKind.exam ? 'EXAM' : 'TASK',
          'title': title.trim(),
          'date': '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}',
          if (notes.trim().isNotEmpty) 'notes': notes.trim(),
          if (submitTime != null) ...{'submitTime': submitTime, 'acceptsLate': acceptsLate},
        }),
        'No se pudo anotar',
      );

  Future<void> remove(String id) => _run(() => _dio.delete('/agenda/$id'), 'No se pudo quitar');
}
