import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

/// Colores de un tema. Mismos valores que los tokens de la web
/// (`web-admin/src/index.css`): claro y «Índigo nocturno».
@immutable
class AppPalette {
  const AppPalette({
    required this.brightness,
    required this.blue,
    required this.deepNight,
    required this.background,
    required this.surface,
    required this.text,
    required this.gray,
    required this.line,
    required this.surfaceTint,
    required this.success,
    required this.successSoft,
    required this.warning,
    required this.warningSoft,
    required this.danger,
    required this.dangerSoft,
    required this.info,
    required this.infoSoft,
  });

  final Brightness brightness;
  final Color blue;
  final Color deepNight;
  final Color background;
  final Color surface;
  final Color text;
  final Color gray;
  final Color line;
  final Color surfaceTint;
  final Color success;
  final Color successSoft;
  final Color warning;
  final Color warningSoft;
  final Color danger;
  final Color dangerSoft;
  final Color info;
  final Color infoSoft;

  static const light = AppPalette(
    brightness: Brightness.light,
    blue: Color(0xFF000089),
    deepNight: Color(0xFF000060),
    background: Color(0xFFFFFFFF),
    surface: Color(0xFFFFFFFF),
    text: Color(0xFF111827),
    gray: Color(0xFF6B7280),
    line: Color(0xFFE5E7EB),
    surfaceTint: Color(0xFFF4F5FB),
    success: Color(0xFF15803D),
    successSoft: Color(0xFFE8F5EC),
    warning: Color(0xFFB45309),
    warningSoft: Color(0xFFFEF3E2),
    danger: Color(0xFFB91C1C),
    dangerSoft: Color(0xFFFDECEC),
    info: Color(0xFF1D4ED8),
    infoSoft: Color(0xFFEEF2FF),
  );

  /// Capas con profundidad en lugar de negro puro y azul de marca aclarado
  /// para contraste AA (igual que el modo oscuro de la web).
  static const dark = AppPalette(
    brightness: Brightness.dark,
    blue: Color(0xFF6170F5),
    deepNight: Color(0xFF0D1020),
    background: Color(0xFF0B0D12),
    surface: Color(0xFF11141B),
    text: Color(0xFFE8EAF0),
    gray: Color(0xFF9AA1B2),
    line: Color(0xFF262B38),
    surfaceTint: Color(0xFF1A1E33),
    success: Color(0xFF4ADE80),
    successSoft: Color(0xFF15281D),
    warning: Color(0xFFFBBF24),
    warningSoft: Color(0xFF2B2415),
    danger: Color(0xFFF87171),
    dangerSoft: Color(0xFF2E181B),
    info: Color(0xFF93C5FD),
    infoSoft: Color(0xFF16213A),
  );
}

/// Colores vivos para iconos, avatares y secciones. Cada uno tiene su
/// versión suave (fondo) en claro y en oscuro.
enum AppAccent {
  indigo(Color(0xFF4F46E5), Color(0xFF8B93FF)),
  sky(Color(0xFF0284C7), Color(0xFF5CC8FA)),
  teal(Color(0xFF0F766E), Color(0xFF2DD4BF)),
  emerald(Color(0xFF15803D), Color(0xFF4ADE80)),
  amber(Color(0xFFB45309), Color(0xFFFBBF24)),
  orange(Color(0xFFC2410C), Color(0xFFFB923C)),
  rose(Color(0xFFBE123C), Color(0xFFFB7185)),
  fuchsia(Color(0xFFA21CAF), Color(0xFFE879F9)),
  violet(Color(0xFF6D28D9), Color(0xFFA78BFA));

  const AppAccent(this._light, this._dark);
  final Color _light;
  final Color _dark;

  /// Color del icono o texto.
  Color get color => AppTheme.isDark ? _dark : _light;

  /// Fondo suave detrás del icono.
  Color get soft => AppTheme.isDark ? _dark.withValues(alpha: 0.16) : _light.withValues(alpha: 0.10);
}

class AppTheme {
  AppTheme._();

  static AppPalette _palette = AppPalette.light;

  /// Paleta en uso. La fija [AppThemeScope] según el tema efectivo.
  static AppPalette get palette => _palette;
  static bool get isDark => _palette.brightness == Brightness.dark;
  static void usePalette(AppPalette p) => _palette = p;

  // 1. Colores (cambian con el tema)
  static Color get swissBlue => _palette.blue;
  static Color get deepNight => _palette.deepNight;

  /// Superficie de tarjetas y pantallas (blanco en claro).
  static Color get pureWhite => _palette.surface;
  static Color get background => _palette.background;
  static Color get inkBlack => _palette.text;
  static Color get slateGray => _palette.gray;
  static Color get lineGray => _palette.line;
  static Color get surfaceTint => _palette.surfaceTint;
  static Color get success => _palette.success;
  static Color get successSoft => _palette.successSoft;
  static Color get warning => _palette.warning;
  static Color get warningSoft => _palette.warningSoft;
  static Color get danger => _palette.danger;
  static Color get dangerSoft => _palette.dangerSoft;
  static Color get info => _palette.info;
  static Color get infoSoft => _palette.infoSoft;

