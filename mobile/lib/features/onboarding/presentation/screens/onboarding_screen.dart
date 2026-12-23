import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/services/secure_storage_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/kuntur.dart';
import '../../../../core/widgets/person_avatar.dart';
import '../../../../core/widgets/poster.dart';

/// Una página del recorrido inicial: a quién le sirve la app y para qué.
class OnboardingPage {
  const OnboardingPage({required this.tag, required this.lines, required this.body, this.people = const []});

  final String tag;
  final List<String> lines;
  final String body;

  /// Figuras 3D de la página (la primera, la más grande). Sin ellas, saluda Kuntur.
  final List<PersonKind> people;
}

/// Textos del recorrido: lo que de verdad hace la app para cada rol.
@translatable
const onboardingPages = <OnboardingPage>[
  OnboardingPage(
    tag: 'App oficial · U.E. Colegio Che Guevara',
    lines: ['TODO EL', 'COLEGIO', 'EN TU', 'CELULAR.'],
    body: 'Familias, estudiantes, docentes y portería en una sola app. Cada uno entra con su cuenta y ve solo lo suyo.',
  ),
  OnboardingPage(
    tag: 'Para madres, padres y tutores',
    lines: ['SIGUE A', 'TUS', 'HIJOS.'],
    body:
        'Te avisamos si faltan o llegan tarde. Revisa sus notas y su horario, pide licencias y confirma citaciones sin ir al colegio.',
    people: [PersonKind.woman, PersonKind.girl],
  ),
  OnboardingPage(
    tag: 'Para docentes',
    lines: ['TU CLASE', 'SIN', 'PAPEL.'],
    body:
        'Pasa lista escaneando el carnet QR o a mano, registra la evaluación continua y mira tus cursos y tu horario del día.',
    people: [PersonKind.teacher, PersonKind.student],
  ),
  OnboardingPage(
    tag: 'Estudiantes y portería',
    lines: ['SALIDAS', 'SEGURAS.'],
    body:
        'Cada estudiante tiene su carnet con QR. En portería se verifica quién lo recoge, y si va otra persona, la autorizas con un pase desde la app.',
    people: [PersonKind.porter, PersonKind.girl],
  ),
];

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _finish() async {
    await SecureStorageService.setOnboardingSeen(true);
    if (mounted) context.go('/welcome');
  }

  @override
  Widget build(BuildContext context) {
    final last = _currentPage == onboardingPages.length - 1;
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
      backgroundColor: AppTheme.brandBlue,
      body: PosterBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 16, 24, 0),
                child: Row(
                  children: [
                    const Expanded(child: PosterTag('U.E.C.G.')),
                    PosterTag('0${_currentPage + 1} / 0${onboardingPages.length}'),
                  ],
                ),
              ),
              Expanded(
                child: PageView.builder(
                  controller: _pageController,
                  onPageChanged: (i) => setState(() => _currentPage = i),
                  itemCount: onboardingPages.length,
                  itemBuilder: (context, i) => _PosterPage(page: onboardingPages[i], index: i),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 20),
                child: Column(
                  children: [
                    // Progreso: barras que se llenan.
                    Row(
                      children: [
                        for (var i = 0; i < onboardingPages.length; i++)
                          Expanded(
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 250),
                              height: 3,
                              margin: EdgeInsets.only(right: i < onboardingPages.length - 1 ? 6 : 0),
                              decoration: BoxDecoration(
                                color: AppTheme.onBlue.withValues(alpha: i <= _currentPage ? 1 : 0.25),
                                borderRadius: BorderRadius.circular(2),
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 120),
                          child: AnimatedOpacity(
                            opacity: last ? 0 : 1,
                            duration: const Duration(milliseconds: 200),
                            child: TextButton(
                              onPressed: last ? null : _finish,
                              style: TextButton.styleFrom(foregroundColor: AppTheme.onBlue),
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  tr('SALTAR'),
                                  style: textTheme.labelSmall?.copyWith(color: AppTheme.onBlue, letterSpacing: 2),
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Align(
                            alignment: Alignment.centerRight,
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 220),
                              child: PosterPill(
                                key: const Key('onboarding-next'),
                                label: last ? tr('Empezar') : tr('Siguiente'),
                                icon: last ? Icons.school_rounded : Icons.east_rounded,
                                onPressed: last
                                    ? _finish
                                    : () => _pageController.nextPage(
                                          duration: const Duration(milliseconds: 450),
                                          curve: Curves.easeOutCubic,
                                        ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Página de afiche: titular enorme, figuras 3D cruzando el texto y la bajada.
class _PosterPage extends StatelessWidget {
  const _PosterPage({required this.page, required this.index});

  final OnboardingPage page;
  final int index;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 20),
          PosterTag(tr(page.tag)).animate(key: ValueKey('tag$index')).fade(duration: 300.ms),
          const SizedBox(height: 10),
          Expanded(
            child: LayoutBuilder(
              builder: (context, c) {
                // El titular se mide con el alto que queda: en celulares bajos
                // se achica en vez de empujar la bajada fuera de la pantalla.
                final headline = trLines(page.lines);
                final lines = headline.length;
                final head = math.min(c.maxWidth * 0.24, c.maxHeight * 0.55 / (lines * 0.92));
                // Las figuras ocupan el espacio que deja el titular, sin taparlo
                // (solo se cruzan con él en pantallas muy bajas).
                final free = c.maxHeight - lines * head * 0.92 - 12;
                final figure = math.max(64.0, math.min(c.maxWidth * 0.6, free / 1.22));
                return Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Align(
                      alignment: Alignment.topLeft,
                      child: PosterHeadline(headline, size: head)
                          .animate(key: ValueKey('head$index'))
                          .fade(duration: 350.ms)
                          .slideY(begin: 0.08, curve: Curves.easeOutCubic),
                    ),
                    Align(
                      alignment: Alignment.bottomRight,
                      child: (page.people.isEmpty
                              ? KunturFigure(pose: KunturPose.greet, size: figure * 1.15)
                              : PeopleCluster(people: page.people, size: figure))
                          .animate(key: ValueKey('fig$index'))
                          .fade(delay: 120.ms, duration: 350.ms)
                          .scaleXY(begin: 0.85, curve: Curves.easeOutBack),
                    ),
                  ],
                );
              },
            ),
          ),
          const SizedBox(height: 16),
          // La bajada usa lo que necesita (hasta un tercio de la página); con
          // letra ampliada o pantalla baja se desplaza en su lugar.
          ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.28),
            child: SingleChildScrollView(
              child: Text(
                tr(page.body),
                style: textTheme.bodyLarge?.copyWith(color: AppTheme.onBlue.withValues(alpha: 0.9), height: 1.45),
              ).animate(key: ValueKey('body$index')).fade(delay: 150.ms, duration: 350.ms),
            ),
          ),
        ],
      ),
    );
  }
}
