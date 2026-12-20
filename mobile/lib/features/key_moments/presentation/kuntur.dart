import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Kuntur, el cóndor del colegio, dibujado por código según `docs/ideas/kuntur/poses.svg`:
/// no pesa en la app, se ve nítido en cualquier pantalla y cada parte se puede animar.
class Kuntur extends StatelessWidget {
  const Kuntur({super.key, required this.size, this.wings = 1, this.cap = 0});

  /// Alto del dibujo; el ancho es el mismo.
  final double size;

  /// Alas: 0 recogidas, 1 en alto celebrando (puede pasarse un poco por el rebote).
  final double wings;

  /// Birrete: 0 sin él, 1 puesto. Entre medio va cayendo sobre la cabeza.
  final double cap;

  @override
  Widget build(BuildContext context) => Semantics(
        image: true,
        label: 'Kuntur, el cóndor del colegio, celebrando',
        child: CustomPaint(size: Size.square(size), painter: _KunturPainter(wings, cap)),
      );
}

class _KunturPainter extends CustomPainter {
  _KunturPainter(this.wings, this.cap);

  final double wings;
  final double cap;

  static const _feather = Color(0xFF1C2130);
  static const _body = Color(0xFF262B3A);
  static const _belly = Color(0xFF353C50);
  static const _feet = Color(0xFFE8A64B);
  static const _skin = Color(0xFFD9A99A);
  static const _crest = Color(0xFF9B2C2C);
  static const _collar = Color(0xFFF4F5FB);
  static const _tie = Color(0xFF2A35E8);
  static const _capBlue = Color(0xFF0B0B3D);
  static const _gold = Color(0xFFF5B301);
  static const _beak = Color(0xFFE8C38A);
  static const _cheek = Color(0xB3E07A7A);

  static final _tiePath = Path()
    ..moveTo(-7, 12)
    ..lineTo(7, 12)
    ..lineTo(0, 32)
    ..close();
  static final _crestPath = Path()
    ..moveTo(-8, -46)
    ..quadraticBezierTo(-4, -60, 2, -47)
    ..quadraticBezierTo(8, -58, 11, -44)
    ..close();
  static final _capPath = Path()
    ..moveTo(-28, -40)
    ..lineTo(0, -54)
    ..lineTo(28, -40)
    ..lineTo(0, -28)
    ..close();
  static final _eyes = Path()
    ..moveTo(-17, -22)
    ..quadraticBezierTo(-11, -29, -5, -22)
    ..moveTo(5, -22)
    ..quadraticBezierTo(11, -29, 17, -22);
  static final _beakPath = Path()
    ..moveTo(-8, -12)
    ..quadraticBezierTo(0, -18, 8, -12)
    ..quadraticBezierTo(6, 0, -2, 2)
    ..quadraticBezierTo(2, -6, -8, -12)
    ..close();

  @override
  void paint(Canvas canvas, Size size) {
    final fill = Paint()..isAntiAlias = true;
    void oval(double cx, double cy, double rx, double ry, Color color) => canvas.drawOval(
          Rect.fromCenter(center: Offset(cx, cy), width: rx * 2, height: ry * 2),
          fill..color = color,
        );

    // El dibujo original ocupa de -80 a 80 a lo ancho y de -68 a 92 a lo alto.
    canvas.scale(size.width / 160);
    canvas.translate(80, 68);

    // Alas: giran desde el hombro, de pegadas al cuerpo a levantadas.
    for (final side in const [-1.0, 1.0]) {
      canvas.save();
      canvas.translate(side * 34, 16);
      canvas.rotate(side * (160 - 125 * wings) * math.pi / 180);
      oval(0, -32, 13, 36, _feather);
      canvas.restore();
    }

    oval(0, 42, 44, 46, _body);
    oval(0, 52, 24, 26, _belly);
    oval(-14, 86, 10, 4.5, _feet);
    oval(14, 86, 10, 4.5, _feet);

    oval(0, -20, 28, 28, _skin);
    // El birrete rebota al caer: la cresta se oculta antes y ya no vuelve a asomar.
    if (cap < 0.6) canvas.drawPath(_crestPath, fill..color = _crest);
    if (cap > 0) _paintCap(canvas, fill);
    oval(0, 10, 38, 11, _collar);
    canvas.drawPath(_tiePath, fill..color = _tie);

    canvas.drawPath(
      _eyes,
      Paint()
        ..color = const Color(0xFF111827)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawPath(_beakPath, fill..color = _beak);
    oval(-20, -11, 4.5, 2.5, _cheek);
    oval(20, -11, 4.5, 2.5, _cheek);
  }

  void _paintCap(Canvas canvas, Paint fill) {
    final alpha = (cap * 3).clamp(0.0, 1.0);
    canvas.save();
    canvas.translate(0, -60 * (1 - cap));
    fill.color = _capBlue.withValues(alpha: alpha);
    canvas.drawRect(const Rect.fromLTWH(-14, -38, 28, 9), fill);
    canvas.drawPath(_capPath, fill);
    fill.color = _gold.withValues(alpha: alpha);
    canvas.drawLine(
      const Offset(24, -40),
      const Offset(26, -22),
      Paint()
        ..color = fill.color
        ..strokeWidth = 2,
    );
    canvas.drawCircle(const Offset(26, -21), 2.5, fill);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_KunturPainter old) => old.wings != wings || old.cap != cap;
}
