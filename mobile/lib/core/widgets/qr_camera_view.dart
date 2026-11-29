import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../theme/app_theme.dart';
import '../utils/platform_support.dart';

/// Vista de cámara para leer QR. En plataformas sin cámara compatible (o si la
/// cámara falla) muestra [fallback] o un aviso para usar el ingreso manual.
class QrCameraView extends StatelessWidget {
  const QrCameraView({super.key, required this.controller, required this.onDetect, this.fallback});

  final MobileScannerController controller;
  final void Function(BarcodeCapture capture) onDetect;
  final Widget? fallback;

  @override
  Widget build(BuildContext context) {
    if (!PlatformSupport.cameraScanner) return fallback ?? const _Unavailable();
    return MobileScanner(
      controller: controller,
      onDetect: onDetect,
      errorBuilder: (context, error) => fallback ?? const _Unavailable(),
    );
  }
}

class _Unavailable extends StatelessWidget {
  const _Unavailable();

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppTheme.inkBlack,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.no_photography_outlined, color: AppTheme.pureWhite.withValues(alpha: 0.8), size: 40),
              const SizedBox(height: 12),
              const Text(
                'La cámara no está disponible en este dispositivo.\nUsa el ingreso manual del código.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppTheme.pureWhite, fontSize: 14, height: 1.4),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
