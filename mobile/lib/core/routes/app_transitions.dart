import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../motion/app_motion.dart';

/// Transición de ruta compartida: fundido con un leve desplazamiento
/// horizontal. Mantiene el lenguaje `fade + slide` del splash y onboarding.
/// Con "reducir animaciones" activo, la pantalla cambia sin movimiento.
CustomTransitionPage<void> appPage(GoRouterState state, Widget child) {
  return CustomTransitionPage<void>(
    key: state.pageKey,
    child: child,
    transitionDuration: AppMotion.base,
    reverseTransitionDuration: AppMotion.fast,
    transitionsBuilder: (context, animation, secondaryAnimation, page) {
      if (AppMotion.reduced(context)) return page;
      final curved = CurvedAnimation(parent: animation, curve: AppMotion.enter);
      return FadeTransition(
        opacity: curved,
        child: SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0.04, 0),
            end: Offset.zero,
          ).animate(curved),
          child: page,
        ),
      );
    },
  );
}
