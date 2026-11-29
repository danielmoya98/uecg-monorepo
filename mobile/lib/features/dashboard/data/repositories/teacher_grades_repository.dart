import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/teacher_grades_models.dart';

/// Notas trimestrales del docente con soporte sin conexión.
///
/// - Lectura: `GET /academic-years/current`, `GET /grades/assignment/:a/trimester/:t`.
///   La última planilla leída se guarda en el dispositivo para abrirla sin red.
/// - Escritura: `PATCH /grades/bulk`. Si no hay conexión, los cambios quedan en
///   una cola local (por usuario) y se envían al recuperar la red.
/// El servidor sigue siendo la autoridad: propiedad de la materia, rangos,
/// trimestre cerrado y cálculo del total se validan en la API.
class TeacherGradesRepository {
  final Dio _dio;
  final String _userId;

  TeacherGradesRepository({required String userId, Dio? dio})
      : _userId = userId,
        _dio = dio ?? ApiClient.dio;

  String get _queueKey => 'teacher_grades_queue_$_userId';
  String _sheetKey(String a, String t) => 'teacher_grades_sheet_${_userId}_${a}_$t';
  String get _yearKey => 'teacher_grades_year_$_userId';

  dynamic _data(dynamic body) => unwrapApiData(unwrapApiData(body));

  /// ¿El error indica falta de conexión (y no un rechazo del servidor)?
  static bool isConnectionError(Object error) {
    if (error is! DioException) return false;
    if (error.response != null) return false;
    return error.type == DioExceptionType.connectionError ||
        error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout ||
        error.type == DioExceptionType.unknown;
  }

