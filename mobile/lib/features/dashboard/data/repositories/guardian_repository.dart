import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/attendance_summary_model.dart';
import '../models/guardian_models.dart';
import '../models/schedule_slot_model.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// Datos del tutor y de sus hijos (`/guardians/...`, `/timetables/my-schedule`,
/// `/departures/students/:id/autonomous-departure`).
class GuardianRepository {
  final Dio _dio;

  GuardianRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Desenvuelve `{success,data}` hasta 2 veces (el servicio ya envuelve y el
  /// interceptor global vuelve a envolver).
  dynamic _data(dynamic body) => unwrapApiData(unwrapApiData(body));

  Future<T> _guard<T>(String fallback, Future<T> Function() run) async {
    try {
      return await run();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    } catch (e) {
      throw Exception('$fallback: $e');
    }
  }

  Future<GuardianProfileModel> getProfile() => _guard(tr('Error al obtener tu perfil'), () async {
        final response = await _dio.get('/guardians/me');
        return GuardianProfileModel.fromJson(
          Map<String, dynamic>.from(_data(response.data) as Map),
        );
      });

  /// Contacto de la institución; null si aún no está configurada.
  Future<InstitutionContactModel?> getInstitutionContact() =>
      _guard(tr('Error al obtener los datos de la institución'), () async {
        final response = await _dio.get('/institutions/current');
        final data = _data(_data(response.data));
        if (data is! Map) return null;
        return InstitutionContactModel.fromJson(Map<String, dynamic>.from(data));
      });

  Future<AttendanceSummaryModel> getAttendanceSummary(String childId, {String? month}) =>
      _guard(tr('Error al obtener la asistencia'), () async {
        final response = await _dio.get(
          '/guardians/students/$childId/attendance-summary',
          queryParameters: {if (month != null) 'month': month},
        );
        return AttendanceSummaryModel.fromJson(
          Map<String, dynamic>.from(unwrapApiData(response.data) as Map),
        );
      });

  Future<StudentDisciplineModel> getDiscipline(String childId) =>
      _guard(tr('Error al obtener la conducta'), () async {
        final response = await _dio.get('/guardians/students/$childId/discipline');
        return StudentDisciplineModel.fromJson(
          Map<String, dynamic>.from(unwrapApiData(response.data) as Map),
        );
      });

  Future<List<JustificationRequestModel>> getJustifications(String childId) =>
      _guard(tr('Error al obtener las justificaciones'), () async {
        final response = await _dio.get('/guardians/students/$childId/justifications');
        final data = unwrapApiData(response.data);
        final list = data is List ? data : const <dynamic>[];
        return list
            .whereType<Map>()
            .map((e) => JustificationRequestModel.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });

  /// Falta más antigua que aún se puede justificar (plazo de 5 días hábiles).
  /// Devuelve null si la API no responde: la validación final la hace el servidor.
  Future<DateTime?> getJustificationEarliestDate(String childId) async {
    try {
      final response = await _dio.get('/guardians/students/$childId/justifications/window');
      final data = unwrapApiData(response.data);
      final raw = data is Map ? data['earliestDate'] : null;
      return raw is String ? DateTime.tryParse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> requestJustification(
    String childId, {
    required DateTime startDate,
    required DateTime endDate,
    required String reason,
    Uint8List? document,
  }) =>
      _guard(tr('No se pudo enviar la solicitud'), () async {
        String fmt(DateTime d) =>
            '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
        final fields = {'startDate': fmt(startDate), 'endDate': fmt(endDate), 'reason': reason};
        await _dio.post(
          '/guardians/students/$childId/justifications',
          data: document == null
              ? fields
              : FormData.fromMap({
                  ...fields,
                  // La API reconoce el tipo por el contenido; el nombre no importa.
                  'file': MultipartFile.fromBytes(document, filename: 'certificado'),
                }),
        );
      });

  /// Certificado que se adjuntó a una solicitud del hijo.
  Future<Uint8List> getJustificationDocument(String childId, String id) =>
      fetchDocument(_dio, '/guardians/students/$childId/justifications/$id/document');

  Future<WeeklyDigestModel> getWeeklyDigest() =>
      _guard(tr('Error al obtener el resumen semanal'), () async {
        final response = await _dio.get('/weekly-digest/mine');
        return WeeklyDigestModel.fromJson(Map<String, dynamic>.from(unwrapApiData(response.data) as Map));
      });

  Future<void> setWeeklyDigest(bool enabled) => _guard(
        tr('No se pudo guardar el cambio'),
        () => _dio.patch('/weekly-digest/mine', data: {'enabled': enabled}),
      );

  Future<List<HolidayModel>> getHolidays() => _guard(tr('Error al obtener los feriados'), () async {
        final response = await _dio.get('/guardians/holidays');
        final data = unwrapApiData(response.data);
        final list = data is List ? data : const <dynamic>[];
        return list
            .whereType<Map>()
            .map((e) => HolidayModel.fromJson(Map<String, dynamic>.from(e)))
            .toList()
          ..sort((a, b) => a.date.compareTo(b.date));
      });

  /// Horario del hijo: `GET /timetables/my-schedule` devuelve `children[]` para tutores.
  Future<List<ScheduleSlotModel>> getChildSchedule(String childId) =>
      _guard(tr('Error al obtener el horario'), () async {
        final response = await _dio.get('/timetables/my-schedule');
        final data = unwrapApiData(response.data);
        if (data is! Map) return const <ScheduleSlotModel>[];
        final children = data['children'] is List ? data['children'] as List<dynamic> : const <dynamic>[];
        for (final child in children.whereType<Map>()) {
          final student = child['student'];
          if (student is Map && student['id']?.toString() == childId) {
            final slots = child['slots'] is List ? child['slots'] as List<dynamic> : const <dynamic>[];
            return slots
                .whereType<Map>()
                .map((e) => ScheduleSlotModel.fromJson(Map<String, dynamic>.from(e)))
                .toList();
          }
        }
        return const <ScheduleSlotModel>[];
      });

  Future<bool> setAutonomousDeparture(String childId, bool allows) =>
      _guard(tr('No se pudo actualizar el retiro autónomo'), () async {
        final response = await _dio.patch(
          '/departures/students/$childId/autonomous-departure',
          data: {'allowsAutonomousDeparture': allows},
        );
        final data = unwrapApiData(response.data);
        if (data is Map && data['allowsAutonomousDeparture'] is bool) {
          return data['allowsAutonomousDeparture'] as bool;
        }
        return allows;
      });
}
