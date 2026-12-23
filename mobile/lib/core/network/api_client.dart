import 'dart:io' show Platform;
import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart';
import '../services/secure_storage_service.dart';
import 'offline_cache.dart';

class ApiClient {
  /// URL de la API. La plataforma corre en un PC de la red local:
  /// en un celular real se compila con la IP del PC, por ejemplo
  /// `flutter run --dart-define-from-file=env/local.json` (ver `env/local.example.json`).
  static String get baseUrl {
    const fromEnv = String.fromEnvironment('API_URL');
    if (fromEnv.isNotEmpty) {
      // Tolera `--dart-define=API_URL=192.168.1.5:4000/api/v1` (sin esquema).
      return fromEnv.contains('://') ? fromEnv : 'http://$fromEnv';
    }
    // Sin API_URL: el emulador de Android llega al PC por 10.0.2.2; escritorio y
    // simulador de iOS, por localhost. No hay servidor en la nube.
    if (!kIsWeb && Platform.isAndroid) return 'http://10.0.2.2:4000/api/v1';
    return 'http://127.0.0.1:4000/api/v1';
  }

  static final Dio _instance = _createDio();

  static Dio get dio => _instance;

  static Dio _createDio() {
    final Dio dio = Dio(
      BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
        responseType: ResponseType.json,
      ),
    );

    dio.interceptors.add(
      QueuedInterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await SecureStorageService.getToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }

          final refreshToken = await SecureStorageService.getRefreshToken();
          if (refreshToken != null && refreshToken.isNotEmpty) {
            options.headers['x-refresh-token'] = refreshToken;
          }

          return handler.next(options);
        },
        onError: (DioException error, handler) async {
          final isAuthError = error.response?.statusCode == 401;
          final isRefreshRequest = error.requestOptions.path.contains('/auth/refresh');
          final isLoginRequest = error.requestOptions.path.contains('/auth/login');

          if (isAuthError && !isRefreshRequest && !isLoginRequest) {
            final refreshToken = await SecureStorageService.getRefreshToken();

            if (refreshToken != null && refreshToken.isNotEmpty) {
              try {
                // Instancia aislada para no ciclar el interceptor
                final refreshDio = Dio(
                  BaseOptions(
                    baseUrl: baseUrl,
                    connectTimeout: const Duration(seconds: 15),
                    receiveTimeout: const Duration(seconds: 15),
                  ),
                )..httpClientAdapter = dio.httpClientAdapter;
                final response = await refreshDio.post(
                  '/auth/refresh',
                  data: {'refreshToken': refreshToken},
                  options: Options(headers: {'x-refresh-token': refreshToken}),
                );

                final data = response.data['data'] ?? response.data;
                final newAccessToken = data['accessToken'] ?? data['access_token'];
                final newRefreshToken = data['refreshToken'];

                if (newAccessToken != null) {
                  await SecureStorageService.saveToken(newAccessToken);
                }
                if (newRefreshToken != null) {
                  await SecureStorageService.saveRefreshToken(newRefreshToken);
                }

                // Reintentar la petición original con el nuevo token
                final options = error.requestOptions;
                // Un formulario con archivo solo se puede enviar una vez: se copia.
                final form = options.data;
                if (form is FormData) options.data = form.clone();
                options.headers['Authorization'] = 'Bearer $newAccessToken';
                if (newRefreshToken != null) {
                  options.headers['x-refresh-token'] = newRefreshToken;
                }

                // También aislada: con `dio`, un fallo aquí esperaría a esta misma cola.
                final retryResponse = await refreshDio.fetch(options);
                // Lo resuelto aquí no pasa por los demás interceptores.
                await OfflineCache.save(retryResponse);
                return handler.resolve(retryResponse);
              } on DioException catch (e) {
                // Solo si la API rechazó la sesión: sin red, o si falla la petición
                // reintentada, la cuenta sigue abierta y se vuelve a intentar.
                final status = e.response?.statusCode;
                final refreshRejected = e.requestOptions.path.contains('/auth/refresh') &&
                    (status == 401 || status == 403);
                if (refreshRejected) await SecureStorageService.deleteToken();
              } catch (_) {
                // Respuesta inesperada: se entrega el error original sin cerrar la sesión.
              }
            }
          }

          return handler.next(error);
        },
      ),
    );

    // Después de renovar la sesión: aquí solo llegan los fallos definitivos.
    dio.interceptors.add(
      InterceptorsWrapper(
        onResponse: (response, handler) async {
          await OfflineCache.save(response);
          handler.next(response);
        },
        onError: (error, handler) async {
          final copy = isNetworkError(error) ? await OfflineCache.answer(error.requestOptions) : null;
          copy == null ? handler.next(error) : handler.resolve(copy);
        },
      ),
    );

    return dio;
  }
}