import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../../../../core/widgets/qr_camera_view.dart';
import '../../../../core/utils/platform_support.dart';
import '../../../../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';

class StudentQrLoginScreen extends ConsumerStatefulWidget {
  const StudentQrLoginScreen({super.key});

  @override
  ConsumerState<StudentQrLoginScreen> createState() => _StudentQrLoginScreenState();
}

class _StudentQrLoginScreenState extends ConsumerState<StudentQrLoginScreen> {
  final MobileScannerController _cameraController = MobileScannerController();
  final TextEditingController _manualController = TextEditingController();
  bool _isProcessing = false;
  bool _torchOn = false;

  @override
  void dispose() {
    _cameraController.dispose();
    _manualController.dispose();
    super.dispose();
  }

  Future<void> _processToken(String token) async {
    if (_isProcessing || token.trim().isEmpty) return;
    setState(() => _isProcessing = true);
    HapticFeedback.mediumImpact();

    final success = await ref.read(authProvider.notifier).loginStudentQr(token.trim());

    if (!mounted) return;

    if (success) {
      context.go('/dashboard/student');
    } else {
      final error = ref.read(authProvider).errorMessage;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            error.isNotEmpty ? error : tr('Carnet QR no válido o expirado'),
            style: const TextStyle(color: AppTheme.onBlue),
          ),
          backgroundColor: Colors.red.shade800,
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        ),
      );
      // Cooldown de 2.5 segundos para evitar escaneos en bucle
      await Future.delayed(const Duration(milliseconds: 2500));
      if (mounted) {
        setState(() => _isProcessing = false);
      }
    }
  }

  void _showManualInputDialog() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        title: Text(
          tr('INGRESAR TOKEN MANUAL'),
          style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
        ),
        content: TextField(
          controller: _manualController,
          decoration: const InputDecoration(
            hintText: 'studentId:version:hash',
            border: OutlineInputBorder(borderRadius: BorderRadius.zero),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(tr('CANCELAR')),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.swissBlue,
              foregroundColor: AppTheme.onBlue,
              shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
            ),
            onPressed: () {
              final val = _manualController.text;
              Navigator.of(ctx).pop();
              _processToken(val);
            },
            child: Text(tr('INGRESAR')),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppTheme.onBlue),
        title: Text(
          tr('ACCESO CON CARNET QR'),
          style: textTheme.labelSmall?.copyWith(color: AppTheme.onBlue),
        ),
        actions: [
          IconButton(
            icon: Icon(
              _torchOn ? Icons.flash_on : Icons.flash_off,
              color: AppTheme.onBlue,
            ),
            onPressed: () {
              (PlatformSupport.cameraScanner ? _cameraController.toggleTorch() : null);
              setState(() => _torchOn = !_torchOn);
            },
          ),
          IconButton(
            icon: const Icon(Icons.keyboard, color: AppTheme.onBlue),
            onPressed: _showManualInputDialog,
          ),
        ],
      ),
      body: Stack(
        children: [
          QrCameraView(
            controller: _cameraController,
            onDetect: (capture) {
              if (_isProcessing) return;
              for (final barcode in capture.barcodes) {
                final raw = barcode.rawValue;
                if (raw != null && raw.isNotEmpty) {
                  _processToken(raw);
                  break;
                }
              }
            },
          ),

          // Visor Overlay Estilo Suizo
          Center(
            child: Container(
              width: 260,
              height: 260,
              decoration: BoxDecoration(
                border: Border.all(
                  color: _isProcessing ? AppTheme.swissBlue : AppTheme.onBlue,
                  width: 3,
                ),
              ),
            ),
          ),

          // Indicador de procesamiento o instrucciones
          Positioned(
            bottom: 48,
            left: 24,
            right: 24,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              color: Colors.black87,
              child: _isProcessing
                  ? Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            color: AppTheme.onBlue,
                            strokeWidth: 2,
                          ),
                        ),
                        SizedBox(width: 16),
                        Text(
                          tr('VALIDANDO IDENTIDAD...'),
                          style: TextStyle(
                            color: AppTheme.onBlue,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                            letterSpacing: 1,
                          ),
                        ),
                      ],
                    )
                  : Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          tr('APROXIME EL CARNET QR DEL ESTUDIANTE'),
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: AppTheme.onBlue,
                            fontWeight: FontWeight.bold,
                            fontSize: 11,
                            letterSpacing: 1,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          tr('Acceso instantáneo y seguro sin requerir contraseñas'),
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Colors.white70,
                            fontSize: 10,
                          ),
                        ),
                      ],
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
