import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../motion/app_motion.dart';
import '../theme/app_theme.dart';

/// Bloque de carga con destello suave (sustituye al spinner genérico).
class SkeletonBox extends StatelessWidget {
  const SkeletonBox({super.key, this.width, this.height = 16, this.radius = 8});

  final double? width;
  final double height;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final box = Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: AppTheme.lineGray.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(radius),
      ),
    );
    if (AppMotion.reduced(context)) return box;
    return box
        .animate(onPlay: (controller) => controller.repeat())
        .shimmer(
          duration: 1400.ms,
          color: AppTheme.pureWhite.withValues(alpha: 0.8),
        );
  }
}

/// Tarjeta esqueleto con el mismo marco que [SwissCard].
class SkeletonCard extends StatelessWidget {
  const SkeletonCard({super.key, this.lines = 3, this.height});

  final int lines;
  final double? height;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      height: height,
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SkeletonBox(width: 110, height: 10),
          const SizedBox(height: 18),
          for (var i = 0; i < lines; i++) ...[
            SkeletonBox(width: i == lines - 1 ? 160 : double.infinity, height: 14),
            if (i != lines - 1) const SizedBox(height: 12),
          ],
        ],
      ),
    );
  }
}
