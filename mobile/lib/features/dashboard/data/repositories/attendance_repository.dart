import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_error.dart';
import '../models/attendance_block_model.dart';
import '../models/institution_model.dart';

/// Resultado de subir la cola offline.
class OfflineSyncResult {
  final int synced;
  final int pending;

  /// Registros que el servidor rechazó (sin permiso, fecha cerrada…): no se reintentan.
  final List<String> rejected;

  const OfflineSyncResult({this.synced = 0, this.pending = 0, this.rejected = const []});
}

class AttendanceRepository {
  final Dio _dio;

  /// La cola y la caché son de cada usuario: si otro docente inicia sesión en el mismo
  /// teléfono, no envía (ni ve) la asistencia que marcó el anterior.
  final String? _userId;

  /// Clave antigua, sin usuario (versiones previas de la app).
  static const String legacyQueueKey = 'uecg_offline_attendance_queue';

  AttendanceRepository({Dio? dio, String? userId})
      : _dio = dio ?? ApiClient.dio,
        _userId = userId;

  String get _scope => _userId == null ? '' : '${_userId}_';
  String get _offlineQueueKey => _userId == null ? legacyQueueKey : '${legacyQueueKey}_$_userId';
  String get _rejectedKey => 'uecg_offline_attendance_rejected_$_scope';

