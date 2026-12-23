import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

import '../theme/app_theme.dart';
import 'kuntur.dart';
import 'person_avatar.dart';

/// Piezas del estilo "afiche" de las pantallas de marca (onboarding, bienvenida,
/// acceso y registro): fondo azul institucional, titulares blancos enormes,
/// botones píldora y avatares 3D como figuras que se cruzan con el texto.

/// Fondo azul de marca con un brillo eléctrico y el escudo como marca de agua.
/// Todo estático (sin desenfoques): barato de pintar en cualquier celular.
class PosterBackground extends StatelessWidget {
  const PosterBackground({super.key, required this.child, this.watermark = true});

  final Widget child;
  final bool watermark;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppTheme.brandElectric, AppTheme.brandBlue, AppTheme.brandInk],
          stops: [0, 0.5, 1],
        ),
      ),
      child: Stack(
        children: [
          if (watermark)
            Positioned(
              right: -width * 0.35,
              bottom: -width * 0.1,
              child: SvgPicture.asset(
                'assets/lg.svg',
                width: width * 1.1,
                colorFilter: ColorFilter.mode(AppTheme.onBlue.withValues(alpha: 0.05), BlendMode.srcIn),
              ),
            ),
          Positioned.fill(child: child),
        ],
      ),
    );
  }
}

/// Titular de afiche: cada línea ocupa todo el ancho disponible (se achica en
/// celulares chicos en vez de cortarse).
class PosterHeadline extends StatelessWidget {
  const PosterHeadline(this.lines, {super.key, this.size = 76, this.color = AppTheme.onBlue});

  final List<String> lines;

