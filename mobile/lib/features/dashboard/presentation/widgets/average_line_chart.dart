import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/theme/app_theme.dart';

/// Línea de promedios de 0 a 100 con la marca de aprobación. Un trimestre sin
/// notas deja un hueco: nunca se dibuja como cero ni se une por encima.
class AverageLineChart extends StatelessWidget {
  const AverageLineChart({super.key, required this.labels, required this.values, required this.threshold});

  final List<String> labels;
  final List<double?> values;
  final int threshold;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final scaler = MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.6);
    return Semantics(
      label: [
        for (final (i, label) in labels.indexed) '$label ${values[i]?.toStringAsFixed(1) ?? tr('sin notas')}',
        tr('Mínimo para aprobar: {minimo}', {'minimo': threshold}),
      ].join('. '),
      child: SizedBox(
        height: 190,
        width: double.infinity,
        child: CustomPaint(
          painter: _LinePainter(
            labels: labels,
            values: values,
            threshold: threshold,
            scaler: scaler,
            valueStyle: textTheme.titleMedium!.copyWith(fontWeight: FontWeight.w800, fontSize: 14, color: AppTheme.inkBlack),
            axisStyle: textTheme.labelSmall!.copyWith(fontSize: 10, color: AppTheme.slateGray),
            line: AppTheme.swissBlue,
            grid: AppTheme.lineGray,
            mark: AppTheme.slateGray,
            surface: AppTheme.pureWhite,
          ),
        ),
      ),
    );
  }
}

class _LinePainter extends CustomPainter {
  const _LinePainter({
    required this.labels,
    required this.values,
    required this.threshold,
    required this.scaler,
    required this.valueStyle,
    required this.axisStyle,
    required this.line,
    required this.grid,
    required this.mark,
    required this.surface,
  });

  final List<String> labels;
  final List<double?> values;
  final int threshold;
  final TextScaler scaler;
  final TextStyle valueStyle;
  final TextStyle axisStyle;
  final Color line;
  final Color grid;
  final Color mark;
  final Color surface;

  TextPainter _text(String text, TextStyle style) =>
      TextPainter(text: TextSpan(text: text, style: style), textDirection: TextDirection.ltr, textScaler: scaler)..layout();

  @override
  void paint(Canvas canvas, Size size) {
    if (labels.isEmpty) return;
    final axis = [for (final l in labels) _text(l, axisStyle)];
    final top = _text('100', valueStyle).height + 12;
    final bottom = size.height - axis.first.height - 8;
    double y(num v) => bottom - (bottom - top) * v.clamp(0, 100) / 100;
    final step = size.width / labels.length;
    double x(int i) => step * (i + 0.5);

    canvas.drawLine(Offset(0, bottom), Offset(size.width, bottom), Paint()..color = grid);

    // Mínimo para aprobar, punteado y rotulado.
    final passY = y(threshold);
    final dash = Paint()
      ..color = mark
      ..strokeWidth = 1;
    for (var dx = 0.0; dx < size.width; dx += 8) {
      canvas.drawLine(Offset(dx, passY), Offset(dx + 4, passY), dash);
    }
    final note = _text('$threshold', axisStyle);
    note.paint(canvas, Offset(size.width - note.width, passY + 3));

    final stroke = Paint()
      ..color = line
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round;
    for (var i = 1; i < values.length; i++) {
      final a = values[i - 1];
      final b = values[i];
      if (a != null && b != null) canvas.drawLine(Offset(x(i - 1), y(a)), Offset(x(i), y(b)), stroke);
    }

    for (var i = 0; i < labels.length; i++) {
      axis[i].paint(canvas, Offset(x(i) - axis[i].width / 2, bottom + 8));
      final v = values[i];
      final text = _text(v?.toStringAsFixed(1) ?? '—', v == null ? axisStyle : valueStyle);
      final point = Offset(x(i), y(v ?? 0));
      if (v != null) {
        canvas.drawCircle(point, 7, Paint()..color = surface);
        canvas.drawCircle(point, 5, Paint()..color = line);
      }
      // Fondo propio: la línea o la marca no cruzan el número.
      final at = Offset(point.dx - text.width / 2, point.dy - text.height - 9);
      canvas.drawRect((at & text.size).inflate(1), Paint()..color = surface);
      text.paint(canvas, at);
    }
  }

  @override
  bool shouldRepaint(_LinePainter old) =>
      old.values != values || old.labels != labels || old.scaler != scaler || old.line != line || old.surface != surface;
}
