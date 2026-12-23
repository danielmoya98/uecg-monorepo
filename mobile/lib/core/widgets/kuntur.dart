import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../motion/app_motion.dart';

/// Qué está haciendo Kuntur. Celebrar queda para los Momentos clave.
enum KunturPose {
  celebrate('celebrando'),

  /// Bienvenida y buenas noticias.
  greet('saludando'),

  /// Explica qué hacer en una pantalla que todavía está vacía.
  point('señalando'),

  /// Sin pendientes.
  rest('descansando'),

  /// Algo que todavía no está listo.
  think('pensando'),

  /// Un error, o un estudiante que no promovió.
  encourage('dando ánimo');

  const KunturPose(this.label);

  final String label;
}

/// Kuntur, el cóndor del colegio, dibujado por código según `docs/ideas/kuntur/poses.svg`:
/// no pesa en la app, se ve nítido en cualquier pantalla y cada parte se puede animar.
class Kuntur extends StatelessWidget {
  const Kuntur({super.key, required this.size, this.pose = KunturPose.celebrate, this.wings = 1, this.cap = 0, this.motion = 1});

  /// Alto del dibujo; el ancho es el mismo.
  final double size;

  final KunturPose pose;

  /// Solo al celebrar. Alas: 0 recogidas, 1 en alto celebrando (puede pasarse un poco por el rebote).
  final double wings;

  /// Birrete: 0 sin él, 1 puesto. Entre medio va cayendo sobre la cabeza.
  final double cap;

  /// Avance del gesto de las demás poses, de 0 a 1 (1 es la pose quieta).
  final double motion;

  @override
  Widget build(BuildContext context) => Semantics(
        image: true,
        label: 'Kuntur, el cóndor del colegio, ${pose.label}',
        child: CustomPaint(size: Size.square(size), painter: _KunturPainter(pose, wings, cap, motion)),
      );
}

/// Kuntur con su gesto: se mueve una sola vez al aparecer y queda quieto, para no gastar batería.
/// Con «reducir animaciones» aparece ya quieto.
class KunturFigure extends StatelessWidget {
  const KunturFigure({super.key, required this.pose, required this.size});

  final KunturPose pose;
  final double size;

  @override
  Widget build(BuildContext context) => RepaintBoundary(
        child: DecoratedBox(
          // Resplandor: separa las plumas oscuras de los fondos oscuros.
          decoration: const BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(colors: [Color(0xCC8D95FF), Color(0x008D95FF)], stops: [0.45, 1]),
          ),
          child: TweenAnimationBuilder<double>(
            tween: Tween(begin: AppMotion.reduced(context) ? 1 : 0, end: 1),
            duration: AppMotion.scaled(context, const Duration(milliseconds: 1400)),
            builder: (_, t, __) => Kuntur(size: size, pose: pose, motion: t),
          ),
        ),
      );
}

typedef _Oval = void Function(double cx, double cy, double rx, double ry, Color color);

class _KunturPainter extends CustomPainter {
  _KunturPainter(this.pose, this.wings, this.cap, this.motion);

  final KunturPose pose;
  final double wings;
  final double cap;
  final double motion;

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
  static const _ink = Color(0xFF111827);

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
  static final _closedEyes = Path()
    ..moveTo(-17, -22)
    ..quadraticBezierTo(-11, -17, -5, -22)
    ..moveTo(5, -22)
    ..quadraticBezierTo(11, -17, 17, -22);
  /// Cejas levantadas hacia el centro: gesto de cariño.
  static final _kindBrows = Path()
    ..moveTo(-19, -33)
    ..lineTo(-8, -37)
    ..moveTo(8, -37)
    ..lineTo(19, -33);
  static final _heart = Path()
    ..moveTo(0, 8)
    ..cubicTo(-14, -2, -7, -12, 0, -5)
    ..cubicTo(7, -12, 14, -2, 0, 8)
    ..close();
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
    if (pose != KunturPose.celebrate) return _paintGesture(canvas, fill, oval);

    // Alas: giran desde el hombro, de pegadas al cuerpo a levantadas.
    for (final side in const [-1.0, 1.0]) {
      canvas.save();
      canvas.translate(side * 34, 16);
      canvas.rotate(side * (160 - 125 * wings) * math.pi / 180);
      oval(0, -32, 13, 36, _feather);
      canvas.restore();
    }

    _paintBody(oval);

    oval(0, -20, 28, 28, _skin);
    // El birrete rebota al caer: la cresta se oculta antes y ya no vuelve a asomar.
    if (cap < 0.6) canvas.drawPath(_crestPath, fill..color = _crest);
    if (cap > 0) _paintCap(canvas, fill);
    oval(0, 10, 38, 11, _collar);
    canvas.drawPath(_tiePath, fill..color = _tie);

