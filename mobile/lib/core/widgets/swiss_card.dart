import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import 'reveal.dart';
import 'person_avatar.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// Tarjeta base de la app: línea suiza (acento + micro-etiqueta) con esquinas
/// suaves y sombra ligera. Entra con la coreografía escalonada compartida.
class SwissCard extends StatelessWidget {
  final String label;
  final Widget content;
  final String? actionText;
  final VoidCallback? onAction;
  final Widget? trailing;

  /// Posición en la lista para el retraso escalonado de entrada.
  final int index;

  /// Icono y color de la cabecera; si se omiten se deducen de [label].
  final IconData? icon;
  final AppAccent? accent;

  const SwissCard({
    super.key,
    required this.label,
    required this.content,
    this.actionText,
    this.onAction,
    this.trailing,
    this.index = 0,
    this.icon,
    this.accent,
  });

  static const _sections = <(List<String>, IconData, AppAccent)>[
    (['SEGURIDAD', 'ACCESO'], Icons.lock_outline_rounded, AppAccent.rose),
    (['APARIENCIA'], Icons.palette_outlined, AppAccent.fuchsia),
    (['ASISTENCIA', 'PRESENTES', 'FALTAS', 'ATRASOS'], Icons.fact_check_outlined, AppAccent.emerald),
    (['HORARIO', 'CLASES', 'JORNADA', 'CARGA'], Icons.schedule_rounded, AppAccent.sky),
    (['NOTAS', 'RENDIMIENTO', 'PROMEDIO', 'TRIM', 'APROBADAS', 'INSTANCIA'], Icons.auto_graph_rounded, AppAccent.violet),
    (['SALIDA', 'RETIRO', 'PASE', 'PASILLO', 'MOVIMIENTO', 'SALIERON'], Icons.directions_walk_rounded, AppAccent.teal),
    (['AVISOS', 'CITACIONES'], Icons.campaign_outlined, AppAccent.orange),
    (['SANCIONES', 'SEGUIM', 'LICENCIAS', 'GESTIONES'], Icons.assignment_outlined, AppAccent.amber),
    (['ESTUDIANTES', 'HIJOS', 'VINCULADOS'], Icons.groups_rounded, AppAccent.violet),
    (['CURSOS', 'MATERIAS', 'CURSO'], Icons.class_outlined, AppAccent.indigo),
    (['ESCANEAR'], Icons.qr_code_scanner_rounded, AppAccent.amber),
    (['HISTORIAL'], Icons.history_rounded, AppAccent.sky),
    (['PERFIL', 'DATOS', 'NOMBRE', 'CORREO', 'TELÉFONO', 'DOCUMENTO', 'RUDE'], Icons.badge_outlined, AppAccent.indigo),
    (['VIDA ESCOLAR', 'UNIDAD'], Icons.school_outlined, AppAccent.indigo),
  ];

  (IconData?, AppAccent) _style() {
    if (icon != null) return (icon, accent ?? AppAccent.indigo);
    // Se busca en español aunque la etiqueta ya venga traducida.
    final l = AppTexts.sourceOf(label).toUpperCase();
    for (final (keys, ic, ac) in _sections) {
      if (keys.any(l.contains)) return (ic, accent ?? ac);
    }
    return (null, accent ?? AppAccent.indigo);
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (headerIcon, headerAccent) = _style();

    return Reveal(
      index: index,
      child: Container(
        width: double.infinity,
        decoration: BoxDecoration(
          color: AppTheme.pureWhite,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          border: Border.all(color: AppTheme.lineGray, width: 1),
          boxShadow: [
            BoxShadow(
              color: AppTheme.swissBlue.withValues(alpha: 0.05),
              blurRadius: 18,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        padding: const EdgeInsets.all(20.0),
        margin: const EdgeInsets.only(bottom: 16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                if (headerIcon != null)
                  IconBadge(icon: headerIcon, accent: headerAccent, size: 28)
                else
                  Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(color: headerAccent.color, shape: BoxShape.circle),
                  ),
                SizedBox(width: headerIcon != null ? 10 : 8),
                Expanded(child: Text(label, style: textTheme.labelSmall)),
                if (trailing != null) trailing!,
              ],
            ),
            const SizedBox(height: 16),
            content,
            if (actionText != null && onAction != null) ...[
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppTheme.swissBlue,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                    ),
                    side: BorderSide(color: AppTheme.swissBlue, width: 1.5),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: onAction,
                  child: Text(actionText!),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
