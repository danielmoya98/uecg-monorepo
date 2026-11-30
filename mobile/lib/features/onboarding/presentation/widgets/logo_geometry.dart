import 'dart:typed_data';
import 'dart:ui';

/// Geometría del logo institucional leída del SVG (`assets/lg.svg`) para poder
/// animarla trazo a trazo en el splash.
///
/// El SVG es un vectorizado (potrace): un `<g>` con `translate/scale` y paths
/// rellenos con comandos M/m, L/l, H/h, V/v, C/c y Z/z (con repeticiones
/// implícitas de parámetros). No se agrega un paquete solo para esto.
class LogoGeometry {
  LogoGeometry._(this.path, this.contours, this.totalLength)
      : bounds = path.getBounds(),
        // Contornos completos precalculados: un trazo ya terminado se pinta
        // sin volver a extraerlo en cada frame.
        fullContours = [for (final c in contours) c.extractPath(0, c.length)];

  /// Silueta completa (relleno nonzero, como en el SVG).
  final Path path;

  /// Contornos para el efecto de trazo, del más largo al más corto.
  final List<PathMetric> contours;
  final double totalLength;
  final List<Path> fullContours;
  final Rect bounds;

  factory LogoGeometry.fromSvg(String svg) {
    final group = RegExp(r'<g[^>]*transform="([^"]*)"').firstMatch(svg);
    final transform = _parseTransform(group?.group(1) ?? '');

    final path = Path()..fillType = PathFillType.nonZero;
    for (final m in RegExp(r'\sd="([^"]*)"').allMatches(svg)) {
      path.addPath(_parsePathData(m.group(1)!), Offset.zero);
    }
    final placed = path.transform(transform);
    if (placed.getBounds().isEmpty) {
      throw const FormatException('El SVG del logo no tiene trazos.');
    }

    final contours = placed.computeMetrics().where((c) => c.length > 1).toList()
      ..sort((a, b) => b.length.compareTo(a.length));
    final total = contours.fold<double>(0, (sum, c) => sum + c.length);
    return LogoGeometry._(placed, contours, total);
  }
}

/// Solo `translate(...)` y `scale(...)`, que es lo que exporta potrace.
Float64List _parseTransform(String raw) {
  var tx = 0.0, ty = 0.0, sx = 1.0, sy = 1.0;
  for (final m in RegExp(r'(translate|scale)\(([^)]*)\)').allMatches(raw)) {
    final n = _numbers(m.group(2)!);
    if (n.isEmpty) continue;
    if (m.group(1) == 'translate') {
      tx = n[0];
      ty = n.length > 1 ? n[1] : 0;
    } else {
      sx = n[0];
      sy = n.length > 1 ? n[1] : n[0];
    }
  }
  // translate ∘ scale (orden SVG), en columna mayor para Path.transform.
  return Float64List.fromList([
    sx, 0, 0, 0, //
    0, sy, 0, 0, //
    0, 0, 1, 0, //
    tx, ty, 0, 1,
  ]);
}

final _number = RegExp(r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?');

List<double> _numbers(String s) => _number.allMatches(s).map((m) => double.parse(m.group(0)!)).toList();

Path _parsePathData(String d) {
  final path = Path();
  final tokens = RegExp(r'[MmLlHhVvCcZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?')
      .allMatches(d)
      .map((m) => m.group(0)!)
      .toList();

  var i = 0;
  var cmd = '';
  var x = 0.0, y = 0.0, startX = 0.0, startY = 0.0;
  bool isCommand(String t) => RegExp(r'^[A-Za-z]$').hasMatch(t);
  double next() => double.parse(tokens[i++]);

  while (i < tokens.length) {
    if (isCommand(tokens[i])) {
      cmd = tokens[i++];
    } else if (cmd.isEmpty) {
      throw FormatException('Path sin comando inicial: $d');
    }
    final rel = cmd == cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case 'M':
        x = rel ? x + next() : next();
        y = rel ? y + next() : next();
        path.moveTo(x, y);
        startX = x;
        startY = y;
        // Los pares siguientes a un M son líneas implícitas.
        cmd = rel ? 'l' : 'L';
      case 'L':
        x = rel ? x + next() : next();
        y = rel ? y + next() : next();
        path.lineTo(x, y);
      case 'H':
        x = rel ? x + next() : next();
        path.lineTo(x, y);
      case 'V':
        y = rel ? y + next() : next();
        path.lineTo(x, y);
      case 'C':
        final ox = rel ? x : 0.0, oy = rel ? y : 0.0;
        final x1 = ox + next(), y1 = oy + next();
        final x2 = ox + next(), y2 = oy + next();
        x = ox + next();
        y = oy + next();
        path.cubicTo(x1, y1, x2, y2, x, y);
      case 'Z':
        path.close();
        x = startX;
        y = startY;
        // Z no lleva parámetros: si siguen números sin comando, es un error.
        if (i < tokens.length && !isCommand(tokens[i])) {
          throw FormatException('Números después de Z: $d');
        }
    }
  }
  return path;
}
