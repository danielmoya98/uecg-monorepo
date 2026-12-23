import 'dart:convert';
import 'package:dio/dio.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_error.dart';
import '../../../core/services/secure_storage_service.dart';
import '../../../core/services/push_notification_service.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// El usuario ingresó con una contraseña temporal y debe definir una nueva.
class PasswordSetupRequired implements Exception {
  final String setupToken;
  PasswordSetupRequired(this.setupToken);
  @override
  String toString() => tr('Debe cambiar su contraseña');
}

class AuthRepository {
  AuthRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

  // Enviar el FCM Token al Backend
  Future<void> syncFcmToken(String fcmToken) async {
    try {
      await _dio.post('/auth/fcm-token', data: {'fcmToken': fcmToken});
    } catch (_) {
      // Manejo silencioso de error de sync push
    }
  }

  // CERRAR SESIÓN EN EL SERVIDOR (best-effort: nunca bloquea el cierre local)
  Future<void> logout() async {
    try {
      await _dio.post('/auth/logout');
    } catch (_) {
      // Sin conexión o token ya vencido: el cierre local continúa igual.
    }
  }

  // 1. INICIAR SESIÓN
  Future<Map<String, dynamic>> login(String identifier, String password) async {
    try {
      final response = await _dio.post(
        '/auth/login',
        data: {'email': identifier, 'password': password},
      );
      final data = response.data['data'] ?? response.data;

      // Contraseña temporal: la API no abre sesión, entrega un token de configuración
      if (data['status'] == 'SETUP_REQUIRED' && data['setupToken'] != null) {
        throw PasswordSetupRequired(data['setupToken'] as String);
      }

      // Guardamos el JWT
      final token = data['accessToken'] ?? data['access_token'];
      if (token != null) {
        await SecureStorageService.saveToken(token);
      }
      final refreshToken = data['refreshToken'];
      if (refreshToken != null) {
        await SecureStorageService.saveRefreshToken(refreshToken);
      }

      final user = data['user'] as Map<String, dynamic>;
      await SecureStorageService.saveCachedUser(jsonEncode(user));

      // Sincronizar Token FCM
      try {
        String? fcmToken = await PushNotificationService.getToken();
        if (fcmToken != null) {
          await syncFcmToken(fcmToken);
        }
      } catch (_) {}

      return user;
    } on DioException catch (e) {
      if (e.response?.statusCode == 401) throw Exception(tr('Credenciales incorrectas'));
      final msg = _extractErrorMessage(e);
      if (msg != null) throw Exception(msg);
      throw Exception(tr('Error al conectar con el servidor'));
    }
  }

  // LOGIN ESTUDIANTE CON CARNET QR
  // 1b. DEFINIR CONTRASEÑA DEFINITIVA (primer ingreso o clave restablecida)
  Future<Map<String, dynamic>> setupPassword(
      String setupToken, String newPassword) async {
    try {
      final response = await _dio.post(
        '/auth/setup-password',
        data: {'setupToken': setupToken, 'newPassword': newPassword},
      );
      final data = response.data['data'] ?? response.data;

      final token = data['accessToken'] ?? data['access_token'];
      if (token != null) {
        await SecureStorageService.saveToken(token);
      }
      final refreshToken = data['refreshToken'];
      if (refreshToken != null) {
        await SecureStorageService.saveRefreshToken(refreshToken);
      }

      final user = data['user'] as Map<String, dynamic>;
      await SecureStorageService.saveCachedUser(jsonEncode(user));

      try {
        String? fcmToken = await PushNotificationService.getToken();
        if (fcmToken != null) {
          await syncFcmToken(fcmToken);
        }
      } catch (_) {}

      return user;
    } on DioException catch (e) {
      final msg = _extractErrorMessage(e);
      if (msg != null) throw Exception(msg);
      throw Exception(tr('No se pudo actualizar la contraseña. Intente nuevamente.'));
    }
  }

  Future<Map<String, dynamic>> loginStudentQr(String qrToken) async {
    try {
      String? fcmToken;
      try {
        fcmToken = await PushNotificationService.getToken();
      } catch (_) {}

      final response = await _dio.post(
        '/auth/student-qr-login',
        data: {
          'qrToken': qrToken,
          'deviceType': 'MOBILE',
          'deviceName': 'App Móvil UECG',
          'fcmToken': fcmToken,
        },
      );
      final data = response.data['data'] ?? response.data;

      final tokens = data['tokens'] as Map<String, dynamic>?;
      final token = tokens?['accessToken'] ?? data['accessToken'];
      if (token != null) {
        await SecureStorageService.saveToken(token);
      }
      final refreshToken = tokens?['refreshToken'] ?? data['refreshToken'];
      if (refreshToken != null) {
        await SecureStorageService.saveRefreshToken(refreshToken);
      }

      final user = data['user'] as Map<String, dynamic>;
      await SecureStorageService.saveCachedUser(jsonEncode(user));

      return user;
    } on DioException catch (e) {
      final msg = _extractErrorMessage(e);
      if (msg != null) throw Exception(msg);
      throw Exception(tr('Error al validar carnet QR'));
    }
  }

