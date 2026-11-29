import 'package:flutter/material.dart';

/// Sistema de movimiento de la app UECG.
///
/// Una sola familia de duraciones y curvas, heredada del lenguaje del splash y
/// del onboarding (entradas con `fade + slide` y curvas `easeOutQuart`), para
/// que toda la app se sienta coherente. Respeta el ajuste de accesibilidad
/// "reducir animaciones" del sistema operativo.
class AppMotion {
  AppMotion._();

  static const Duration fast = Duration(milliseconds: 180);
  static const Duration base = Duration(milliseconds: 320);
  static const Duration slow = Duration(milliseconds: 560);
  static const Duration stagger = Duration(milliseconds: 60);

  /// Entrada de elementos (la misma curva del onboarding).
  static const Curve enter = Curves.easeOutQuart;

  /// Cambios de estado (selección, indicadores).
  static const Curve emphasized = Cubic(0.2, 0.0, 0.0, 1.0);

  /// Rebote suave para confirmaciones (iconos, badges).
  static const Curve spring = Curves.easeOutBack;

  static bool reduced(BuildContext context) =>
      MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  /// Devuelve [Duration.zero] si el usuario pidió reducir animaciones.
  static Duration scaled(BuildContext context, Duration duration) =>
      reduced(context) ? Duration.zero : duration;
}
