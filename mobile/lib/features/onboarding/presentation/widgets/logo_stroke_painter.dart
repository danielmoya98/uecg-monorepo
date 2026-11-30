import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'logo_geometry.dart';

/// Pinta el logo en tres capas animables:
/// 1. **Trazo**: cada contorno se dibuja como con una pluma (path drawing), con
///    un punto de luz en la punta.
/// 2. **Relleno**: la silueta aparece cuando el trazo casi termina.
/// 3. **Halo**: un resplandor suave detrás del emblema.
class LogoStrokePainter extends CustomPainter {
  LogoStrokePainter({
    required this.geometry,
    required this.draw,
    required this.fill,
    required this.glow,
    required this.color,
  });

  final LogoGeometry geometry;

  /// 0 → 1: avance del trazo.
  final double draw;

  /// 0 → 1: opacidad del relleno (el trazo se desvanece a la inversa).
  final double fill;

  /// 0 → 1: intensidad del halo.
  final double glow;
  final Color color;

  /// Cuánto se escalona el inicio de cada contorno (fracción del total).
  static const double _stagger = 0.35;

  @override
  void paint(Canvas canvas, Size size) {
    final b = geometry.bounds;
    final scale = math.min(size.width / b.width, size.height / b.height);
    canvas
      ..save()
      ..translate(
        (size.width - b.width * scale) / 2 - b.left * scale,
        (size.height - b.height * scale) / 2 - b.top * scale,
      )
      ..scale(scale);

    // En unidades del SVG: 1 px de pantalla = 1 / scale.
    final px = 1 / scale;

    // Halo con un degradado radial (un solo círculo): mucho más barato que un
    // desenfoque de la silueta en cada frame en teléfonos de gama baja.
    if (glow > 0) {
      final r = math.max(b.width, b.height) * 0.62;
      canvas.drawCircle(
        b.center,
        r,
        Paint()
          ..shader = RadialGradient(
            colors: [color.withValues(alpha: 0.30 * glow), color.withValues(alpha: 0)],
          ).createShader(Rect.fromCircle(center: b.center, radius: r)),
      );
    }

    if (fill > 0) {
      canvas.drawPath(geometry.path, Paint()..color = color.withValues(alpha: fill));
    }

    final strokeAlpha = (1 - fill).clamp(0.0, 1.0);
    if (draw > 0 && strokeAlpha > 0) {
      final stroke = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4 * px
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..color = color.withValues(alpha: 0.95 * strokeAlpha);
      // Punta de la pluma: núcleo + aura translúcida (sin desenfoque).
      final sparkCore = Paint()..color = color.withValues(alpha: strokeAlpha);
      final sparkAura = Paint()..color = color.withValues(alpha: 0.22 * strokeAlpha);

      final contours = geometry.contours;
      for (var i = 0; i < contours.length; i++) {
        final delay = contours.length == 1 ? 0.0 : _stagger * i / (contours.length - 1);
        final t = ((draw - delay) / (1 - _stagger)).clamp(0.0, 1.0);
        if (t == 0) continue;
        if (t == 1) {
          canvas.drawPath(geometry.fullContours[i], stroke);
          continue;
        }
        final c = contours[i];
        final end = c.length * Curves.easeInOutSine.transform(t);
        canvas.drawPath(c.extractPath(0, end), stroke);
        final tip = c.getTangentForOffset(end)?.position;
        if (tip != null) {
          canvas
            ..drawCircle(tip, 4.5 * px, sparkAura)
            ..drawCircle(tip, 1.8 * px, sparkCore);
        }
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(LogoStrokePainter old) =>
      old.draw != draw || old.fill != fill || old.glow != glow || old.color != color || old.geometry != geometry;
}
