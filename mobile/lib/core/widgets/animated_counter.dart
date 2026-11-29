import 'package:flutter/material.dart';
import '../motion/app_motion.dart';

/// Número que "cuenta" hasta su valor. Usa cifras tabulares para que no vibre.
class AnimatedCounter extends StatelessWidget {
  const AnimatedCounter({
    super.key,
    required this.value,
    this.decimals = 0,
    this.suffix = '',
    this.style,
  });

  final num value;
  final int decimals;
  final String suffix;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final resolved = (style ?? DefaultTextStyle.of(context).style).copyWith(
      fontFeatures: const [FontFeature.tabularFigures()],
    );

    if (AppMotion.reduced(context)) {
      return Text('${value.toStringAsFixed(decimals)}$suffix', style: resolved);
    }

    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0, end: value.toDouble()),
      duration: AppMotion.slow * 2,
      curve: AppMotion.enter,
      builder: (context, current, _) =>
          Text('${current.toStringAsFixed(decimals)}$suffix', style: resolved),
    );
  }
}