  /// Obtiene los bloques de horario del día para el docente con caché offline
  Future<List<AttendanceDailyBlockModel>> getDailySchedule(String date) async {
    final prefs = await SharedPreferences.getInstance();
    final cacheKey = 'uecg_cache_schedule_$_scope$date';

    try {
      final response = await _dio.get('/attendance/schedule', queryParameters: {
        'date': date,
      });

      final data = response.data;
      final list = data is List
          ? data
          : (data is Map && data.containsKey('data') ? data['data'] as List : []);

      // Guardamos en caché local para contingencia offline
      await prefs.setString(cacheKey, jsonEncode(list));

      return list
          .map((item) =>
              AttendanceDailyBlockModel.fromJson(item as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      // Si falla la red, intentamos recuperar de la caché
      final cached = prefs.getString(cacheKey);
      if (cached != null) {
        final list = jsonDecode(cached) as List;
        return list
            .map((item) => AttendanceDailyBlockModel.fromJson(
                item as Map<String, dynamic>))
            .toList();
      }
      final message =
          apiErrorMessage(e, 'Error al obtener horario del día');
      throw Exception(message);
    } catch (e) {
      final cached = prefs.getString(cacheKey);
      if (cached != null) {
        final list = jsonDecode(cached) as List;
        return list
            .map((item) => AttendanceDailyBlockModel.fromJson(
                item as Map<String, dynamic>))
            .toList();
      }
      throw Exception('Error al cargar horario: $e');
    }
  }

  /// Obtiene los alumnos y el estado de asistencia de un curso/periodo con soporte offline
  Future<List<ClassroomStudentAttendanceModel>> getClassroomAttendance({
    required String classroomId,
    required String classPeriodId,
    required String date,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final cacheKey = 'uecg_cache_classroom_$_scope${classroomId}_${classPeriodId}_$date';

    try {
      final response =
          await _dio.get('/attendance/classroom', queryParameters: {
        'classroomId': classroomId,
        'classPeriodId': classPeriodId,
        'date': date,
      });

      final data = response.data;
      final list = data is List
          ? data
          : (data is Map && data.containsKey('data') ? data['data'] as List : []);

      // Respaldamos en caché local
      await prefs.setString(cacheKey, jsonEncode(list));

      return list
          .map((item) => ClassroomStudentAttendanceModel.fromJson(
              item as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      final cached = prefs.getString(cacheKey);
      if (cached != null) {
        final list = jsonDecode(cached) as List;
        return list
            .map((item) => ClassroomStudentAttendanceModel.fromJson(
                item as Map<String, dynamic>))
            .toList();
      }
      final message = apiErrorMessage(e, 'Error al obtener lista de estudiantes del aula');
      throw Exception(message);
    } catch (e) {
      final cached = prefs.getString(cacheKey);
      if (cached != null) {
        final list = jsonDecode(cached) as List;
        return list
            .map((item) => ClassroomStudentAttendanceModel.fromJson(
                item as Map<String, dynamic>))
            .toList();
      }
      throw Exception('Error al cargar lista: $e');
    }
  }

  /// Guarda la lista masiva de asistencia en el backend (o encola localmente si no hay conexión)
  Future<void> saveBulkAttendance(BulkAttendancePayload payload) async {
    try {
      await _dio.post('/attendance/bulk', data: payload.toJson());
      // Si se envió exitosamente con red, actualizamos el caché local del aula
      await _updateClassroomCache(payload);
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionError ||
          e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout) {
        await enqueueOfflineBulk(payload);
        await _updateClassroomCache(payload);
        return;
      }
      final message =
          apiErrorMessage(e, 'Error al guardar asistencia masiva');
      throw Exception(message);
    } catch (e) {
      await enqueueOfflineBulk(payload);
      await _updateClassroomCache(payload);
    }
  }

  /// Actualiza la caché local de los alumnos con los estados recién marcados
  Future<void> _updateClassroomCache(BulkAttendancePayload payload) async {
    final prefs = await SharedPreferences.getInstance();
    for (final periodId in payload.classPeriodIds) {
      final cacheKey =
          'uecg_cache_classroom_$_scope${payload.classroomId}_${periodId}_${payload.date}';
      final cached = prefs.getString(cacheKey);
      if (cached != null) {
        final list = (jsonDecode(cached) as List).cast<Map<String, dynamic>>();
        final statusMap = {
          for (var r in payload.records) r['enrollmentId']: r['status']
        };

        for (var student in list) {
          final eid = student['enrollmentId'];
          if (statusMap.containsKey(eid)) {
            student['currentStatus'] = statusMap[eid];
          }
        }
        await prefs.setString(cacheKey, jsonEncode(list));
      }
    }
  }

  /// Envía escaneo QR
  Future<QRAttendanceResultModel> scanQR({
    required String qrToken,
    required List<String> classPeriodIds,
    String? classroomId,
    String? teacherAssignmentId,
  }) async {
    try {
      final payload = {
        'qrToken': qrToken,
        if (classroomId != null && classroomId.isNotEmpty)
          'classroomId': classroomId,
        if (teacherAssignmentId != null && teacherAssignmentId.isNotEmpty)
          'teacherAssignmentId': teacherAssignmentId,
        'method': 'QR',
        'classPeriodIds': classPeriodIds,
        if (classPeriodIds.isNotEmpty) 'classPeriodId': classPeriodIds.first,
      };

      final response = await _dio.post('/attendance/scan', data: payload);
      final data = response.data;
      final map = data is Map<String, dynamic> && data.containsKey('data')
          ? data['data'] as Map<String, dynamic>
          : data as Map<String, dynamic>;
      return QRAttendanceResultModel.fromJson(map);
    } on DioException catch (e) {
      throw ScanRejected(
        apiErrorMessage(e, 'Error al validar carnet QR'),
        apiErrorCode(e),
      );
    }
  }

  // ==========================================
  // 🛡️ COLA DE CONTINGENCIA OFFLINE
  // ==========================================

  /// Encola un guardado masivo para sincronización posterior
  Future<void> enqueueOfflineBulk(BulkAttendancePayload payload) async {
    final prefs = await SharedPreferences.getInstance();
    final currentQueue = prefs.getStringList(_offlineQueueKey) ?? [];
    currentQueue.add(jsonEncode(payload.toJson()));
    await prefs.setStringList(_offlineQueueKey, currentQueue);
  }

  /// La cola antigua no sabía de quién era: se adopta una vez por el usuario actual.
  /// Si no le corresponde, el servidor la rechaza y queda como "rechazada" (no se reintenta).
  Future<void> _adoptLegacyQueue(SharedPreferences prefs) async {
    if (_userId == null) return;
    final legacy = prefs.getStringList(legacyQueueKey);
    if (legacy == null || legacy.isEmpty) return;
    final mine = prefs.getStringList(_offlineQueueKey) ?? [];
    await prefs.setStringList(_offlineQueueKey, [...legacy, ...mine]);
    await prefs.remove(legacyQueueKey);
  }

  /// Retorna la cantidad de elementos pendientes de sincronizar
  Future<int> getPendingOfflineCount() async {
    final prefs = await SharedPreferences.getInstance();
    await _adoptLegacyQueue(prefs);
    final currentQueue = prefs.getStringList(_offlineQueueKey) ?? [];
    return currentQueue.length;
  }

  /// Rechazos guardados para mostrarlos al docente hasta que los descarte.
  Future<List<String>> getRejected() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getStringList(_rejectedKey) ?? [];
  }

  Future<void> clearRejected() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_rejectedKey);
  }

  /// ¿El error es definitivo (el servidor respondió que no) y no tiene sentido reintentar?
  static bool isPermanentRejection(Object error) {
    if (error is! DioException) return false;
    final code = error.response?.statusCode;
    if (code == null) return false;
    // 401: sesión vencida (se reintenta tras volver a entrar); 408/429: transitorios.
    return code >= 400 && code < 500 && code != 401 && code != 408 && code != 429;
  }

  static String _describe(BulkAttendancePayload p) => 'Asistencia del ${p.date}';

  /// Sincroniza los registros pendientes. Los rechazados por el servidor salen de la cola
  /// y se guardan con su motivo; los fallos de conexión o del servidor se reintentan.
  Future<OfflineSyncResult> syncOfflineQueue() async {
    final prefs = await SharedPreferences.getInstance();
    await _adoptLegacyQueue(prefs);
    final queue = prefs.getStringList(_offlineQueueKey) ?? [];
    if (queue.isEmpty) return const OfflineSyncResult();

    int syncedCount = 0;
    final remainingQueue = <String>[];
    final rejected = <String>[];

    for (final rawJson in queue) {
      BulkAttendancePayload? payload;
      try {
        final map = jsonDecode(rawJson) as Map<String, dynamic>;
        payload = BulkAttendancePayload.fromJson(map);
        await _dio.post('/attendance/bulk', data: payload.toJson());
        syncedCount++;
      } catch (e) {
        if (payload == null) {
          rejected.add('Un registro guardado estaba dañado y se descartó.');
        } else if (isPermanentRejection(e)) {
          rejected.add('${_describe(payload)}: ${apiErrorMessage(e, 'el servidor no la aceptó')}');
        } else {
          remainingQueue.add(rawJson);
        }
      }
    }

    await prefs.setStringList(_offlineQueueKey, remainingQueue);
    if (rejected.isNotEmpty) {
      final previous = prefs.getStringList(_rejectedKey) ?? [];
      await prefs.setStringList(_rejectedKey, [...previous, ...rejected]);
    }
    return OfflineSyncResult(synced: syncedCount, pending: remainingQueue.length, rejected: rejected);
  }
}

/// Lectura QR rechazada por la API, con su código (p. ej. `STUDENT_NOT_IN_CLASS`,
/// `SCAN_TOO_EARLY`, `SCAN_CLASS_ENDED`) para mostrar el aviso adecuado.
class ScanRejected implements Exception {
  final String message;
  final String? code;
  const ScanRejected(this.message, this.code);

  bool get isForeignStudent => code == 'STUDENT_NOT_IN_CLASS';

  @override
  String toString() => message;
}
