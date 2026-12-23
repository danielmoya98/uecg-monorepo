import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../../../../../core/network/api_error.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/utils/platform_support.dart';
import '../../../../../core/widgets/qr_camera_view.dart';
import '../../../data/repositories/portero_repository.dart';
import '../../providers/portero_provider.dart';
import '../../widgets/departure_sheets.dart';
import '../../widgets/offline_card_sheet.dart';

/// Escáner del portero: salida por portería o control de pasillo.
///
/// La cámara solo está encendida mientras la pestaña está visible ([active]).
/// Si no hay cámara (o falla), el código del carnet se puede ingresar a mano.
class PorteroScanView extends ConsumerStatefulWidget {
  const PorteroScanView({super.key, required this.active});

  final bool active;

  @override
  ConsumerState<PorteroScanView> createState() => _PorteroScanViewState();
}

class _PorteroScanViewState extends ConsumerState<PorteroScanView> with WidgetsBindingObserver {
  MobileScannerController? _camera;
  bool _busy = false;
  String? _lastCode;
  DateTime _lastAt = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.active) _startCamera();
  }

  @override
  void didUpdateWidget(covariant PorteroScanView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _startCamera();
    if (!widget.active && oldWidget.active) _stopCamera();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!widget.active || _camera == null) return;
    if (state == AppLifecycleState.resumed) {
      _camera!.start().catchError((_) {});
    } else if (state == AppLifecycleState.paused || state == AppLifecycleState.inactive) {
      _camera!.stop().catchError((_) {});
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _camera?.dispose();
    super.dispose();
  }

  void _startCamera() {
    if (_camera != null || !PlatformSupport.cameraScanner) return;
    setState(() => _camera = MobileScannerController(detectionSpeed: DetectionSpeed.noDuplicates));
  }

  void _stopCamera() {
    final cam = _camera;
    if (cam == null) return;
    setState(() => _camera = null);
    cam.dispose();
  }

  void _snack(String message, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message), backgroundColor: error ? AppTheme.danger : AppTheme.success));
  }

  void _onDetect(BarcodeCapture capture) {
    final raw = capture.barcodes
        .map((b) => b.rawValue?.trim())
        .firstWhere((v) => v != null && v.isNotEmpty, orElse: () => null);
    if (raw == null) return;
    // El mismo código seguido no se procesa dos veces (alumno aún frente a la cámara).
    final now = DateTime.now();
    if (raw == _lastCode && now.difference(_lastAt) < const Duration(seconds: 4)) return;
    _lastCode = raw;
    _lastAt = now;
    _process(raw);
  }

  Future<void> _process(String code) async {
    if (_busy) return;
    setState(() => _busy = true);
    await _camera?.stop().catchError((_) {});
    try {
      final mode = ref.read(porteroScanModeProvider);
      if (mode == PorteroScanMode.hallway) {
        if (!mounted) return;
        await showPorteroSheet<bool>(context, HallwayCheckSheet(qrToken: code));
      } else {
        final result = await ref.read(porteroRepositoryProvider).verifyScan(code);
        if (!mounted) return;
        // El comprobante dentro de la hoja ya confirma la salida y a quién se avisó.
        await showPorteroSheet<bool>(context, DepartureSheet(result: result));
      }
    } on NoConnection {
      final result = await ref.read(porteroRepositoryProvider).checkOffline(code);
      if (!mounted) return;
      await showPorteroSheet<void>(context, OfflineCardSheet(result: result));
    } catch (e) {
      _snack(apiErrorMessage(e, 'No se pudo verificar el código'), error: true);
    } finally {
      if (mounted) {
        setState(() => _busy = false);
        if (widget.active) await _camera?.start().catchError((_) {});
      }
    }
  }

  Future<void> _manualEntry() async {
    final mode = ref.read(porteroScanModeProvider);
    final code = await askManualCode(
      context,
      title: mode == PorteroScanMode.hallway ? 'Control de pasillo' : 'Verificar salida',
    );
    if (code != null) await _process(code);
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final mode = ref.watch(porteroScanModeProvider);
    final camera = _camera;
    final listAt = ref.watch(offlineCardsProvider).value;

    // En pantallas bajas (celular chico, horizontal, letra ampliada) la cámara
    // conserva un alto usable y la vista se desplaza en vez de desbordarse.
    return LayoutBuilder(builder: (context, constraints) {
      final compact = constraints.maxHeight < 560;
      final children = <Widget>[
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 12),
          child: SegmentedButton<PorteroScanMode>(
            key: const Key('portero-scan-mode'),
            showSelectedIcon: false,
            style: SegmentedButton.styleFrom(
              selectedBackgroundColor: AppTheme.swissBlue,
              selectedForegroundColor: AppTheme.onBlue,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            ),
            segments: const [
              ButtonSegment(
                  value: PorteroScanMode.departure, icon: Icon(Icons.logout_rounded, size: 18), label: Text('SALIDA')),
              ButtonSegment(
                  value: PorteroScanMode.hallway,
                  icon: Icon(Icons.manage_search_rounded, size: 18),
                  label: Text('PASILLO')),
            ],
            selected: {mode},
            onSelectionChanged: (s) => ref.read(porteroScanModeProvider.notifier).set(s.first),
          ),
        ),
        _cameraSlot(
          compact: compact,
          height: math.max(240.0, constraints.maxHeight * 0.6),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(AppTheme.radiusLg),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  ColoredBox(color: AppTheme.inkBlack),
                  if (camera != null)
                    QrCameraView(
                      controller: camera,
                      onDetect: _onDetect,
                      fallback: _CameraUnavailable(onManual: _manualEntry),
                    )
                  else
                    _CameraUnavailable(onManual: _manualEntry, paused: PlatformSupport.cameraScanner),
                  const IgnorePointer(child: _ScanFrame()),
                  if (_busy)
                    const ColoredBox(
                      color: Color(0x88000000),
                      child: Center(child: CircularProgressIndicator(color: AppTheme.onBlue)),
                    ),
                  if (camera != null)
                    Positioned(
                      right: 12,
                      top: 12,
                      child: Column(
                        children: [
                          _RoundButton(
                              icon: Icons.flash_on_rounded, tooltip: 'Linterna', onTap: () => camera.toggleTorch()),
                          const SizedBox(height: 8),
                          _RoundButton(
                              icon: Icons.cameraswitch_rounded,
                              tooltip: 'Cambiar cámara',
                              onTap: () => camera.switchCamera()),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 14, 24, 20),
          child: Column(
            children: [
              Text(
                mode == PorteroScanMode.hallway
                    ? 'Escanea el carnet del estudiante que está fuera del aula.'
                    : 'Escanea el carnet QR del estudiante o el pase temporal del tercero.',
                textAlign: TextAlign.center,
                style: textTheme.bodyLarge?.copyWith(fontSize: 13),
              ),
              if (listAt != null) ...[
                const SizedBox(height: 4),
                Text(
                  'Carnets guardados para usar sin internet: ${listLabel(listAt)}',
                  textAlign: TextAlign.center,
                  style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, color: AppTheme.slateGray),
                ),
              ],
              const SizedBox(height: 10),
              TextButton.icon(
                key: const Key('portero-manual-entry'),
                onPressed: _busy ? null : _manualEntry,
                icon: const Icon(Icons.keyboard_alt_outlined, size: 18),
                label: const Text('INGRESAR CÓDIGO A MANO'),
              ),
            ],
          ),
        ),
      ];
      return compact ? SingleChildScrollView(child: Column(children: children)) : Column(children: children);
    });
  }

  Widget _cameraSlot({required bool compact, required double height, required Widget child}) =>
      compact ? SizedBox(height: height, child: child) : Expanded(child: child);
}

