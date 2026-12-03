import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../../../../core/widgets/qr_camera_view.dart';
import '../../../../core/utils/platform_support.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/institution_model.dart';
import '../../data/repositories/attendance_repository.dart' show ScanRejected;
import '../providers/attendance_provider.dart';
import '../providers/institution_provider.dart';

class QRAttendanceScreen extends ConsumerStatefulWidget {
  final String? classPeriodId;
  final List<String>? classPeriodIds;
  final String? courseTitle;

  /// Curso y materia del bloque. Sin bloque (acceso directo), el servidor usa
  /// la clase en curso del docente según el horario.
  final String? classroomId;
  final String? teacherAssignmentId;

  const QRAttendanceScreen({
    super.key,
    this.classPeriodId,
    this.classPeriodIds,
    this.courseTitle,
    this.classroomId,
    this.teacherAssignmentId,
  });

  @override
  ConsumerState<QRAttendanceScreen> createState() => _QRAttendanceScreenState();
}

class _QRAttendanceScreenState extends ConsumerState<QRAttendanceScreen> {
  final MobileScannerController cameraController = MobileScannerController();
  final List<QRAttendanceResultModel> _scannedRecords = [];
  final Set<String> _scannedTokens = {};
  bool _isProcessingScan = false;

  String _formatStatus(String status) {
    switch (status) {
      case 'PRESENT':
        return 'PRESENTE';
      case 'LATE':
        return 'ATRASO';
      case 'ABSENT':
        return 'FALTA';
      case 'EXCUSED':
        return 'LICENCIA';
      default:
        return status;
    }
  }

  Color _getStatusColor(String status) {
    switch (status) {
      case 'PRESENT':
        return AppTheme.success;
      case 'LATE':
        return AppTheme.warning;
      case 'ABSENT':
        return AppTheme.danger;
      case 'EXCUSED':
        return AppTheme.info;
      default:
        return AppTheme.swissBlue;
    }
  }

