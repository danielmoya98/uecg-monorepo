import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  // 1. Paleta de Colores
  static const Color swissBlue = Color(0xFF000089);
  static const Color deepNight = Color(0xFF000060);
  static const Color pureWhite = Color(0xFFFFFFFF);
  static const Color inkBlack = Color(0xFF111827);
  static const Color slateGray = Color(0xFF6B7280);
  static const Color lineGray = Color(0xFFE5E7EB);

  // Superficies y estados semánticos (rediseño)
  static const Color surfaceTint = Color(0xFFF4F5FB);
  static const Color success = Color(0xFF15803D);
  static const Color successSoft = Color(0xFFE8F5EC);
  static const Color warning = Color(0xFFB45309);
  static const Color warningSoft = Color(0xFFFEF3E2);
  static const Color danger = Color(0xFFB91C1C);
  static const Color dangerSoft = Color(0xFFFDECEC);

  // Radios: suaves, sin perder la geometría de la línea suiza
  static const double radiusSm = 10;
  static const double radiusMd = 16;
  static const double radiusLg = 24;

  // 2. Definición del Tema Global
  static ThemeData get swissTheme {
    final baseTextTheme = GoogleFonts.jostTextTheme();

    return ThemeData(
      scaffoldBackgroundColor: pureWhite,
      primaryColor: swissBlue,
      colorScheme: const ColorScheme.light(
        primary: swissBlue,
        secondary: deepNight,
        surface: pureWhite,
      ),

      // 3. Tipografía
      textTheme: baseTextTheme.copyWith(
        // Títulos (Display)
        displayLarge: GoogleFonts.jost(
          fontSize: 32,
          fontWeight: FontWeight.w900,
          color: inkBlack,
          letterSpacing: -1.5,
          height: 1.0,
        ),
        // Micro-Etiquetas (Labels)
        labelSmall: GoogleFonts.jost(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: swissBlue,
          letterSpacing: 2.0, // Equivalente a 0.2em
        ),
        // Titulares de sección (rediseño)
        headlineMedium: GoogleFonts.jost(
          fontSize: 26,
          fontWeight: FontWeight.w800,
          color: inkBlack,
          letterSpacing: -0.8,
          height: 1.05,
        ),
        titleMedium: GoogleFonts.jost(
          fontSize: 16,
          fontWeight: FontWeight.w700,
          color: inkBlack,
        ),
        // Cuerpo (Body)
        bodyLarge: GoogleFonts.jost(
          fontSize: 16,
          fontWeight: FontWeight.w400,
          color: slateGray,
        ),
      ),

      // 4. UI Kit & Componentes (Botones rectangulares sin bordes redondeados)
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: pureWhite,
          foregroundColor: swissBlue,
          elevation: 0,
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.zero, // Radio 0px estricto
            side: BorderSide(color: swissBlue, width: 1), // Borde fino
          ),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
          textStyle: GoogleFonts.jost(
            fontWeight: FontWeight.w700,
            letterSpacing: 1.5,
          ),
        ).copyWith(
          // Lógica para el Hover/Pressed (Inversión total)
          backgroundColor: WidgetStateProperty.resolveWith<Color>(
                (Set<WidgetState> states) {
              if (states.contains(WidgetState.pressed) || states.contains(WidgetState.hovered)) {
                return swissBlue;
              }
              return pureWhite;
            },
          ),
          foregroundColor: WidgetStateProperty.resolveWith<Color>(
                (Set<WidgetState> states) {
              if (states.contains(WidgetState.pressed) || states.contains(WidgetState.hovered)) {
                return pureWhite;
              }
              return swissBlue;
            },
          ),
        ),
      ),

      // Estilo de líneas de división (Grid)
      dividerTheme: const DividerThemeData(
        color: lineGray,
        thickness: 1,
        space: 1,
      ),
    );
  }
}