  // ── Gestión y trimestres ────────────────────────────────────────────────
  Future<TeacherAcademicYear?> getCurrentYear() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final response = await _dio.get('/academic-years/current');
      final data = _data(response.data);
      if (data is! Map) return null;
      final map = Map<String, dynamic>.from(data);
      await prefs.setString(_yearKey, jsonEncode(map));
      return TeacherAcademicYear.fromJson(map);
    } on DioException catch (e) {
      final cached = prefs.getString(_yearKey);
      if (cached != null && isConnectionError(e)) {
        return TeacherAcademicYear.fromJson(Map<String, dynamic>.from(jsonDecode(cached) as Map));
      }
      throw Exception(apiErrorMessage(e, 'No se pudo cargar la gestión vigente'));
    }
  }

  // ── Planilla ────────────────────────────────────────────────────────────
  Future<GradeSheet> getSheet(String assignmentId, String trimesterId) async {
    final prefs = await SharedPreferences.getInstance();
    final pending = (await _readQueue())[_pendingKey(assignmentId, trimesterId)];

    List<dynamic> raw;
    var fromCache = false;
    try {
      final response = await _dio.get('/grades/assignment/$assignmentId/trimester/$trimesterId');
      final data = _data(response.data);
      raw = data is List ? data : const [];
      await prefs.setString(_sheetKey(assignmentId, trimesterId), jsonEncode(raw));
    } on DioException catch (e) {
      final cached = prefs.getString(_sheetKey(assignmentId, trimesterId));
      if (cached != null && isConnectionError(e)) {
        raw = jsonDecode(cached) as List<dynamic>;
        fromCache = true;
      } else {
        throw Exception(apiErrorMessage(e, 'No se pudo cargar la planilla de notas'));
      }
    }

    var rows = raw
        .whereType<Map>()
        .map((e) => GradeSheetRow.fromJson(Map<String, dynamic>.from(e)))
        .where((r) => r.enrollmentId.isNotEmpty)
        .toList();

    // Superpone los cambios que aún esperan sincronización.
    final pendingIds = <String>{};
    if (pending != null) {
      rows = rows.map((row) {
        final edits = pending.grades[row.enrollmentId];
        if (edits == null) return row;
        pendingIds.add(row.enrollmentId);
        return row.withScores({
          for (final f in GradeField.values)
            if (edits.containsKey(f.apiKey)) f: edits[f.apiKey],
        });
      }).toList();
    }
    return GradeSheet(rows: rows, fromCache: fromCache, pendingEnrollmentIds: pendingIds);
  }

  // ── Guardado ────────────────────────────────────────────────────────────
  /// Guarda las notas editadas. Devuelve `true` si se enviaron al servidor y
  /// `false` si quedaron en cola por falta de conexión.
  /// Lanza una excepción con mensaje legible si el servidor las rechaza.
  Future<bool> saveGrades({
    required String assignmentId,
    required String trimesterId,
    required Map<String, Map<String, int?>> grades,
    required bool publish,
  }) async {
    if (grades.isEmpty) return true;
    try {
      await _send(assignmentId, trimesterId, grades, publish);
      // La cola puede tener cambios antiguos del mismo curso: quedan obsoletos.
      await _removeFromQueue(_pendingKey(assignmentId, trimesterId));
      return true;
    } on DioException catch (e) {
      if (isConnectionError(e)) {
        await _enqueue(assignmentId, trimesterId, grades, publish);
        return false;
      }
      throw Exception(apiErrorMessage(e, 'No se pudieron guardar las notas'));
    }
  }

  Future<void> _send(
    String assignmentId,
    String trimesterId,
    Map<String, Map<String, int?>> grades,
    bool publish,
  ) {
    return _dio.patch('/grades/bulk', data: {
      'teacherAssignmentId': assignmentId,
      'trimesterId': trimesterId,
      'grades': [
        for (final entry in grades.entries)
          {
            'enrollmentId': entry.key,
            'teacherAssignmentId': assignmentId,
            'trimesterId': trimesterId,
            ...entry.value,
            if (publish) 'status': 'PUBLISHED',
          },
      ],
    });
  }

  // ── Cola sin conexión ───────────────────────────────────────────────────
  String _pendingKey(String a, String t) => '$a|$t';

  Future<Map<String, PendingGradeSheet>> _readQueue() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_queueKey);
    if (raw == null || raw.isEmpty) return {};
    try {
      final list = jsonDecode(raw) as List<dynamic>;
      final items = list
          .whereType<Map>()
          .map((e) => PendingGradeSheet.fromJson(Map<String, dynamic>.from(e)))
          .toList();
      return {for (final i in items) i.key: i};
    } catch (_) {
      return {};
    }
  }

  Future<void> _writeQueue(Map<String, PendingGradeSheet> queue) async {
    final prefs = await SharedPreferences.getInstance();
    if (queue.isEmpty) {
      await prefs.remove(_queueKey);
    } else {
      await prefs.setString(_queueKey, jsonEncode(queue.values.map((e) => e.toJson()).toList()));
    }
  }

  Future<void> _enqueue(
    String assignmentId,
    String trimesterId,
    Map<String, Map<String, int?>> grades,
    bool publish,
  ) async {
    final queue = await _readQueue();
    final key = _pendingKey(assignmentId, trimesterId);
    final existing = queue[key];
    final merged = <String, Map<String, int?>>{
      ...?existing?.grades.map((k, v) => MapEntry(k, {...v})),
    };
    grades.forEach((enrollmentId, edits) {
      merged[enrollmentId] = {...?merged[enrollmentId], ...edits};
    });
    queue[key] = PendingGradeSheet(
      assignmentId: assignmentId,
      trimesterId: trimesterId,
      publish: publish || (existing?.publish ?? false),
      queuedAt: DateTime.now(),
      grades: merged,
    );
    await _writeQueue(queue);
  }

  Future<void> _removeFromQueue(String key) async {
    final queue = await _readQueue();
    if (queue.remove(key) != null) await _writeQueue(queue);
  }

  Future<List<PendingGradeSheet>> getPending() async => (await _readQueue()).values.toList();

  Future<int> pendingCount() async => (await _readQueue()).length;

  Future<void> discardPending(String assignmentId, String trimesterId) =>
      _removeFromQueue(_pendingKey(assignmentId, trimesterId));

  /// Envía la cola. Detiene el proceso si no hay red; las planillas que el
  /// servidor rechaza (por ejemplo, trimestre cerrado) quedan marcadas con el
  /// motivo para que el docente decida (reintentar o descartar).
  Future<GradesSyncResult> syncPending() async {
    final queue = await _readQueue();
    if (queue.isEmpty) return const GradesSyncResult();

    var synced = 0;
    var rejected = 0;
    var offline = false;

    for (final item in queue.values.toList()) {
      try {
        await _send(item.assignmentId, item.trimesterId, item.grades, item.publish);
        queue.remove(item.key);
        synced++;
      } on DioException catch (e) {
        if (isConnectionError(e)) {
          offline = true;
          break;
        }
        rejected++;
        queue[item.key] = PendingGradeSheet(
          assignmentId: item.assignmentId,
          trimesterId: item.trimesterId,
          publish: item.publish,
          queuedAt: item.queuedAt,
          grades: item.grades,
          error: apiErrorMessage(e, 'El servidor rechazó los cambios'),
        );
      }
    }
    await _writeQueue(queue);
    return GradesSyncResult(synced: synced, rejected: rejected, offline: offline);
  }
}
