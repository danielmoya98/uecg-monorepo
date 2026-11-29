import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import 'reveal.dart';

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

  const SwissCard({
    super.key,
    required this.label,
    required this.content,
    this.actionText,
    this.onAction,
    this.trailing,
    this.index = 0,
  });

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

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
                Container(
                  width: 6,
                  height: 6,
                  decoration: const BoxDecoration(
                    color: AppTheme.swissBlue,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 8),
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
                    side: const BorderSide(color: AppTheme.swissBlue, width: 1.5),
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
