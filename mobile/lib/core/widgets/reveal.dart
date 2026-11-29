import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../motion/app_motion.dart';

/// Entrada escalonada (fade + slide) reutilizable. Es la misma coreografía
/// del onboarding aplicada a cualquier bloque de la app.
class Reveal extends StatelessWidget {
  const Reveal({
    super.key,
    required this.child,
    this.index = 0,
    this.offsetY = 0.06,
  });

  final Widget child;

  /// Posición en la lista: define el retraso escalonado.
  final int index;

  /// Desplazamiento vertical inicial como fracción de la altura del widget.
  final double offsetY;

  @override
  Widget build(BuildContext context) {
    if (AppMotion.reduced(context)) return child;
    final delay = AppMotion.stagger * index;
    return child
        .animate()
        .fadeIn(delay: delay, duration: AppMotion.base, curve: AppMotion.enter)
        .slideY(
          begin: offsetY,
          end: 0,
          delay: delay,
          duration: AppMotion.slow,
          curve: AppMotion.enter,
        );
  }
}
