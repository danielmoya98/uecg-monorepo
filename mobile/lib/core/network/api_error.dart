import 'package:dio/dio.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// Extrae un mensaje legible de un error de la API UECG.
///
/// El backend responde los errores con el formato
/// `{ success: false, error: { code, message } }`; algunos endpoints antiguos
/// usan `{ message }`. También distingue la falta de conexión.
String apiErrorMessage(Object error, [String fallback = 'Ocurrió un error inesperado']) {
  if (error is DioException) {
    if (error.response?.statusCode == 429) {
      return tr('Demasiados intentos seguidos. Espera un minuto y vuelve a intentar.');
    }
    final data = error.response?.data;
    if (data is Map) {
      final nested = data['error'];
      if (nested is Map) {
        // Errores de validación: el detalle útil está en `details[].errors`.
        final detail = _firstValidationDetail(nested['details']);
        if (detail != null) return detail;
        if (nested['message'] != null) return _asText(nested['message']);
      }
      if (data['message'] != null) return _asText(data['message']);
    }
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.connectionError:
        return tr('Sin conexión con el servidor. Revisa tu internet.');
      default:
        return fallback;
    }
  }
  final text = error.toString().replaceAll('Exception: ', '').trim();
  return text.isEmpty ? fallback : text;
}

/// Código de error de la API (`error.code`), p. ej. `STUDENT_NOT_IN_CLASS`.
String? apiErrorCode(Object error) {
  if (error is! DioException) return null;
  final data = error.response?.data;
  if (data is Map && data['error'] is Map) {
    final code = (data['error'] as Map)['code'];
    return code is String ? code : null;
  }
  return null;
}

String? _firstValidationDetail(dynamic details) {
  if (details is! List) return null;
  for (final d in details) {
    if (d is Map && d['errors'] is List && (d['errors'] as List).isNotEmpty) {
      return (d['errors'] as List).first.toString();
    }
  }
  return null;
}

String _asText(dynamic value) {
  if (value is List && value.isNotEmpty) return value.first.toString();
  return value.toString();
}

/// Desenvuelve la respuesta estándar `{ success, data, meta }` de la API.
dynamic unwrapApiData(dynamic body) {
  if (body is Map && body.containsKey('data') && body.containsKey('success')) {
    return body['data'];
  }
  return body;
}