class _CameraUnavailable extends StatelessWidget {
  const _CameraUnavailable({required this.onManual, this.paused = false});

  final VoidCallback onManual;
  final bool paused;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(paused ? Icons.pause_circle_outline_rounded : Icons.no_photography_outlined,
                color: AppTheme.onBlue.withValues(alpha: 0.8), size: 40),
            const SizedBox(height: 12),
            Text(
              paused ? 'Cámara en pausa' : 'No se pudo usar la cámara en este dispositivo.',
              textAlign: TextAlign.center,
              style: textTheme.bodyLarge?.copyWith(color: AppTheme.onBlue),
            ),
            if (!paused) ...[
              const SizedBox(height: 12),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppTheme.onBlue,
                  side: const BorderSide(color: AppTheme.onBlue),
                ),
                onPressed: onManual,
                child: const Text('INGRESAR CÓDIGO'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Marco de encuadre con esquinas.
class _ScanFrame extends StatelessWidget {
  const _ScanFrame();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: FractionallySizedBox(
        widthFactor: 0.68,
        child: AspectRatio(
          aspectRatio: 1,
          child: CustomPaint(painter: _CornersPainter()),
        ),
      ),
    );
  }
}

class _CornersPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AppTheme.onBlue
      ..strokeWidth = 4
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    final l = size.width * 0.18;
    final w = size.width;
    final h = size.height;
    final path = Path()
      ..moveTo(0, l)
      ..lineTo(0, 0)
      ..lineTo(l, 0)
      ..moveTo(w - l, 0)
      ..lineTo(w, 0)
      ..lineTo(w, l)
      ..moveTo(w, h - l)
      ..lineTo(w, h)
      ..lineTo(w - l, h)
      ..moveTo(l, h)
      ..lineTo(0, h)
      ..lineTo(0, h - l);
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _RoundButton extends StatelessWidget {
  const _RoundButton({required this.icon, required this.tooltip, required this.onTap});

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: const Color(0x66000000),
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: Padding(padding: const EdgeInsets.all(10), child: Icon(icon, color: AppTheme.onBlue, size: 20)),
        ),
      ),
    );
  }
}
