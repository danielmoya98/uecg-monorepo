import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_error.dart';
import '../models/attendance_block_model.dart';
import '../models/institution_model.dart';

class AttendanceRepository {
  final Dio _dio;
  static const String _offlineQueueKey = 'uecg_offline_attendance_queue';

  AttendanceRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Obtiene los bloques de horario del día para el docente con caché offline
  Future<List<AttendanceDailyBlockModel>> getDailySchedule(String date) async {
    final prefs = await SharedPreferences.getInstance();
    final cacheKey = 'uecg_cache_schedule_$date';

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
    final cacheKey = 'uecg_cache_classroom_${classroomId}_${classPeriodId}_$date';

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
          'uecg_cache_classroom_${payload.classroomId}_${periodId}_${payload.date}';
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
  }) async {
    try {
      final payload = {
        'qrToken': qrToken,
        if (classroomId != null && classroomId.isNotEmpty)
          'classroomId': classroomId,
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
      final message =
          apiErrorMessage(e, 'Error al validar carnet QR');
      throw Exception(message);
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

  /// Retorna la cantidad de elementos pendientes de sincronizar
  Future<int> getPendingOfflineCount() async {
    final prefs = await SharedPreferences.getInstance();
    final currentQueue = prefs.getStringList(_offlineQueueKey) ?? [];
    return currentQueue.length;
  }

  /// Sincroniza todos los registros pendientes con el backend
  Future<int> syncOfflineQueue() async {
    final prefs = await SharedPreferences.getInstance();
    final queue = prefs.getStringList(_offlineQueueKey) ?? [];
    if (queue.isEmpty) return 0;

    int syncedCount = 0;
    final remainingQueue = <String>[];

    for (final rawJson in queue) {
      try {
        final map = jsonDecode(rawJson) as Map<String, dynamic>;
        final payload = BulkAttendancePayload.fromJson(map);
        await _dio.post('/attendance/bulk', data: payload.toJson());
        syncedCount++;
      } catch (e) {
        remainingQueue.add(rawJson);
      }
    }

    await prefs.setStringList(_offlineQueueKey, remainingQueue);
    return syncedCount;
  }
}
