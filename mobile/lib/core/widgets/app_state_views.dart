import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../theme/app_theme.dart';
import 'kuntur.dart';
import 'reveal.dart';

/// Estado vacío amable y consistente.
class AppEmptyState extends StatelessWidget {
  const AppEmptyState({
    super.key,
    this.icon,
    this.pose,
    required this.title,
    this.message,
  }) : assert(icon != null || pose != null);

  final IconData? icon;

  /// Kuntur en lugar del ícono: descansa si no hay pendientes, señala si falta hacer algo
  /// y piensa si todavía no está listo.
  final KunturPose? pose;
  final String title;
  final String? message;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Reveal(
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
        decoration: BoxDecoration(
          color: AppTheme.surfaceTint,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        ),
        child: Column(
          children: [
            if (pose != null)
              // El título ya lo dice todo a un lector de pantalla.
              ExcludeSemantics(child: KunturFigure(pose: pose!, size: 104))
            else
              Icon(icon, size: 38, color: AppTheme.swissBlue.withValues(alpha: 0.55)),
            const SizedBox(height: 14),
            Text(
              title,
              textAlign: TextAlign.center,
              style: textTheme.labelSmall?.copyWith(color: AppTheme.inkBlack),
            ),
            if (message != null) ...[
              const SizedBox(height: 8),
              Text(
                message!,
                textAlign: TextAlign.center,
                style: textTheme.bodyLarge?.copyWith(fontSize: 14, height: 1.4),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Estado de error con reintento.
class AppErrorState extends StatelessWidget {
  const AppErrorState({super.key, required this.message, this.onRetry});

  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Reveal(
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 16),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: AppTheme.dangerSoft,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        ),
        child: Column(
          children: [
            const ExcludeSemantics(child: KunturFigure(pose: KunturPose.encourage, size: 88)),
            const SizedBox(height: 12),
            Text(
              message,
              textAlign: TextAlign.center,
              style: textTheme.bodyLarge?.copyWith(
                fontSize: 14,
                height: 1.4,
                color: AppTheme.inkBlack,
              ),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded, size: 18),
                label: Text(tr('REINTENTAR')),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppTheme.danger,
                  side: BorderSide(color: AppTheme.danger),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Apoyo a quien no promovió: nunca se celebra ni se dramatiza, se acompaña.
class SupportNote extends StatelessWidget {
  const SupportNote({super.key});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Row(
          children: [
            const ExcludeSemantics(child: KunturFigure(pose: KunturPose.encourage, size: 64)),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                tr('Este resultado no es el final del camino. Conversen con los docentes: el colegio acompaña la próxima gestión.'),
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 13, height: 1.4, color: AppTheme.inkBlack),
              ),
            ),
          ],
        ),
      );
}
