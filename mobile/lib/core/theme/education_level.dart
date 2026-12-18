import 'package:flutter/material.dart';

import 'app_theme.dart';

/// Color por nivel educativo (IDEAS_FUTURAS §11). Mismos valores que los tokens
/// `--uecg-level-*` de la web. Reservados: no se usan para estados ni para la marca.
/// Regla: el color nunca va solo, siempre con el nombre del nivel o el curso.
enum EducationLevel {
  inicial(
    'Inicial',
    strongLight: Color(0xFFDB2777),
    softLight: Color(0xFFFDF2F8),
    inkLight: Color(0xFF9D174D),
    strongDark: Color(0xFFEC4899),
    inkDark: Color(0xFFF9A8D4),
  ),
  primaria(
    'Primaria',
    strongLight: Color(0xFF0284C7),
    softLight: Color(0xFFF0F9FF),
    inkLight: Color(0xFF075985),
    strongDark: Color(0xFF0EA5E9),
    inkDark: Color(0xFF7DD3FC),
  ),
  secundaria(
    'Secundaria',
    strongLight: Color(0xFF7C3AED),
    softLight: Color(0xFFF5F3FF),
    inkLight: Color(0xFF5B21B6),
    strongDark: Color(0xFF8B5CF6),
    inkDark: Color(0xFFC4B5FD),
  );

  const EducationLevel(
    this.label, {
    required this.strongLight,
    required this.softLight,
    required this.inkLight,
    required this.strongDark,
    required this.inkDark,
  });

  final String label;
  final Color strongLight;
  final Color softLight;
  final Color inkLight;
  final Color strongDark;
  final Color inkDark;

  /// Color fuerte (avatar, punto, chip relleno).
  Color get strong => AppTheme.isDark ? strongDark : strongLight;

  /// Fondo del chip.
  Color get soft => AppTheme.isDark ? strongDark.withValues(alpha: 0.16) : softLight;

  /// Texto del chip (contraste AA sobre [soft]).
  Color get ink => AppTheme.isDark ? inkDark : inkLight;

  /// Reconoce el nivel en «PRIMARIA», «Primaria» o un curso que lo mencione
  /// («Quinto "A" Primaria», «SECUNDARIA - SEGUNDO "A"»). Null si no lo encuentra.
  static EducationLevel? tryParse(String? value) {
    final v = (value ?? '').toUpperCase();
    if (v.contains('INICIAL')) return inicial;
    if (v.contains('PRIMARIA') || RegExp(r'\bPRIM\b').hasMatch(v)) return primaria;
    if (v.contains('SECUNDARIA') || RegExp(r'\bSEC\b').hasMatch(v)) return secundaria;
    return null;
  }
}