  /// Texto e iconos sobre el azul de marca o sobre fondos de color (siempre blanco).
  static const Color onBlue = Color(0xFFFFFFFF);

  /// Fondo siempre oscuro (cámara, avisos flotantes).
  static const Color night = Color(0xFF111827);

  /// Azul institucional fijo (no cambia con el tema): el del icono, el splash
  /// nativo y las pantallas de bienvenida, onboarding y acceso.
  static const Color brandBlue = Color(0xFF000089);

  /// Azul eléctrico para el brillo de las pantallas de marca.
  static const Color brandElectric = Color(0xFF2A35E8);

  /// Azul casi negro para la base del degradado de marca.
  static const Color brandInk = Color(0xFF000052);

  // Radios: suaves, sin perder la geometría de la línea suiza
  static const double radiusSm = 10;
  static const double radiusMd = 16;
  static const double radiusLg = 24;

  /// Compatibilidad: tema claro.
  static ThemeData get swissTheme => themeFor(AppPalette.light);

  // 2. Definición del Tema Global
  static ThemeData themeFor(AppPalette p) {
    final isDark = p.brightness == Brightness.dark;
    final baseTextTheme = GoogleFonts.jostTextTheme(
      isDark ? ThemeData(brightness: Brightness.dark).textTheme : null,
    ).apply(bodyColor: p.text, displayColor: p.text);

    final scheme = ColorScheme.fromSeed(
      seedColor: p.blue,
      brightness: p.brightness,
    ).copyWith(
      primary: p.blue,
      onPrimary: onBlue,
      secondary: p.deepNight,
      surface: p.surface,
      onSurface: p.text,
      onSurfaceVariant: p.gray,
      outline: p.line,
      outlineVariant: p.line,
      error: p.danger,
      surfaceContainerHighest: p.surfaceTint,
    );

    final overlay = (isDark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark).copyWith(
      statusBarColor: Colors.transparent,
      systemNavigationBarColor: p.surface,
      systemNavigationBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
    );

    return ThemeData(
      brightness: p.brightness,
      scaffoldBackgroundColor: p.background,
      primaryColor: p.blue,
      colorScheme: scheme,
      canvasColor: p.surface,
      cardColor: p.surface,
      dialogTheme: DialogThemeData(backgroundColor: p.surface, surfaceTintColor: Colors.transparent),
      bottomSheetTheme: BottomSheetThemeData(backgroundColor: p.surface, surfaceTintColor: Colors.transparent),
      appBarTheme: AppBarTheme(
        backgroundColor: p.surface,
        foregroundColor: p.text,
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: p.text),
        systemOverlayStyle: overlay,
      ),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
      inputDecorationTheme: InputDecorationTheme(
        labelStyle: TextStyle(color: p.gray),
        hintStyle: TextStyle(color: p.gray.withValues(alpha: 0.8)),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: p.surfaceTint,
        side: BorderSide.none,
        labelStyle: TextStyle(color: p.text),
      ),

      // 3. Tipografía
      textTheme: baseTextTheme.copyWith(
        // Títulos (Display)
        displayLarge: GoogleFonts.jost(
          fontSize: 32,
          fontWeight: FontWeight.w900,
          color: p.text,
          letterSpacing: -1.5,
          height: 1.0,
        ),
        // Micro-Etiquetas (Labels)
        labelSmall: GoogleFonts.jost(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: p.blue,
          letterSpacing: 2.0, // Equivalente a 0.2em
        ),
        // Titulares de sección (rediseño)
        headlineMedium: GoogleFonts.jost(
          fontSize: 26,
          fontWeight: FontWeight.w800,
          color: p.text,
          letterSpacing: -0.8,
          height: 1.05,
        ),
        titleMedium: GoogleFonts.jost(
          fontSize: 16,
          fontWeight: FontWeight.w700,
          color: p.text,
        ),
        // Cuerpo (Body)
        bodyLarge: GoogleFonts.jost(
          fontSize: 16,
          fontWeight: FontWeight.w400,
          color: p.gray,
        ),
      ),

      // 4. UI Kit & Componentes
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: p.surface,
          foregroundColor: p.blue,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.zero,
            side: BorderSide(color: p.blue, width: 1),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
          textStyle: GoogleFonts.jost(
            fontWeight: FontWeight.w700,
            letterSpacing: 1.5,
          ),
        ).copyWith(
          // Inversión total al presionar
          backgroundColor: WidgetStateProperty.resolveWith<Color>((states) {
            if (states.contains(WidgetState.pressed) || states.contains(WidgetState.hovered)) return p.blue;
            return p.surface;
          }),
          foregroundColor: WidgetStateProperty.resolveWith<Color>((states) {
            if (states.contains(WidgetState.pressed) || states.contains(WidgetState.hovered)) return onBlue;
            return p.blue;
          }),
        ),
      ),

      // Estilo de líneas de división (Grid)
      dividerTheme: DividerThemeData(
        color: p.line,
        thickness: 1,
        space: 1,
      ),
    );
  }
}
