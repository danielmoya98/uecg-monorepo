import 'package:flutter/material.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/departure_models.dart';
import '../utils/date_labels.dart';
import 'departure_sheets.dart';
import 'portero_widgets.dart';

/// «Hoy, 08:05».
String listLabel(DateTime at) => '${dayLabel(at)}, ${PorteroFormat.time(at)}';

/// Resultado de escanear sin internet: reconoce el carnet, sin registrar nada.
class OfflineCardSheet extends StatelessWidget {
  const OfflineCardSheet({
    super.key,
    required this.result,
    this.footer = 'Para saber quién puede retirarlo y registrar la salida hace falta internet.',
  });

  final OfflineScanResult result;
  final String footer;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final student = result.student;
    final (icon, text, color, soft) = switch (result.status) {
      OfflineScanStatus.valid => (
          Icons.verified_rounded,
          'Carnet vigente según la lista guardada.',
          AppTheme.success,
          AppTheme.successSoft,
        ),
      OfflineScanStatus.unknown => (
          Icons.gpp_maybe_outlined,
          'Este código no está en la lista. Puede ser falso, estar anulado o ser un carnet nuevo. Confirma con Dirección.',
          AppTheme.danger,
          AppTheme.dangerSoft,
        ),
      OfflineScanStatus.temporaryPass => (
          Icons.cloud_off_rounded,
          'Es un pase temporal: solo se verifica con internet. Confirma con Dirección.',
          AppTheme.warning,
          AppTheme.warningSoft,
        ),
      OfflineScanStatus.noList => (
          Icons.cloud_off_rounded,
          'Este celular aún no guardó la lista de carnets. Se guarda sola cuando hay internet.',
          AppTheme.warning,
          AppTheme.warningSoft,
        ),
    };
    return Column(
      key: const Key('offline-card-sheet'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        const SheetHandle(),
        Text('SIN INTERNET', style: textTheme.labelSmall?.copyWith(color: AppTheme.warning)),
        const SizedBox(height: 12),
        if (student != null) ...[
          ScannedStudentHeader(student: student),
          const SizedBox(height: 16),
        ],
        PorteroBanner(icon: icon, text: text, color: color, soft: soft),
        if (result.listAt case final at?) ...[
          const SizedBox(height: 10),
          Text('Lista guardada: ${listLabel(at)}', style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
        ],
        if (result.isOld(DateTime.now())) ...[
          const SizedBox(height: 10),
          PorteroBanner(
            icon: Icons.history_toggle_off_rounded,
            text: 'La lista tiene más de un día: un carnet anulado desde entonces se vería vigente.',
            color: AppTheme.warning,
            soft: AppTheme.warningSoft,
          ),
        ],
        const SizedBox(height: 10),
        Text(footer, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
        const SizedBox(height: 20),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton(
            key: const Key('offline-card-done'),
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            ),
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('LISTO', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.2)),
          ),
        ),
      ],
    );
  }
}
