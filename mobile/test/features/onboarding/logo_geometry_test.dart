import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/onboarding/presentation/widgets/logo_geometry.dart';

void main() {
  test('el logo institucional se traza completo dentro del viewBox', () {
    final logo = LogoGeometry.fromSvg(File('assets/lg.svg').readAsStringSync());
    final b = logo.bounds;

    // viewBox 0 0 1200 864; el grupo invierte Y (scale 0.1,-0.1).
    expect(b.left, greaterThanOrEqualTo(0));
    expect(b.top, greaterThanOrEqualTo(0));
    expect(b.right, lessThanOrEqualTo(1200));
    expect(b.bottom, lessThanOrEqualTo(864));
    expect(b.width, greaterThan(300));

    // 34 paths con subtrazos (m relativos): hay más contornos que paths.
    expect(logo.contours.length, greaterThan(34));
    expect(logo.totalLength, greaterThan(0));
    // Ordenados del más largo al más corto (el contorno principal dibuja primero).
    expect(logo.contours.first.length, greaterThanOrEqualTo(logo.contours.last.length));
  });

  test('comandos absolutos, relativos, H/V y parámetros implícitos', () {
    const svg = '<svg><g transform="translate(10,20) scale(2,2)">'
        '<path d="M0 0 h10 v10 H0 z m20 0 l5 0 5 5 c1 1 2 2 3 3 1 1 2 2 3 3z"/></g></svg>';
    final logo = LogoGeometry.fromSvg(svg);
    expect(logo.contours, hasLength(2));
    expect(logo.bounds.left, 10);
    expect(logo.bounds.top, 20);
  });

  test('un SVG sin trazos es un error (el splash usa el logo relleno)', () {
    expect(() => LogoGeometry.fromSvg('<svg></svg>'), throwsFormatException);
  });
}