  Future<void> _handleScan(String rawValue) async {
    if (_isProcessingScan || _scannedTokens.contains(rawValue)) return;

    setState(() {
      _isProcessingScan = true;
      _scannedTokens.add(rawValue);
    });

    try {
      final repository = ref.read(attendanceRepositoryProvider);
      final periodIds = widget.classPeriodIds ??
          (widget.classPeriodId != null ? [widget.classPeriodId!] : []);

      final result = await repository.scanQR(
        qrToken: rawValue,
        classPeriodIds: periodIds,
        classroomId: widget.classroomId,
        teacherAssignmentId: widget.teacherAssignmentId,
      );

      HapticFeedback.mediumImpact();

      if (mounted) {
        // Doble marcado: no se suma otra vez a la lista, solo se avisa.
        if (!result.alreadyRegistered) {
          setState(() => _scannedRecords.insert(0, result));
        }

        final spanishStatus = _formatStatus(result.status);
        final statusColor = result.alreadyRegistered
            ? AppTheme.slateGray
            : _getStatusColor(result.status);
        // Atraso, falta por llegar tarde o "ya registrado": el texto del servidor explica.
        final text = result.alreadyRegistered || result.status != 'PRESENT'
            ? '${result.studentName} — ${result.message}'
            : '${result.studentName} — $spanishStatus';

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(text, style: const TextStyle(fontWeight: FontWeight.bold)),
            backgroundColor: AppTheme.isDark ? Color.lerp(statusColor, Colors.black, 0.45) : statusColor,
            duration: Duration(seconds: result.status == 'PRESENT' && !result.alreadyRegistered ? 2 : 4),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      HapticFeedback.heavyImpact();
      final foreign = e is ScanRejected && e.isForeignStudent;
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              foreign ? '⚠ NO ES DE ESTA CLASE\n$e' : e.toString().replaceAll('Exception: ', ''),
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            backgroundColor: foreign ? Colors.orange.shade900 : Colors.red.shade800,
            duration: Duration(seconds: foreign ? 5 : 3),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
      // Un rechazo (antes de hora, otro curso, sin conexión) no deja el carnet bloqueado:
      // se puede volver a leer pasados unos segundos.
      Future.delayed(const Duration(seconds: 4), () => _scannedTokens.remove(rawValue));
    } finally {
      await Future.delayed(const Duration(milliseconds: 1200));
      if (mounted) {
        setState(() {
          _isProcessingScan = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final settingsAsync = ref.watch(attendanceSettingsProvider);

    return Scaffold(
      backgroundColor: AppTheme.night,
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text(
          widget.courseTitle != null
              ? 'ESCÁNER: ${widget.courseTitle!.toUpperCase()}'
              : 'ESCÁNER DE ASISTENCIA QR',
          style: textTheme.labelSmall,
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.flash_on_outlined),
            onPressed: () => (PlatformSupport.cameraScanner ? cameraController.toggleTorch() : null),
          ),
        ],
      ),
      body: settingsAsync.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppTheme.onBlue),
        ),
        error: (err, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Text(
              'No fue posible cargar las reglas de asistencia.\n$err',
              textAlign: TextAlign.center,
              style: textTheme.bodyLarge?.copyWith(color: AppTheme.onBlue),
            ),
          ),
        ),
        data: (settings) {
          if (!settings.enableQrAttendance) {
            return Center(
              child: Container(
                margin: const EdgeInsets.all(24),
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: AppTheme.pureWhite,
                  border: Border.all(color: AppTheme.lineGray),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.qr_code_scanner,
                        size: 48, color: AppTheme.slateGray),
                    const SizedBox(height: 16),
                    Text(
                      'ESCÁNER QR DESHABILITADO',
                      style: textTheme.labelSmall
                          ?.copyWith(color: AppTheme.inkBlack),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'La toma de asistencia mediante código QR ha sido desactivada temporalmente por la Dirección en la configuración institucional.',
                      textAlign: TextAlign.center,
                      style:
                          textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray),
                    ),
                  ],
                ),
              ),
            );
          }

          return Stack(
            children: [
              // 1. Cámara
              QrCameraView(
                controller: cameraController,
                onDetect: (capture) {
                  final List<Barcode> barcodes = capture.barcodes;
                  for (final barcode in barcodes) {
                    final String? rawValue = barcode.rawValue;
                    if (rawValue != null) {
                      _handleScan(rawValue);
                    }
                  }
                },
              ),

              // 2. Overlay Estilo Suizo
              Container(
                decoration: ShapeDecoration(
                  shape: QROverlayShape(
                    borderColor: _isProcessingScan
                        ? AppTheme.success
                        : AppTheme.swissBlue,
                    borderWidth: 2,
                    overlayColor: AppTheme.inkBlack.withValues(alpha: 0.8),
                  ),
                ),
              ),

              // 3. Textos guía y estado de tolerancia
              Positioned(
                top: 40,
                left: 16,
                right: 16,
                child: Column(
                  children: [
                    Text(
                      'POSICIONE EL CÓDIGO QR\nDENTRO DEL CUADRO',
                      textAlign: TextAlign.center,
                      style: textTheme.labelSmall
                          ?.copyWith(color: AppTheme.onBlue),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppTheme.inkBlack.withValues(alpha: 0.6),
                        border: Border.all(
                            color: AppTheme.lineGray.withValues(alpha: 0.3)),
                      ),
                      child: Text(
                        'Tolerancia de Atraso: ${settings.lateToleranceMinutes} min',
                        style: textTheme.bodySmall?.copyWith(
                          color: AppTheme.onBlue,
                          fontSize: 10,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // 4. Panel inferior: Lista de escaneados en vivo
              Positioned(
                bottom: 0,
                left: 0,
                right: 0,
                child: Container(
                  height: 220,
                  decoration: BoxDecoration(
                    color: AppTheme.pureWhite,
                    border: Border(
                        top: BorderSide(color: AppTheme.lineGray, width: 1)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(16.0),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text('REGISTROS EN TIEMPO REAL',
                                style: textTheme.labelSmall),
                            Text(
                              '${_scannedRecords.length} REGISTRADOS',
                              style: textTheme.labelSmall
                                  ?.copyWith(color: AppTheme.swissBlue),
                            ),
                          ],
                        ),
                      ),
                      const Divider(height: 1),
                      Expanded(
                        child: _scannedRecords.isEmpty
                            ? Center(
                                child: Text(
                                  'Aún no se han escaneado estudiantes.',
                                  style: textTheme.bodySmall
                                      ?.copyWith(color: AppTheme.slateGray),
                                ),
                              )
                            : ListView.separated(
                                padding: EdgeInsets.zero,
                                itemCount: _scannedRecords.length,
                                separatorBuilder: (_, __) =>
                                    const Divider(height: 1),
                                itemBuilder: (context, index) {
                                  final record = _scannedRecords[index];
                                  final spanishStatus =
                                      _formatStatus(record.status);
                                  final statusColor =
                                      _getStatusColor(record.status);

                                  return ListTile(
                                    contentPadding: const EdgeInsets.symmetric(
                                        horizontal: 16, vertical: 4),
                                    leading: Icon(
                                      record.status == 'PRESENT'
                                          ? Icons.check_circle
                                          : Icons.access_time_filled,
                                      color: statusColor,
                                    ),
                                    title: Text(
                                      record.studentName,
                                      style: textTheme.bodyLarge?.copyWith(
                                        color: AppTheme.inkBlack,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                    subtitle: Text(
                                      spanishStatus,
                                      style: TextStyle(
                                        fontSize: 10,
                                        fontWeight: FontWeight.bold,
                                        color: statusColor,
                                      ),
                                    ),
                                    trailing: Text(
                                      '${record.timestamp.hour.toString().padLeft(2, '0')}:${record.timestamp.minute.toString().padLeft(2, '0')}',
                                      style: textTheme.labelSmall
                                          ?.copyWith(color: AppTheme.slateGray),
                                    ),
                                  );
                                },
                              ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class QROverlayShape extends ShapeBorder {
  final Color borderColor;
  final double borderWidth;
  final Color overlayColor;

  const QROverlayShape({
    this.borderColor = Colors.white,
    this.borderWidth = 1.0,
    this.overlayColor = const Color(0x88000000),
  });

  @override
  EdgeInsetsGeometry get dimensions => const EdgeInsets.all(10);

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) => Path();

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    return Path()..addRect(rect);
  }

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    final width = rect.width;
    final height = rect.height;
    final size = width < height ? width * 0.7 : height * 0.7;
    final center = Offset(width / 2, height / 2 - 100);
    final cutOutRect =
        Rect.fromCenter(center: center, width: size, height: size);

    final backgroundPaint = Paint()
      ..color = overlayColor
      ..style = PaintingStyle.fill;

    final path = Path()
      ..addRect(rect)
      ..addRect(cutOutRect)
      ..fillType = PathFillType.evenOdd;

    canvas.drawPath(path, backgroundPaint);

    final borderPaint = Paint()
      ..color = borderColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = borderWidth;

    canvas.drawRect(cutOutRect, borderPaint);
  }

  @override
  ShapeBorder scale(double t) => this;
}