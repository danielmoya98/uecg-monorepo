import 'dart:async';
import 'dart:io' show Platform;
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/i18n/app_language.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/text_size_provider.dart';
import 'core/theme/theme_mode_provider.dart';
import 'core/routes/app_router.dart';
import 'core/services/next_class_widget.dart';
import 'core/services/push_notification_service.dart';
import 'core/services/secure_storage_service.dart';
import 'features/auth/presentation/providers/auth_provider.dart';
import 'features/auth/presentation/widgets/pin_lock_gate.dart';
import 'features/notifications/presentation/providers/notifications_provider.dart';

void main() async {
  // 1. Asegurar que Flutter esté inicializado antes de llamar a código nativo
  WidgetsFlutterBinding.ensureInitialized();

  // 2. Inicializar almacenamiento persistente y servicios
  try {
    await SecureStorageService.init();
  } catch (e) {
    debugPrint('⚠️ Error en SecureStorageService.init(): $e');
  }

  try {
    await PushNotificationService.initializeApp();
  } catch (e) {
    debugPrint('⚠️ Error en PushNotificationService.initializeApp(): $e');
  }

  // Idioma, tema y tamaño de letra elegidos (se leen antes de dibujar para no parpadear).
  await LanguageNotifier.load();
  await ThemeModeNotifier.load();
  await TextSizeNotifier.load();

  // 3. Correr la app
  runApp(const ProviderScope(child: UECGApp()));
}

/// Permite mostrar avisos (SnackBar) desde fuera del árbol de pantallas.
final rootMessengerKey = GlobalKey<ScaffoldMessengerState>();

class UECGApp extends ConsumerStatefulWidget {
  const UECGApp({super.key});

  @override
  ConsumerState<UECGApp> createState() => _UECGAppState();
}

class _UECGAppState extends ConsumerState<UECGApp> {
  StreamSubscription<RemoteMessage>? _pushSub;
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _pushSub = PushNotificationService.foregroundMessages.listen(_onForegroundPush);
    ref.listenManual(authProvider.select(_signedInRole), (_, role) => NextClassWidget.sync(role));
    _lifecycle = AppLifecycleListener(
      onResume: () => NextClassWidget.sync(_signedInRole(ref.read(authProvider))),
    );
  }

  @override
  void dispose() {
    _pushSub?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }

  static String? _signedInRole(AuthState auth) =>
      auth.status == AuthStatus.authenticated ? (auth.user?['role'] as String?) : null;

  /// Push recibido con la app abierta: refrescar la bandeja y mostrar el aviso.
  void _onForegroundPush(RemoteMessage message) {
    ref.read(notificationsProvider.notifier).refresh();

    // En iOS el sistema ya muestra el banner (setForegroundNotificationPresentationOptions).
    if (!kIsWeb && Platform.isIOS) return;
    final title = message.notification?.title;
    final body = message.notification?.body;
    if (title == null && body == null) return;

    rootMessengerKey.currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 5),
          backgroundColor: AppTheme.swissBlue,
          content: Row(
            children: [
              const Icon(Icons.notifications_active_outlined, color: AppTheme.onBlue),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (title != null)
                      Text(
                        title,
                        style: const TextStyle(
                          color: AppTheme.onBlue,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    if (body != null)
                      Text(
                        body,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: AppTheme.onBlue),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'U.E. Ernesto Che Guevara',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.themeFor(AppPalette.light),
      darkTheme: AppTheme.themeFor(AppPalette.dark),
      themeMode: ref.watch(themeModeProvider),
      scaffoldMessengerKey: rootMessengerKey,
      routerConfig: AppRouter.router,
      builder: (context, child) => AppThemeScope(
        child: AppLanguageScope(
          child: AppTextSizeScope(child: PinLockGate(child: child ?? const SizedBox.shrink())),
        ),
      ),
    );
  }
}
