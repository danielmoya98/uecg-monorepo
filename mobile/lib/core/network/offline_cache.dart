import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' show DateUtils;

import '../services/secure_storage_service.dart';

/// Falló la red, no el servidor: no hubo respuesta.
bool isNetworkError(DioException e) =>
    e.response == null &&
    switch (e.type) {
      DioExceptionType.connectionError ||
      DioExceptionType.connectionTimeout ||
      DioExceptionType.receiveTimeout ||
      DioExceptionType.sendTimeout =>
        true,
      DioExceptionType.unknown => e.error is IOException,
      _ => false,
    };

typedef _Copy = ({DateTime at, Object? body});

/// Última copia de lo que se puede consultar sin conexión: horario, agenda, calendario, notas
/// y, en portería, los carnets vigentes.
///
/// Se guarda sola con cada respuesta correcta y se usa solo si falla la red; un error del
/// servidor se muestra tal cual. Va en el almacenamiento cifrado, pertenece a una cuenta y
/// se borra al cerrar sesión.
class OfflineCache {
  OfflineCache._();

  static final _cacheable = RegExp(
    r'^/(timetables/(my-schedule|today)|calendar-seasons/current|agenda/(mine|student/[^/]+)'
    r'|guardians/(me|holidays)|grades/(my-grades|student/[^/]+)|departures/offline-cards)$',
  );

  /// Solo valen el mismo día: son «lo de hoy».
  static const _sameDay = {'/timetables/today', '/calendar-seasons/current'};

  static const _writeDelay = Duration(seconds: 1);

  static String? _owner;
  static Map<String, _Copy> _copies = {};
  static Future<void>? _loading;
  static Timer? _writeTimer;

  static final Map<String, DateTime> _served = {};

  /// Fecha de la copia más antigua que se está mostrando; null si todo está al día.
  static final ValueNotifier<DateTime?> servedSince = ValueNotifier(null);

  /// Cambia cuando el servidor responde mientras aún se muestran copias.
  static final ValueNotifier<int> serverIsBack = ValueNotifier(0);

  /// Dueño del token (`sub` del JWT). Sin sesión no se guarda ni se lee nada.
  static String? _ownerOf(String? token) {
    final parts = token?.split('.');
    if (parts == null || parts.length != 3) return null;
    try {
      final payload = jsonDecode(utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))));
      return payload is Map ? payload['sub']?.toString() : null;
    } catch (_) {
      return null;
    }
  }

  static String? get _currentOwner => _ownerOf(SecureStorageService.currentToken);

  static bool _applies(RequestOptions o) => o.method == 'GET' && _cacheable.hasMatch(o.path);

  /// Carga las copias de [owner]; las de otra cuenta se descartan.
  static Future<void> _use(String owner) async {
    if (_owner != owner) {
      _owner = owner;
      _copies = {};
      _loading = _load(owner);
    }
    await _loading;
  }

  static Future<void> _load(String owner) async {
    final raw = await SecureStorageService.getOfflineCopies();
    if (raw == null) return;
    try {
      final data = jsonDecode(utf8.decode(gzip.decode(base64.decode(raw)))) as Map<String, dynamic>;
      if (data['owner'] != owner || _owner != owner) return;
      for (final MapEntry(:key, :value) in (data['copies'] as Map<String, dynamic>).entries) {
        // Lo que ya llegó de la red mientras se leía es más nuevo.
        _copies.putIfAbsent(key, () => (at: DateTime.parse(value['at'] as String), body: value['body']));
      }
    } catch (_) {
      // Copia ilegible: se reemplaza con la siguiente respuesta.
    }
  }

  static Future<void> save(Response<dynamic> response) async {
    final request = response.requestOptions;
    if (response.statusCode != 200) return;
    if (_served.isNotEmpty) {
      _served.remove(request.path);
      _publish();
      if (_served.isNotEmpty) serverIsBack.value++;
    }
    if (!_applies(request)) return;
    // Quien pidió, no quien tiene la sesión ahora: pudo cambiar mientras respondía.
    final owner = _ownerOf(request.headers['Authorization']?.toString().replaceFirst('Bearer ', ''));
    if (owner == null || owner != _currentOwner) return;
    await _use(owner);
    if (_owner != owner) return;
    _copies[request.path] = (at: DateTime.now(), body: response.data);
    _writeTimer?.cancel();
    _writeTimer = Timer(_writeDelay, _write);
  }

  static Future<void> _write() async {
    final owner = _owner;
    if (owner == null) return;
    final packed = await compute(_pack, {
      'owner': owner,
      'copies': {
        for (final MapEntry(:key, :value) in _copies.entries)
          key: {'at': value.at.toIso8601String(), 'body': value.body},
      },
    });
    // Si se cerró la sesión mientras se preparaba, no se vuelve a escribir.
    if (owner == _currentOwner) await SecureStorageService.saveOfflineCopies(packed);
  }

  static String _pack(Map<String, Object?> data) => base64.encode(gzip.encode(utf8.encode(jsonEncode(data))));

  /// Copia para una petición que falló por la red, o null.
  static Future<Response<dynamic>?> answer(RequestOptions request) async {
    if (!_applies(request)) return null;
    final copy = await _find(request.path);
    if (copy == null) return null;
    _served[request.path] = copy.at;
    _publish();
    return Response<dynamic>(requestOptions: request, statusCode: 200, data: copy.body);
  }

  static Future<_Copy?> _find(String path) async {
    final owner = _currentOwner;
    if (owner == null) return null;
    await _use(owner);
    final copy = _copies[path];
    if (copy == null || (_sameDay.contains(path) && !DateUtils.isSameDay(copy.at, DateTime.now()))) return null;
    return copy;
  }

  /// La copia guardada de [path] y su fecha, sin pedir nada a la red.
  static Future<({DateTime at, Object? body})?> copyOf(String path) => _find(path);

  /// Con sesión abierta y sin una copia reciente de [path].
  static Future<bool> needsCopy(String path, Duration maxAge) async {
    if (_currentOwner == null) return false;
    final copy = await _find(path);
    return copy == null || DateTime.now().difference(copy.at) > maxAge;
  }

  static void _publish() =>
      servedSince.value = _served.isEmpty ? null : _served.values.reduce((a, b) => a.isBefore(b) ? a : b);

  /// Antes de volver a pedir todo: lo que siga sin red se volverá a anotar.
  static void clearServed() {
    _served.clear();
    _publish();
  }

  /// Al cerrar sesión. El archivo cifrado lo borra [SecureStorageService.deleteToken].
  static void forget() {
    _writeTimer?.cancel();
    _owner = null;
    _copies = {};
    _loading = null;
    clearServed();
  }
}