  /// Tamaño máximo; cada línea se reduce si no entra.
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final base = Theme.of(context).textTheme.displayLarge;
    return Semantics(
      header: true,
      label: lines.join(' '),
      child: ExcludeSemantics(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final line in lines)
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(
                  line,
                  maxLines: 1,
                  textScaler: TextScaler.noScaling,
                  style: base?.copyWith(
                    fontSize: size,
                    height: 0.92,
                    letterSpacing: -size * 0.04,
                    fontWeight: FontWeight.w900,
                    color: color,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Texto chico en mayúsculas de las esquinas del afiche.
class PosterTag extends StatelessWidget {
  const PosterTag(this.text, {super.key, this.color = AppTheme.onBlue});

  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Text(
        text.toUpperCase(),
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
              color: color.withValues(alpha: 0.85),
              fontSize: 10,
              letterSpacing: 2.2,
              fontWeight: FontWeight.w800,
            ),
      );
}

enum PosterPillStyle {
  /// Blanco sobre azul (acción principal en el afiche).
  light,

  /// Azul sobre blanco (acción principal en formularios).
  dark,

  /// Solo borde blanco (acción secundaria en el afiche).
  outline,
}

/// Botón píldora con un círculo a la izquierda y una flecha a la derecha.
class PosterPill extends StatelessWidget {
  const PosterPill({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon = Icons.school_rounded,
    this.style = PosterPillStyle.light,
    this.loading = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData icon;
  final PosterPillStyle style;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, dotBg, dotFg, border) = switch (style) {
      PosterPillStyle.light => (AppTheme.onBlue, AppTheme.brandBlue, AppTheme.brandBlue, AppTheme.onBlue, null),
      PosterPillStyle.dark => (AppTheme.brandBlue, AppTheme.onBlue, AppTheme.onBlue, AppTheme.brandBlue, null),
      PosterPillStyle.outline => (
          Colors.transparent,
          AppTheme.onBlue,
          AppTheme.onBlue.withValues(alpha: 0.16),
          AppTheme.onBlue,
          BorderSide(color: AppTheme.onBlue.withValues(alpha: 0.7), width: 1.5)
        ),
    };
    final enabled = onPressed != null && !loading;

    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      child: Material(
        color: bg,
        shape: StadiumBorder(side: border ?? BorderSide.none),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: enabled ? onPressed : null,
          child: Opacity(
            opacity: onPressed == null ? 0.5 : 1,
            child: Padding(
              padding: const EdgeInsets.all(6),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(color: dotBg, shape: BoxShape.circle),
                    alignment: Alignment.center,
                    child: loading
                        ? SizedBox(
                            width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: dotFg))
                        : Icon(icon, size: 22, color: dotFg),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: ExcludeSemantics(
                      // Un texto largo se achica en vez de cortarse: es la acción de la pantalla.
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          label.toUpperCase(),
                          maxLines: 1,
                          style: TextStyle(
                            color: fg,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 1.4,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(right: 12, left: 8),
                    child: Icon(Icons.arrow_forward_rounded, color: fg, size: 22),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Avatar 3D como "figura" del afiche: con aro blanco, sombra y un giro leve.
class AvatarSticker extends StatelessWidget {
  const AvatarSticker({super.key, required this.kind, required this.size, this.turn = 0});

  final PersonKind kind;
  final double size;

  /// Giro en vueltas (0.02 ≈ 7°).
  final double turn;

  @override
  Widget build(BuildContext context) => RotationTransition(
        turns: AlwaysStoppedAnimation(turn),
        child: PersonAvatar.hero(kind: kind, size: size),
      );
}

/// Botón circular de volver, blanco translúcido sobre el afiche.
class PosterBackButton extends StatelessWidget {
  const PosterBackButton({super.key, required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: tr('Volver'),
        child: Material(
          color: AppTheme.onBlue.withValues(alpha: 0.14),
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onPressed,
            child: const SizedBox(
              width: 44,
              height: 44,
              child: Icon(Icons.arrow_back_rounded, color: AppTheme.onBlue, size: 22),
            ),
          ),
        ),
      );
}

/// Campo de formulario redondeado para las hojas blancas de acceso y registro.
class PosterField extends StatelessWidget {
  const PosterField({
    super.key,
    required this.label,
    required this.controller,
    this.hint,
    this.icon,
    this.obscure = false,
    this.keyboardType,
    this.textInputAction,
    this.onSubmitted,
    this.suffix,
    this.fieldKey,
    this.autofillHints,
    this.readOnly = false,
    this.autofocus = false,
    this.onTap,
  });

  final bool readOnly;
  final bool autofocus;
  final VoidCallback? onTap;
  final String label;
  final TextEditingController controller;
  final String? hint;
  final IconData? icon;
  final bool obscure;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final Widget? suffix;
  final Key? fieldKey;
  final Iterable<String>? autofillHints;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    OutlineInputBorder border(Color c, double w) => OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          borderSide: BorderSide(color: c, width: w),
        );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelSmall?.copyWith(color: AppTheme.slateGray, letterSpacing: 1.4)),
        const SizedBox(height: 8),
        TextField(
          key: fieldKey,
          controller: controller,
          obscureText: obscure,
          keyboardType: keyboardType,
          textInputAction: textInputAction,
          onSubmitted: onSubmitted,
          autofillHints: autofillHints,
          readOnly: readOnly,
          autofocus: autofocus,
          onTap: onTap,
          style: textTheme.bodyLarge?.copyWith(color: AppTheme.inkBlack),
          decoration: InputDecoration(
            hintText: hint,
            filled: true,
            fillColor: AppTheme.surfaceTint,
            prefixIcon: icon == null ? null : Icon(icon, color: AppTheme.slateGray, size: 20),
            suffixIcon: suffix,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            enabledBorder: border(AppTheme.lineGray, 1),
            focusedBorder: border(AppTheme.swissBlue, 2),
          ),
        ),
      ],
    );
  }
}

/// Dos figuras 3D superpuestas: la principal arriba a la derecha y la segunda,
/// más chica, adelante y a la izquierda.
class PeopleCluster extends StatelessWidget {
  const PeopleCluster({super.key, required this.people, required this.size});

  final List<PersonKind> people;
  final double size;

  @override
  Widget build(BuildContext context) {
    final small = size * 0.62;
    return SizedBox(
      width: size + small * 0.55,
      height: size + small * 0.35,
      child: Stack(
        children: [
          Positioned(right: 0, top: 0, child: AvatarSticker(kind: people.first, size: size, turn: 0.015)),
          if (people.length > 1)
            Positioned(left: 0, bottom: 0, child: AvatarSticker(kind: people[1], size: small, turn: -0.03)),
        ],
      ),
    );
  }
}

/// Pantalla de acceso/registro: afiche azul arriba (titular y figuras 3D) y
/// una hoja blanca redondeada con el formulario. Todo se desplaza junto cuando
/// aparece el teclado o la pantalla es baja.
class AuthPosterScaffold extends StatelessWidget {
  const AuthPosterScaffold({
    super.key,
    required this.tag,
    required this.lines,
    this.people = const [],
    required this.sheet,
    this.headSize = 72,
  });

  final String tag;
  final List<String> lines;
  /// Sin personas, saluda Kuntur.
  final List<PersonKind> people;
  final Widget sheet;
  final double headSize;

  @override
  Widget build(BuildContext context) {
    final screen = MediaQuery.sizeOf(context);
    // En pantallas bajas las figuras se achican para dejar sitio al formulario.
    final figure = (screen.height * 0.13).clamp(64.0, 120.0);

    return Scaffold(
      backgroundColor: AppTheme.brandBlue,
      body: PosterBackground(
        watermark: false,
        child: SafeArea(
          bottom: false,
          child: CustomScrollView(
            slivers: [
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          if (Navigator.of(context).canPop())
                            PosterBackButton(onPressed: () => Navigator.of(context).maybePop()),
                          const Spacer(),
                          PosterTag(tag),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: PosterHeadline(lines, size: headSize)
                                .animate()
                                .fade(duration: 350.ms)
                                .slideY(begin: 0.1, curve: Curves.easeOutCubic),
                          ),
                          const SizedBox(width: 8),
                          (people.isEmpty
                                  ? KunturFigure(pose: KunturPose.greet, size: figure * 1.25)
                                  : PeopleCluster(people: people, size: figure))
                              .animate()
                              .fade(delay: 120.ms, duration: 350.ms)
                              .scaleXY(begin: 0.85, curve: Curves.easeOutBack),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              SliverFillRemaining(
                hasScrollBody: false,
                child: Container(
                  decoration: BoxDecoration(
                    color: AppTheme.pureWhite,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(32)),
                  ),
                  padding: EdgeInsets.fromLTRB(24, 28, 24, 16 + MediaQuery.paddingOf(context).bottom),
                  child: sheet,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
