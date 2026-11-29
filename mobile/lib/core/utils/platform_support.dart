import 'package:flutter/foundation.dart';

/// Capacidades del dispositivo que dependen de la plataforma.
class PlatformSupport {
  PlatformSupport._();

  /// `mobile_scanner` solo tiene implementación nativa en Android, iOS, macOS y web.
  /// En Windows/Linux (escritorio de pruebas) se usa el ingreso manual del código.
  static bool get cameraScanner {
    if (kIsWeb) return true;
    return switch (defaultTargetPlatform) {
      TargetPlatform.android || TargetPlatform.iOS || TargetPlatform.macOS => true,
      _ => false,
    };
  }
}
