import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../motion/app_motion.dart';
import '../theme/app_theme.dart';

/// Anillo de progreso animado (0-100). El color indica aprobación (Ley 070: 51).
class ScoreRing extends StatelessWidget {
  const ScoreRing({
    super.key,
    required this.value,
    this.max = 100,
    this.size = 132,
    this.strokeWidth = 10,
    this.color,
    this.child,
  });

  final double value;
  final double max;
  final double size;
  final double strokeWidth;
  final Color? color;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final target = (value / max).clamp(0.0, 1.0);
    final ringColor = color ?? AppTheme.swissBlue;
    final duration = AppMotion.scaled(context, AppMotion.slow * 2);

    return SizedBox(
      width: size,
      height: size,
      child: TweenAnimationBuilder<double>(
        tween: Tween<double>(begin: 0, end: target),
        duration: duration,
        curve: AppMotion.enter,
        builder: (context, progress, _) => CustomPaint(
          painter: _RingPainter(
            progress: progress,
            color: ringColor,
            track: AppTheme.lineGray,
            strokeWidth: strokeWidth,
          ),
          child: Center(child: child),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter({
    required this.progress,
    required this.color,
    required this.track,
    required this.strokeWidth,
  });

  final double progress;
  final Color color;
  final Color track;
  final double strokeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final arcRect = rect.deflate(strokeWidth / 2);

    final trackPaint = Paint()
      ..color = track
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawArc(arcRect, 0, math.pi * 2, false, trackPaint);

    final progressPaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = strokeWidth;
    canvas.drawArc(arcRect, -math.pi / 2, math.pi * 2 * progress, false, progressPaint);
  }

  @override
  bool shouldRepaint(covariant _RingPainter old) =>
      old.progress != progress || old.color != color;
}

/// Barra horizontal animada (0-1).
class AnimatedBar extends StatelessWidget {
  const AnimatedBar({
    super.key,
    required this.value,
    this.color,
    this.height = 8,
    this.markerAt,
  });

  final double value;
  final Color? color;
  final double height;

  /// Posición (0-1) de una marca, p. ej. el mínimo aprobatorio (0.51).
  final double? markerAt;

  @override
  Widget build(BuildContext context) {
    final target = value.clamp(0.0, 1.0);
    final barColor = color ?? AppTheme.swissBlue;
    final duration = AppMotion.scaled(context, AppMotion.slow * 1.5);

    return LayoutBuilder(
      builder: (context, constraints) {
        return SizedBox(
          height: height,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                decoration: BoxDecoration(
                  color: AppTheme.lineGray.withValues(alpha: 0.7),
                  borderRadius: BorderRadius.circular(height),
                ),
              ),
              TweenAnimationBuilder<double>(
                tween: Tween<double>(begin: 0, end: target),
                duration: duration,
                curve: AppMotion.enter,
                builder: (context, w, _) => FractionallySizedBox(
                  alignment: Alignment.centerLeft,
                  widthFactor: w,
                  child: Container(
                    decoration: BoxDecoration(
                      color: barColor,
                      borderRadius: BorderRadius.circular(height),
                    ),
                  ),
                ),
              ),
              if (markerAt != null)
                Positioned(
                  left: constraints.maxWidth * markerAt!.clamp(0.0, 1.0) - 0.5,
                  top: -2,
                  bottom: -2,
                  child: Container(
                    width: 1.5,
                    color: AppTheme.inkBlack.withValues(alpha: 0.35),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}
