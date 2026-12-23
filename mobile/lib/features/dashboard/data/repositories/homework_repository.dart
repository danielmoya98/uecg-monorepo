import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/homework_models.dart';

/// Tareas que se entregan por la app.
class HomeworkRepository {
  final Dio _dio;

  HomeworkRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<T> _run<T>(Future<T> Function() request, String fallback) async {
    try {
      return await request();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    }
  }

  /// Del estudiante en sesión, o de un hijo si hay [childId].
  Future<List<Homework>> list(String? childId) => _run(
        () async => Homework.listFrom(
            unwrapApiData((await _dio.get(childId == null ? '/homework/mine' : '/homework/student/$childId')).data)),
        'No se pudieron cargar las tareas',
      );

  /// Entrega o cambia lo entregado. Sin [document], se conserva el anterior salvo [removeDocument].
  Future<void> submit(String id, {required String text, Uint8List? document, bool removeDocument = false}) {
    final fields = {'text': text.trim(), if (removeDocument) 'removeDocument': true};
    return _run(
      () => _dio.post(
        '/homework/$id/submission',
        data: document == null
            ? fields
            // La API reconoce el tipo por el contenido; el nombre no importa.
            : FormData.fromMap({...fields, 'file': MultipartFile.fromBytes(document, filename: 'tarea')}),
      ),
      'No se pudo entregar la tarea',
    );
  }

  Future<List<CourseHomework>> forAssignment(String assignmentId) => _run(
        () async => CourseHomework.listFrom(unwrapApiData((await _dio.get('/homework/assignments/$assignmentId')).data)),
        'No se pudieron cargar las entregas',
      );

  Future<HomeworkRoster> submissions(String id) => _run(() async {
        final data = unwrapApiData((await _dio.get('/homework/$id/submissions')).data);
        return HomeworkRoster.fromJson(data is Map ? Map<String, dynamic>.from(data) : const {});
      }, 'No se pudieron cargar las entregas');

  Future<void> sendFeedback(String submissionId, String feedback) => _run(
        () => _dio.post('/homework/submissions/$submissionId/feedback', data: {'feedback': feedback.trim()}),
        'No se pudo enviar el comentario',
      );

  Future<Uint8List> document(String submissionId) => fetchDocument(_dio, '/homework/submissions/$submissionId/document');

  Future<void> removeDocument(String submissionId) =>
      _run(() => _dio.delete('/homework/submissions/$submissionId/document'), 'No se pudo eliminar el archivo');
}