  // 2. REGISTRO PADRE / TUTOR
  Future<Map<String, dynamic>> registerGuardian(String ci, String password) async {
    try {
      final response = await _dio.post(
        '/auth/register-guardian',
        data: {'ci': ci, 'password': password},
      );
      final data = response.data['data'] ?? response.data;

      final token = data['accessToken'] ?? data['access_token'];
      if (token != null) {
        await SecureStorageService.saveToken(token);
      }
      final refreshToken = data['refreshToken'];
      if (refreshToken != null) {
        await SecureStorageService.saveRefreshToken(refreshToken);
      }

      final user = data['user'] as Map<String, dynamic>;
      await SecureStorageService.saveCachedUser(jsonEncode(user));

      try {
        String? fcmToken = await PushNotificationService.getToken();
        if (fcmToken != null) {
          await syncFcmToken(fcmToken);
        }
      } catch (_) {}

      return user;
    } on DioException catch (e) {
      final msg = _extractErrorMessage(e);
      if (msg != null) throw Exception(msg);
      throw Exception(tr('Error al registrar el tutor. Verifique sus datos.'));
    } catch (e) {
      throw Exception(e.toString().replaceAll('Exception: ', ''));
    }
  }

  // 3. REGISTRO ESTUDIANTE
  Future<Map<String, dynamic>> registerStudent(String ci, String birthDate, String password) async {
    try {
      final response = await _dio.post(
        '/auth/register-student',
        data: {'ci': ci, 'birthDate': birthDate, 'password': password},
      );
      final data = response.data['data'] ?? response.data;

      final token = data['accessToken'] ?? data['access_token'];
      if (token != null) {
        await SecureStorageService.saveToken(token);
      }
      final refreshToken = data['refreshToken'];
      if (refreshToken != null) {
        await SecureStorageService.saveRefreshToken(refreshToken);
      }

      final user = data['user'] as Map<String, dynamic>;
      await SecureStorageService.saveCachedUser(jsonEncode(user));

      try {
        String? fcmToken = await PushNotificationService.getToken();
        if (fcmToken != null) {
          await syncFcmToken(fcmToken);
        }
      } catch (_) {}

      return user;
    } on DioException catch (e) {
      final msg = _extractErrorMessage(e);
      if (msg != null) throw Exception(msg);
      throw Exception(tr('Error al registrar el estudiante. Verifique sus datos.'));
    } catch (e) {
      throw Exception(e.toString().replaceAll('Exception: ', ''));
    }
  }

  // La API envuelve la respuesta en `{ success, data: { status } }`.
  bool _isSuccess(dynamic body) {
    final data = unwrapApiData(body);
    return data is Map && data['status'] == 'SUCCESS';
  }

  // Mensaje legible del error de la API (validación, límite de intentos, red).
  String? _extractErrorMessage(DioException e) {
    final hasBody = e.response?.data is Map;
    final isNetwork = e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.connectionError ||
        e.type == DioExceptionType.receiveTimeout;
    if (!hasBody && !isNetwork && e.response?.statusCode != 429) return null;
    return apiErrorMessage(e);
  }

  // 6. AUTORIZAR QR WEB LOGIN (Estilo WhatsApp Web)
  Future<bool> authorizeWebQr(String challengeId) async {
    try {
      final response = await _dio.post(
        '/auth/qr-challenge/authorize',
        data: {'challengeId': challengeId},
      );
      return _isSuccess(response.data);
    } catch (e) {
      throw Exception(tr('El código QR ha expirado o no es válido'));
    }
  }

  // 7. OBTENER SESIONES ACTIVAS
  Future<List<Map<String, dynamic>>> getUserSessions() async {
    try {
      final response = await _dio.get('/auth/sessions');
      final body = unwrapApiData(response.data);
      final list = body is Map ? body['sessions'] : null;
      if (list is! List) return [];
      return list.whereType<Map>().map((item) => Map<String, dynamic>.from(item)).toList();
    } catch (e) {
      return [];
    }
  }

  // 8. REVOCAR SESIÓN
  Future<bool> revokeSession(String sessionId) async {
    try {
      final response = await _dio.delete('/auth/sessions/$sessionId');
      return _isSuccess(response.data);
    } catch (e) {
      return false;
    }
  }

  // 9. REVOCAR TODAS LAS DEMÁS SESIONES
  Future<bool> revokeOtherSessions() async {
    try {
      final response = await _dio.delete('/auth/sessions/other');
      return _isSuccess(response.data);
    } catch (e) {
      return false;
    }
  }

  // 10. OBTENER PERFIL ACTUAL (Universal para DOCENTE, PADRE, ESTUDIANTE)
  Future<Map<String, dynamic>> getUserProfile() async {
    try {
      final response = await _dio.get('/users/profile');
      final data = response.data['data'] ?? response.data;
      return data as Map<String, dynamic>;
    } catch (_) {
      try {
        final response = await _dio.get('/auth/me');
        final data = response.data['user'] ?? response.data['data'] ?? response.data;
        return data as Map<String, dynamic>;
      } catch (e) {
        throw Exception(tr('Error al obtener perfil de usuario'));
      }
    }
  }

  /// Datos de contacto propios. Nombre y C.I. no se editan: los corrige Secretaría.
  Future<void> updateMyProfile({String? phone, String? address, String? specialty}) async {
    await _dio.patch('/users/profile', data: {
      // Un campo vacío no se envía: la API lo rechazaría o no lo borraría.
      if (phone != null && phone.isNotEmpty) 'phone': phone,
      if (address != null && address.isNotEmpty) 'address': address,
      if (specialty != null && specialty.isNotEmpty) 'specialty': specialty,
    });
  }

  // Compatibilidad con perfiles de tutor
  Future<Map<String, dynamic>> getGuardianProfile() async {
    try {
      final response = await _dio.get('/guardians/me');
      return response.data['data'] ?? response.data;
    } catch (_) {
      return await getUserProfile();
    }
  }
}