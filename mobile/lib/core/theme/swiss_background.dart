import 'package:flutter/material.dart';
import 'app_theme.dart';

class SwissBackground extends StatelessWidget {
  final Widget child;

  const SwissBackground({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        // 1. Capa geométrica fija. Antes giraba sin parar (una vuelta cada 2
        // min): con opacidad del 2 % el giro no se percibía, pero obligaba a
        // redibujar la pantalla completa —con el formulario encima— 60 veces por
        // segundo mientras el usuario escribía, gastando batería y causando
        // tirones en teléfonos de gama baja.
        Positioned.fill(
          child: RepaintBoundary(
            child: CustomPaint(painter: _SwissGeometryPainter(ink: AppTheme.inkBlack, blue: AppTheme.swissBlue)),
          ),
        ),

        // 2. Línea de retícula estática
        Positioned(
          left: 32.0,
          top: 0,
          bottom: 0,
          child: Container(
            width: 1,
            color: AppTheme.lineGray.withValues(alpha: 0.3),
          ),
        ),

        // 3. Contenido (capa propia: sus animaciones no repintan el fondo).
        RepaintBoundary(child: child),
      ],
    );
  }
}

class _SwissGeometryPainter extends CustomPainter {
  const _SwissGeometryPainter({required this.ink, required this.blue});

  final Color ink;
  final Color blue;

  @override
  void paint(Canvas canvas, Size size) {
    final strokePaint = Paint()
      ..color = ink.withValues(alpha: 0.02) // Opacidad mínima
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0;

    final fillPaint = Paint()
      ..color = blue.withValues(alpha: 0.015)
      ..style = PaintingStyle.fill;

    // Círculo masivo descentrado (Eje de rotación)
    final center = Offset(size.width * 0.8, size.height * -0.1);
    canvas.drawCircle(center, size.width * 0.7, strokePaint);
    canvas.drawCircle(center, size.width * 0.65, strokePaint);

    // Cuadrado abstracto inferior
    canvas.drawRect(
      Rect.fromLTWH(-size.width * 0.2, size.height * 0.7, size.width * 0.6, size.width * 0.6),
      fillPaint,
    );
  }

  @override
  // Solo se repinta si cambia el tema (claro/oscuro).
  bool shouldRepaint(_SwissGeometryPainter old) => old.ink != ink || old.blue != blue;
}
