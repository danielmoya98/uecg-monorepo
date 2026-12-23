import 'dart:async';
import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/network/offline_cache.dart';
import '../models/departure_models.dart';
import '../models/visitor_models.dart';

/// No se llegó al servidor. Se muestra como cualquier otro error.
class NoConnection implements Exception {
  const NoConnection(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Acceso a los endpoints de portería (`/departures/*`) del rol PORTERO.
class PorteroRepository {
  PorteroRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

  static String isoDate(DateTime day) =>
      '${day.year.toString().padLeft(4, '0')}-${day.month.toString().padLeft(2, '0')}-${day.day.toString().padLeft(2, '0')}';

  Future<T> _guard<T>(String fallback, Future<T> Function() run) async {
    try {
      return await run();
    } on DioException catch (e) {
      final message = apiErrorMessage(e, fallback);
      throw isNetworkError(e) ? NoConnection(message) : Exception(message);
    }
  }

  Map<String, dynamic> _object(dynamic body) {
    final data = unwrapApiData(body);
    return data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
  }

  /// Verifica un QR (carnet del alumno o pase temporal) y devuelve las reglas de retiro.
  Future<DepartureScanResult> verifyScan(String qrToken) => _guard('No se pudo verificar el código QR', () async {
        // Con la lista guardada no se hace esperar a la fila: verificar no cambia nada en el servidor.
        final hasList = await OfflineCache.copyOf(_cardsPath) != null;
        final request = _dio.post('/departures/verify-scan', data: {'qrToken': qrToken.trim()});
        final response = hasList
            ? await request.timeout(_scanWait, onTimeout: () => throw const NoConnection('Sin conexión con el servidor.'))
            : await request;
        return DepartureScanResult.fromJson(_object(response.data));
      });

  static const _cardsPath = '/departures/offline-cards';
  static const _scanWait = Duration(seconds: 6);
  static const _cardsMaxAge = Duration(minutes: 25);

  /// Actualiza la lista de carnets si hace falta y devuelve la fecha de la que queda guardada.
  Future<DateTime?> refreshOfflineCards() async {
    if (await OfflineCache.needsCopy(_cardsPath, _cardsMaxAge)) {
      try {
        await _dio.get(_cardsPath);
      } on DioException {
        // Sin red sigue valiendo la anterior; su fecha queda a la vista.
      }
    }
    return (await OfflineCache.copyOf(_cardsPath))?.at;
  }

  /// Reconoce un carnet sin internet. La lista no trae los códigos, solo su huella SHA-256.
  Future<OfflineScanResult> checkOffline(String qrToken) async {
    final code = qrToken.trim();
    if (code.startsWith('temp_pass_')) return const OfflineScanResult(OfflineScanStatus.temporaryPass);
    final copy = await OfflineCache.copyOf(_cardsPath);
    final cards = copy == null ? null : _object(copy.body)['cards'];
    if (cards is! List) return const OfflineScanResult(OfflineScanStatus.noList);
    final print = sha256.convert(utf8.encode(code)).toString().substring(0, 32);
    for (final card in cards.whereType<Map>()) {
      if (card['code'] != print) continue;
      return OfflineScanResult(
        OfflineScanStatus.valid,
        student: ScannedStudent.fromJson({'fullName': card['name'], 'classroom': card['classroom']}),
        listAt: copy!.at,
      );
    }
    return OfflineScanResult(OfflineScanStatus.unknown, listAt: copy!.at);
  }

  Future<DepartureReceipt> recordDeparture({
    required String studentId,
    required DepartureType type,
    required String pickedUpByName,
    required String relationship,
    String? pickedUpByCi,
    String? temporaryPassId,
    String? notes,
  }) =>
      _guard('No se pudo registrar la salida', () async {
        final response = await _dio.post('/departures/record', data: {
          'studentId': studentId,
          'departureType': type.apiValue,
          'pickedUpByName': pickedUpByName,
          'relationship': relationship,
          if (pickedUpByCi != null && pickedUpByCi.trim().isNotEmpty) 'pickedUpByCi': pickedUpByCi.trim(),
          if (temporaryPassId != null) 'temporaryPassId': temporaryPassId,
          if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        });
        return DepartureReceipt.fromJson(_object(response.data));
      });

  /// Salidas registradas en un día (por defecto hoy), paginadas.
  Future<DeparturesPage> history({DateTime? date, int page = 1, int limit = 50}) =>
      _guard('No se pudo cargar el historial', () async {
        final response = await _dio.get('/departures/history', queryParameters: {
          'date': isoDate(date ?? DateTime.now()),
          'page': page,
          'limit': limit,
        });
        final body = response.data;
        final raw = unwrapApiData(body);
        final list = raw is Map ? raw['data'] : raw;
        final meta = body is Map && body['meta'] is Map
            ? Map<String, dynamic>.from(body['meta'] as Map)
            : (raw is Map && raw['meta'] is Map ? Map<String, dynamic>.from(raw['meta'] as Map) : const <String, dynamic>{});
        final items = list is List
            ? list.whereType<Map>().map((e) => DepartureRecord.fromJson(Map<String, dynamic>.from(e))).toList()
            : <DepartureRecord>[];
        int asInt(dynamic v, int fallback) => v is num ? v.toInt() : fallback;
        return DeparturesPage(
          items: items,
          total: asInt(meta['total'], items.length),
          page: asInt(meta['page'], page),
          totalPages: asInt(meta['totalPages'], 1),
        );
      });

  /// Totales del día para el inicio del portero.
  Future<PorteroDailySummary> dailySummary({DateTime? date}) => _guard('No se pudo cargar el resumen del día', () async {
        final response = await _dio.get('/departures/summary', queryParameters: {
          'date': isoDate(date ?? DateTime.now()),
        });
        return PorteroDailySummary.fromJson(_object(response.data));
      });

  /// Control de pasillo: qué clase debería tener el alumno ahora. Queda registrado.
  Future<HallwayCheckResult> hallwayCheck(String qrToken, {bool hasHallwayPass = false, String? reason}) =>
      _guard('No se pudo verificar al estudiante', () async {
        final response = await _dio.post('/departures/hallway-check', data: {
          'qrToken': qrToken.trim(),
          'hasHallwayPass': hasHallwayPass,
          if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
        });
        return HallwayCheckResult.fromJson(_object(response.data));
      });

  /// Visitantes de hoy, los últimos primero.
  Future<List<VisitorModel>> visitors() => _guard('No se pudieron cargar los visitantes', () async {
        final items = _object((await _dio.get('/visitors')).data)['items'];
        return items is List
            ? items.whereType<Map>().map((e) => VisitorModel.fromJson(Map<String, dynamic>.from(e))).toList()
            : const [];
      });

  Future<void> registerVisitor({
    required String fullName,
    required String visiting,
    String ci = '',
    String reason = '',
  }) =>
      _guard('No se pudo registrar al visitante', () async {
        await _dio.post('/visitors', data: {
          'fullName': fullName.trim(),
          'visiting': visiting.trim(),
          if (ci.trim().isNotEmpty) 'ci': ci.trim(),
          if (reason.trim().isNotEmpty) 'reason': reason.trim(),
        });
      });

  Future<void> visitorExit(String id) => _guard('No se pudo registrar la salida', () async {
        await _dio.patch('/visitors/$id/exit');
      });

  /// Controles de pasillo de un día (más recientes primero).
  Future<List<HallwayCheckRecord>> hallwayChecks({DateTime? date, int limit = 100}) =>
      _guard('No se pudieron cargar los controles de pasillo', () async {
        final response = await _dio.get('/departures/hallway-checks', queryParameters: {
          'date': isoDate(date ?? DateTime.now()),
          'limit': limit,
        });
        final raw = unwrapApiData(response.data);
        final list = raw is Map ? raw['data'] : raw;
        if (list is! List) return const <HallwayCheckRecord>[];
        return list.whereType<Map>().map((e) => HallwayCheckRecord.fromJson(Map<String, dynamic>.from(e))).toList();
      });
}
