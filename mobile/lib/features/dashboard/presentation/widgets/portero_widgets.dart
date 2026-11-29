import 'package:flutter/material.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/departure_models.dart';
import '../utils/time_utils.dart';

/// Utilidades y piezas visuales compartidas por las vistas del portero.
class PorteroFormat {
  PorteroFormat._();

  static String time(DateTime? t) =>
      t == null ? '--:--' : '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  static const _weekdays = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO'];

  /// "JUEVES 26 NOV" o "HOY · 26 NOV".
  static String dayLabel(DateTime day, {DateTime? now}) {
    final today = now ?? DateTime.now();
    final isToday = day.year == today.year && day.month == today.month && day.day == today.day;
    final yesterday = today.subtract(const Duration(days: 1));
    final isYesterday = day.year == yesterday.year && day.month == yesterday.month && day.day == yesterday.day;
    final date = '${day.day} ${TimeUtils.shortMonths[day.month - 1].toUpperCase()}';
    if (isToday) return 'HOY · $date';
    if (isYesterday) return 'AYER · $date';
    return '${_weekdays[day.weekday - 1]} $date';
  }

  static String titleCase(String text) => text
      .toLowerCase()
      .split(RegExp(r'\s+'))
      .where((w) => w.isNotEmpty)
      .map((w) => '${w[0].toUpperCase()}${w.substring(1)}')
      .join(' ');

  static String initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    return parts.take(2).map((w) => w[0].toUpperCase()).join();
  }
}

/// Ícono y colores de cada tipo de salida.
extension DepartureTypeStyle on DepartureType {
  IconData get icon => switch (this) {
        DepartureType.tutorPickup => Icons.family_restroom_rounded,
        DepartureType.temporaryPass => Icons.confirmation_number_outlined,
        DepartureType.autonomous => Icons.directions_walk_rounded,
      };

  String get shortLabel => switch (this) {
        DepartureType.tutorPickup => 'TUTOR',
        DepartureType.temporaryPass => 'PASE',
        DepartureType.autonomous => 'AUTÓNOMO',
      };

  Color get color => switch (this) {
        DepartureType.tutorPickup => AppTheme.swissBlue,
        DepartureType.temporaryPass => AppTheme.warning,
        DepartureType.autonomous => AppTheme.success,
      };

  Color get soft => switch (this) {
        DepartureType.tutorPickup => AppTheme.surfaceTint,
        DepartureType.temporaryPass => AppTheme.warningSoft,
        DepartureType.autonomous => AppTheme.successSoft,
      };
}

class DepartureTypePill extends StatelessWidget {
  const DepartureTypePill({super.key, required this.type});

  final DepartureType type;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: type.soft, borderRadius: BorderRadius.circular(20)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(type.icon, size: 12, color: type.color),
          const SizedBox(width: 4),
          Text(
            type.shortLabel,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(fontSize: 9, color: type.color),
          ),
        ],
      ),
    );
  }
}

/// Fila de una salida registrada (inicio e historial).
class DepartureTile extends StatelessWidget {
  const DepartureTile({super.key, required this.record, this.onTap});

  final DepartureRecord record;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 52,
              child: Text(
                PorteroFormat.time(record.timestamp),
                style: textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w800,
                  color: AppTheme.inkBlack,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    PorteroFormat.titleCase(record.studentName),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, color: AppTheme.inkBlack),
                  ),
                  if (record.classroom.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(record.classroom, style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
                  ],
                  const SizedBox(height: 4),
                  Text(
                    'Retira: ${PorteroFormat.titleCase(record.pickedUpByName)} · ${PorteroFormat.titleCase(record.relationship)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.inkBlack),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            DepartureTypePill(type: record.type),
          ],
        ),
      ),
    );
  }
}

/// Indicador numérico compacto con etiqueta.
class PorteroStatTile extends StatelessWidget {
  const PorteroStatTile({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    this.tint,
    this.softTint,
    this.caption,
  });

  final String label;
  final Widget value;
  final IconData icon;
  final Color? tint;
  final Color? softTint;
  Color get color => tint ?? AppTheme.swissBlue;
  Color get soft => softTint ?? AppTheme.surfaceTint;
  final String? caption;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        border: Border.all(color: AppTheme.lineGray),
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            child: Icon(icon, size: 18, color: color),
          ),
          const SizedBox(height: 12),
          DefaultTextStyle.merge(
            style: textTheme.displayLarge?.copyWith(fontSize: 26, color: color, letterSpacing: -0.5),
            child: value,
          ),
          const SizedBox(height: 4),
          Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
          if (caption != null) ...[
            const SizedBox(height: 4),
            Text(caption!, style: textTheme.bodyLarge?.copyWith(fontSize: 11)),
          ],
        ],
      ),
    );
  }
}

/// Aviso con ícono y fondo suave (reglas de retiro, resultados).
class PorteroBanner extends StatelessWidget {
  const PorteroBanner({super.key, required this.icon, required this.text, required this.color, required this.soft});

  final IconData icon;
  final String text;
  final Color color;
  final Color soft;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: color, height: 1.35),
            ),
          ),
        ],
      ),
    );
  }
}

/// Encabezado de hoja inferior con asa.
class SheetHandle extends StatelessWidget {
  const SheetHandle({super.key});

  @override
  Widget build(BuildContext context) => Center(
        child: Container(
          width: 40,
          height: 4,
          margin: const EdgeInsets.only(bottom: 16),
          decoration: BoxDecoration(color: AppTheme.lineGray, borderRadius: BorderRadius.circular(2)),
        ),
      );
}

/// Contenedor estándar de las hojas del portero.
class PorteroSheetFrame extends StatelessWidget {
  const PorteroSheetFrame({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.of(context).viewInsets.bottom;
    // Material (no Container con color) para que ListTile/InkWell pinten su efecto táctil.
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.9),
      child: Material(
        color: AppTheme.pureWhite,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Padding(
          padding: EdgeInsets.fromLTRB(24, 12, 24, 24 + bottom),
          child: SafeArea(top: false, child: SingleChildScrollView(child: child)),
        ),
      ),
    );
  }
}
