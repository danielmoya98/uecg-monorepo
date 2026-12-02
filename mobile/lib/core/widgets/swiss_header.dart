import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../theme/app_theme.dart';
import 'person_avatar.dart';

/// Cabecera de inicio de cada rol: saludo, nombre y (opcional) el avatar 3D
/// del usuario, igual que en las pantallas de acceso.
class SwissHeader extends StatelessWidget {
  final String greeting;
  final String title;
  final Widget? trailing;

  /// Avatar 3D del usuario en sesión (según rol y género).
  final PersonKind? avatar;

  const SwissHeader({
    super.key,
    required this.greeting,
    required this.title,
    this.trailing,
    this.avatar,
  });

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final avatarSize = (MediaQuery.sizeOf(context).width * 0.14).clamp(44.0, 60.0);

    return Container(
      padding: const EdgeInsets.only(bottom: 20.0, top: 16.0),
      child: Stack(
        children: [
          // Línea base animada (crece de izquierda a derecha)
          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            child: Container(height: 1, color: AppTheme.lineGray)
                .animate()
                .scaleX(alignment: Alignment.centerLeft, duration: 800.ms, curve: Curves.easeOutCirc),
          ),
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                if (avatar != null) ...[
                  PersonAvatar(kind: avatar!, size: avatarSize)
                      .animate()
                      .fade(duration: 400.ms)
                      .scaleXY(begin: 0.85, curve: Curves.easeOutBack),
                  const SizedBox(width: 14),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(greeting.toUpperCase(),
                              style: textTheme.labelSmall?.copyWith(color: AppTheme.slateGray, letterSpacing: 2))
                          .animate()
                          .fade(duration: 500.ms)
                          .slideX(begin: -0.05),
                      const SizedBox(height: 2),
                      Text(
                        title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: textTheme.displayLarge?.copyWith(fontSize: 28, letterSpacing: -1, height: 1.05),
                      )
                          .animate()
                          .fade(delay: 150.ms, duration: 500.ms)
                          .slideX(begin: -0.05, curve: Curves.easeOutQuart),
                    ],
                  ),
                ),
                if (trailing != null) ...[
                  const SizedBox(width: 8),
                  // Con letra muy grande se achica en vez de desbordar la fila.
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.3),
                    child: FittedBox(fit: BoxFit.scaleDown, child: trailing!)
                        .animate()
                        .fade(delay: 300.ms)
                        .scaleXY(begin: 0.9, curve: Curves.easeOutBack),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
