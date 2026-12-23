import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/person_avatar.dart';
import '../../../../core/widgets/poster.dart';

/// Portada de la app (sin sesión): afiche institucional con las dos entradas,
/// iniciar sesión o crear la cuenta.
class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: AppTheme.brandBlue,
      body: PosterBackground(
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, viewport) {
              // El afiche toma el alto que dejan la bajada y los botones; si la
              // pantalla es baja (o el texto está ampliado) la página se desplaza.
              final posterHeight = math.max(200.0, viewport.maxHeight - 410);
              final head = math.min(viewport.maxWidth * 0.21, posterHeight * 0.6 / (3 * 0.92));
              final figure = math.min(viewport.maxWidth * 0.44, posterHeight * 0.5);
              return SingleChildScrollView(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(24, 16, 24, 20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          SvgPicture.asset(
                            'assets/lg.svg',
                            height: 28,
                            colorFilter: const ColorFilter.mode(AppTheme.onBlue, BlendMode.srcIn),
                          ),
                          const SizedBox(width: 10),
                          Expanded(child: PosterTag(tr('U.E. Colegio\nChe Guevara'))),
                        ],
                      ),
                      SizedBox(height: viewport.maxHeight > 700 ? 36 : 20),
                      SizedBox(
                        height: posterHeight,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            PosterHeadline(trLines(['APRENDER', 'ES MEJOR', 'JUNTOS.']), size: head)
                                .animate()
                                .fade(duration: 400.ms)
                                .slideY(begin: 0.08, curve: Curves.easeOutCubic),
                            Align(
                              alignment: Alignment.bottomRight,
                              child: PeopleCluster(people: const [PersonKind.girl, PersonKind.man], size: figure)
                                  .animate()
                                  .fade(delay: 150.ms, duration: 400.ms)
                                  .scaleXY(begin: 0.85, curve: Curves.easeOutBack),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 20),
                      Text(
                        tr('Notas, asistencia, salidas y avisos del colegio. Entra con tu cuenta; si eres estudiante o '
                            'padre de familia y aún no la tienes, créala con tu C.I.'),
                        style:
                            textTheme.bodyLarge?.copyWith(color: AppTheme.onBlue.withValues(alpha: 0.9), height: 1.45),
                      ).animate().fade(delay: 200.ms, duration: 400.ms),
                      const SizedBox(height: 24),
                      const LanguageSelector(padding: EdgeInsets.only(bottom: 16)),
                      PosterPill(
                        key: const Key('welcome-login'),
                        label: tr('Iniciar sesión'),
                        icon: Icons.login_rounded,
                        onPressed: () => context.push('/login'),
                      ).animate().fade(delay: 250.ms).slideY(begin: 0.3, curve: Curves.easeOutCubic),
                      const SizedBox(height: 12),
                      PosterPill(
                        key: const Key('welcome-register'),
                        label: tr('Crear mi cuenta'),
                        icon: Icons.person_add_alt_1_rounded,
                        style: PosterPillStyle.outline,
                        onPressed: () => context.push('/register'),
                      ).animate().fade(delay: 320.ms).slideY(begin: 0.3, curve: Curves.easeOutCubic),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
