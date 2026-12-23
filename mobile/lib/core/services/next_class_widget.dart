import 'dart:convert';
import 'dart:io' show Platform;

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../network/api_client.dart';
import '../network/api_error.dart';
import '../utils/grade_formatter.dart';

/// Widget «Próxima clase» de la pantalla de inicio (Android): le entrega las clases de los
/// próximos días y el widget elige cuál mostrar según la hora, también sin internet.
///
/// No recibe el nombre del estudiante, notas ni avisos, y se vacía al cerrar sesión. Nunca lanza.
class NextClassWidget {
  NextClassWidget._();

  static const _channel = MethodChannel('uecg/next_class');
  static const _roles = {'ESTUDIANTE', 'DOCENTE', 'PROFESOR'};

  /// Al volver a la app no se pide de nuevo antes de este tiempo.
  static const _every = Duration(minutes: 30);

  @visibleForTesting
  static bool supported = !kIsWeb && Platform.isAndroid;

  static DateTime? _syncedAt;

  /// Cambia al vaciar: una respuesta que se pidió antes ya no se guarda.
  static int _session = 0;

  static Future<void> sync(String? role, {Dio? dio}) async {
    if (!supported || role == null) return;
    if (!_roles.contains(role)) return clear();
    final last = _syncedAt;
    if (last != null && DateTime.now().difference(last) < _every) return;
    final session = _session;
    _syncedAt = DateTime.now();
    try {
      final response = await (dio ?? ApiClient.dio).get('/timetables/upcoming');
      final data = Map<String, dynamic>.from(unwrapApiData(response.data) as Map);
      if (session != _session) return;
      await _channel.invokeMethod<void>('save', jsonEncode(payload(data)));
    } catch (_) {
      // Sin red sigue con lo guardado; se intenta otra vez al volver a la app.
      if (session == _session) _syncedAt = null;
    }
  }

  static Future<void> clear() async {
    _session++;
    _syncedAt = null;
    if (!supported) return;
    try {
      await _channel.invokeMethod<void>('clear');
    } catch (_) {}
  }

  /// Respuesta de la API → lo que dibuja el widget, con los textos ya armados.
  @visibleForTesting
  static Map<String, Object?> payload(Map<String, dynamic> data) {
    int millis(Object? iso) => DateTime.parse(iso.toString()).millisecondsSinceEpoch;
    final teacher = data['role'] == 'DOCENTE';
    return {
      'until': millis(data['until']),
      'classes': [
        for (final c in (data['classes'] as List).cast<Map>())
          {
            'start': millis(c['startsAt']),
            'end': millis(c['endsAt']),
            'title': c['subject'],
            'detail': [
              if (teacher) '${GradeFormatter.format(c['grade'] as String?)} ${c['section'] ?? ''}'.trim(),
              c['room'],
              if (!teacher) c['teacher'],
            ].where((t) => t != null && t != '').join(' · '),
          },
      ],
    };
  }
}
