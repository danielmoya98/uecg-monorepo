import 'dart:async';

import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/network/offline_cache.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';

class TimetablesRepository {
  final Dio _dio;

  TimetablesRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Obtiene el horario semanal completo del usuario autenticado (Docente, Estudiante o Tutor)
  Future<List<ScheduleSlotModel>> getMySchedule() async {
    try {
      final response = await _dio.get('/timetables/my-schedule');
      return _extractSlots(unwrapApiData(response.data));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener el horario'));
    } catch (e) {
      throw Exception('Error inesperado al cargar el horario: $e');
    }
  }

  /// Obtiene únicamente las clases del día actual para el usuario autenticado
  Future<List<ScheduleSlotModel>> getTodaySchedule() async {
    try {
      final response = await _dio.get('/timetables/today');
      unawaited(_keepWeekCopy());
      return _extractSlots(unwrapApiData(response.data));
    } on DioException catch (e) {
      if (isNetworkError(e)) {
        // Sin red y sin copia de hoy: sale de la copia de la semana.
        try {
          final weekday = DateTime.now().weekday;
          return (await getMySchedule()).where((s) => s.dayOfWeek == weekday).toList();
        } catch (_) {}
      }
      throw Exception(apiErrorMessage(e, 'Error al obtener el horario de hoy'));
    } catch (e) {
      throw Exception('Error inesperado al cargar el horario de hoy: $e');
    }
  }

  /// Guarda el horario semanal una vez al día, aunque nadie abra esa pantalla.
  Future<void> _keepWeekCopy() async {
    const path = '/timetables/my-schedule';
    try {
      if (await OfflineCache.needsCopy(path, const Duration(hours: 12))) await _dio.get(path);
    } catch (_) {}
  }

  /// La API responde `{ role, slots }` (estudiante/docente) o
  /// `{ role, children: [{ slots }] }` (tutor). La respuesta llega envuelta en
  /// `{ success, data }`, que [unwrapApiData] ya removió.
  List<ScheduleSlotModel> _extractSlots(dynamic data) {
    if (data is! Map) return [];

    List<dynamic>? rawSlots;
    if (data['slots'] is List) {
      rawSlots = data['slots'] as List<dynamic>;
    } else if (data['children'] is List &&
        (data['children'] as List<dynamic>).isNotEmpty) {
      final firstChild = (data['children'] as List<dynamic>).first;
      if (firstChild is Map && firstChild['slots'] is List) {
        rawSlots = firstChild['slots'] as List<dynamic>;
      }
    }

    return (rawSlots ?? const <dynamic>[])
        .whereType<Map>()
        .map((item) => ScheduleSlotModel.fromJson(Map<String, dynamic>.from(item)))
        .toList();
  }
}
