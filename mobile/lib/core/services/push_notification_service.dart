import 'dart:async';
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../features/auth/data/auth_repository.dart';
import '../services/secure_storage_service.dart';

// 1. Manejador de notificaciones cuando la app está CERRADA (Background)
// OJO: Esta función debe estar FUERA de cualquier clase (Top-level)
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
    debugPrint("Mensaje en background recibido: ${message.messageId}");
  } catch (e) {
    debugPrint("Error en background handler: $e");
  }
}

class PushNotificationService {
  /// Verifica si la plataforma actual soporta Firebase Cloud Messaging de manera oficial
  static bool get isSupportedPlatform {
    if (kIsWeb) return true;
    return Platform.isAndroid || Platform.isIOS || Platform.isMacOS;
  }

  static FirebaseMessaging get _messaging => FirebaseMessaging.instance;

  /// Avisos que llegan con la app ABIERTA. Android no los muestra en la bandeja del
  /// sistema en ese caso: la app los presenta ella misma (ver `main.dart`).
  static final StreamController<RemoteMessage> _foreground =
      StreamController<RemoteMessage>.broadcast();
  static Stream<RemoteMessage> get foregroundMessages => _foreground.stream;

  // 2. Inicialización principal
  static Future<void> initializeApp() async {
    if (!isSupportedPlatform) {
      debugPrint('ℹ️ [PushNotificationService] Plataforma de escritorio/no soportada para FCM. Notificaciones push desactivadas en este entorno.');
      return;
    }

    try {
      // Inicializar Firebase
      await Firebase.initializeApp();

      // Registrar el handler de background
      FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);

      // Pedir permisos (Crítico para iOS y Android 13+)
      NotificationSettings settings = await _messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );

      final allowed = settings.authorizationStatus == AuthorizationStatus.authorized ||
          settings.authorizationStatus == AuthorizationStatus.provisional;
      if (allowed) {
        debugPrint('Permiso de notificaciones concedido.');

        // Obtener el Token actual
        String? token = await _messaging.getToken();
        if (token != null) {
          debugPrint("FCM Token Actual: $token");
          await _sendTokenToNestJS(token);
        }

        // Escuchar si Google rota el token de Firebase automáticamente
        _messaging.onTokenRefresh.listen((newToken) async {
          debugPrint("🔄 El FCM Token fue rotado por Firebase");
          await _sendTokenToNestJS(newToken);
        });

        // iOS: mostrar el banner del sistema también con la app abierta.
        await _messaging.setForegroundNotificationPresentationOptions(
          alert: true,
          badge: true,
          sound: true,
        );

        // 3a. App abierta: se reenvía a la interfaz para mostrar el aviso y refrescar la bandeja.
        FirebaseMessaging.onMessage.listen(_foreground.add);

        // 3b. Toque en la notificación con la app en segundo plano
        FirebaseMessaging.onMessageOpenedApp.listen(_handleNotificationTap);

        // 4. Escuchar si se abrió la app desde una notificación estando CERRADA
        RemoteMessage? initialMessage = await _messaging.getInitialMessage();
        if (initialMessage != null) {
          _handleNotificationTap(initialMessage);
        }
      }
    } catch (e) {
      debugPrint('⚠️ [PushNotificationService] No se pudo inicializar Firebase Cloud Messaging: $e');
    }
  }

  /// Obtiene de forma segura el FCM Token sin causar fallos en plataformas no soportadas
  static Future<String?> getToken() async {
    if (!isSupportedPlatform) return null;
    try {
      return await _messaging.getToken();
    } catch (e) {
      debugPrint('⚠️ [PushNotificationService] Error al obtener FCM Token: $e');
      return null;
    }
  }

  // 5. Lógica de Intercepción del Payload (El Contrato)
  static void _handleNotificationTap(RemoteMessage message) {
    if (message.data.containsKey('updateUrl')) {
      final String url = message.data['updateUrl'];
      _launchInAppWebView(url);
    }
  }

  // 6. La Magia del In-App Browser (Swiss Style: sin salir de la app en móvil, o navegador predeterminado en desktop)
  static Future<void> _launchInAppWebView(String urlStr) async {
    try {
      final Uri url = Uri.parse(urlStr);
      final bool canInApp = !kIsWeb && (Platform.isAndroid || Platform.isIOS);
      final LaunchMode mode = canInApp ? LaunchMode.inAppWebView : LaunchMode.platformDefault;

      if (!await launchUrl(
        url,
        mode: mode,
        webViewConfiguration: const WebViewConfiguration(enableJavaScript: true),
      )) {
        debugPrint('Error crítico: No se pudo abrir $url');
      }
    } catch (e) {
      debugPrint('Error al abrir URL $urlStr: $e');
    }
  }

  // 7. 🔥 Envío real del token a NestJS (Si la sesión está iniciada)
  static Future<void> _sendTokenToNestJS(String fcmToken) async {
    // Verificamos si hay un usuario logueado antes de intentar enviarlo.
    final jwtToken = await SecureStorageService.getToken();

    if (jwtToken != null) {
      final authRepo = AuthRepository();
      await authRepo.syncFcmToken(fcmToken);
    } else {
      debugPrint("Token FCM generado, pero no se envió a NestJS porque no hay sesión iniciada (No hay JWT).");
    }
  }
}