    canvas.drawPath(_eyes, _stroke(_ink));
    canvas.drawPath(_beakPath, fill..color = _beak);
    oval(-20, -11, 4.5, 2.5, _cheek);
    oval(20, -11, 4.5, 2.5, _cheek);
  }

  static Paint _stroke(Color color) => Paint()
    ..color = color
    ..style = PaintingStyle.stroke
    ..strokeWidth = 2.5
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round;

  void _paintBody(_Oval oval) {
    oval(0, 42, 44, 46, _body);
    oval(0, 52, 24, 26, _belly);
    oval(-14, 86, 10, 4.5, _feet);
    oval(14, 86, 10, 4.5, _feet);
  }

  void _paintGesture(Canvas canvas, Paint fill, _Oval oval) {
    final rest = pose == KunturPose.rest;
    final point = pose == KunturPose.point;
    // Se asienta rápido y el detalle (rayitas, puntos, corazón) aparece al final.
    final settle = Curves.easeOutCubic.transform((motion * 1.6).clamp(0.0, 1.0));
    final detail = ((motion - 0.5) * 2).clamp(0.0, 1.0);
    final accent = _stroke(_gold.withValues(alpha: detail));

    /// Ala desde el hombro: 0° hacia arriba, 180° pegada al cuerpo.
    void wing(double side, double degrees, {double y = 16}) {
      canvas.save();
      canvas.translate(side * 34, y);
      canvas.rotate(side * degrees * math.pi / 180);
      oval(0, -32, 12, 35, _feather);
      canvas.restore();
    }

    if (point) {
      // El ala estirada necesita sitio a la derecha.
      canvas.translate(-14, 8);
      canvas.scale(0.9);
    } else if (pose == KunturPose.encourage) {
      // Con las alas abiertas ocupa más ancho.
      canvas.translate(0, 12);
      canvas.scale(0.82);
    }
    if (rest) {
      oval(0, 56, 50, 34, _body);
      oval(-16, 88, 10, 4, _feet);
      oval(16, 88, 10, 4, _feet);
      wing(-1, 150, y: 28);
      wing(1, 150, y: 28);
      // La cabeza baja mientras se duerme.
      canvas.translate(0, 6 + 10 * settle);
    } else {
      switch (pose) {
        case KunturPose.greet:
          wing(-1, 165);
          // Dos vaivenes que se van apagando.
          wing(1, 160 - 125 * settle + 16 * math.sin(motion * math.pi * 5) * (1 - motion));
        case KunturPose.encourage:
          wing(-1, 165 - 60 * settle);
          wing(1, 165 - 60 * settle);
        default:
          wing(-1, 165);
          if (point) wing(1, 165 - 72 * settle, y: 24);
      }
      _paintBody(oval);
    }

    oval(0, -20, 28, 28, _skin);
    canvas.drawPath(_crestPath, fill..color = _crest);
    oval(0, 10, 38, 11, _collar);
    if (!rest) canvas.drawPath(_tiePath, fill..color = _tie);

    if (rest) {
      canvas.drawPath(_closedEyes, _stroke(_ink));
    } else {
      // Hacia dónde mira.
      final gaze = switch (pose) {
        KunturPose.point => Offset(3.5 * settle, 0.5),
        KunturPose.think => Offset(2.5 * settle, -3 * settle),
        _ => const Offset(0.5, 1),
      };
      for (final x in const [-11.0, 11.0]) {
        oval(x, -24, 7.5, 7.5, Colors.white);
        oval(x + gaze.dx, -24 + gaze.dy, 4.2, 4.2, _ink);
        oval(x + gaze.dx + 1.4, -25.6 + gaze.dy, 1.3, 1.3, Colors.white);
      }
      if (pose == KunturPose.encourage) canvas.drawPath(_kindBrows, _stroke(_ink));
    }
    canvas.drawPath(_beakPath, fill..color = _beak);
    oval(-20, -11, 4.5, 2.5, _cheek);
    oval(20, -11, 4.5, 2.5, _cheek);

    switch (pose) {
      case KunturPose.greet:
        canvas.drawPath(
          Path()
            ..moveTo(66, -38)
            ..relativeLineTo(6, -8)
            ..moveTo(71, -28)
            ..relativeLineTo(8, -4),
          accent,
        );
      case KunturPose.point:
        canvas.drawPath(
          Path()
            ..moveTo(92, 6)
            ..relativeLineTo(6, -4)
            ..moveTo(94, 16)
            ..relativeLineTo(8, 0)
            ..moveTo(92, 26)
            ..relativeLineTo(6, 4),
          accent,
        );
      case KunturPose.rest:
        canvas.drawPath(
          Path()
            ..moveTo(32, -46)
            ..relativeLineTo(10, 0)
            ..relativeLineTo(-10, 10)
            ..relativeLineTo(10, 0)
            ..moveTo(50, -64)
            ..relativeLineTo(8, 0)
            ..relativeLineTo(-8, 8)
            ..relativeLineTo(8, 0),
          accent,
        );
      case KunturPose.think:
        // El ala al mentón, por delante del cuerpo.
        canvas.save();
        canvas.translate(38, 40);
        canvas.rotate((-15 - 38 * settle) * math.pi / 180);
        oval(0, -14, 11, 29, _feather);
        canvas.restore();
        for (var i = 0; i < 3; i++) {
          final shown = ((motion - 0.4 - i * 0.15) * 5).clamp(0.0, 1.0);
          oval(36.0 + i * 12, -44.0 - i * 9, 2.5 + i * 1.3, 2.5 + i * 1.3,
              _gold.withValues(alpha: shown));
        }
      case KunturPose.encourage:
        canvas.save();
        canvas.translate(46, -46);
        canvas.scale(detail);
        canvas.drawPath(_heart, fill..color = const Color(0xFFE05252));
        canvas.restore();
      case KunturPose.celebrate:
        break;
    }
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
  bool shouldRepaint(_KunturPainter old) =>
      old.pose != pose || old.wings != wings || old.cap != cap || old.motion != motion;
}
