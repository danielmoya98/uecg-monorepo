import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/motion/app_motion.dart';
import '../../../../core/routes/role_routes.dart';
import '../../../../core/services/secure_storage_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../auth/data/remembered_accounts.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../widgets/logo_geometry.dart';
import '../widgets/logo_stroke_painter.dart';

/// Splash institucional.
///
/// Secuencia (~2,9 s en total):
/// 1. El emblema se **dibuja trazo a trazo** (path drawing) con un punto de luz
///    en la punta de la pluma, mientras sube el pie institucional.
/// 2. El trazo se **rellena** y aparece un halo suave; las siglas se asientan
///    cerrando su espaciado.
/// 3. Breve pausa y **salida**: el emblema avanza hacia el usuario y se
///    disuelve mientras el azul se funde con el fondo de la siguiente pantalla.
///
/// La sesión se resuelve en paralelo; si tarda, el halo «respira» hasta que
/// responda (tope 4 s). Con «reducir animaciones» se muestra el logo fijo.
class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  static const logoAsset = 'assets/lg.svg';
  static const introDuration = Duration(milliseconds: 2200);
  static const hold = Duration(milliseconds: 250);
  static const exitDuration = Duration(milliseconds: 450);

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> with TickerProviderStateMixin {
  late final AnimationController _intro = AnimationController(vsync: this, duration: SplashScreen.introDuration);
  late final AnimationController _exit = AnimationController(vsync: this, duration: SplashScreen.exitDuration);
  late final AnimationController _breath =
      AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));

  LogoGeometry? _logo;
  bool _logoFailed = false;
  bool _started = false;

  // ── Línea de tiempo de la entrada (fracciones de introDuration) ──────────
  late final _draw = _interval(0.00, 0.64, Curves.easeInOutCubic);
  late final _fill = _interval(0.56, 0.80, Curves.easeOutCubic);
  late final _glow = _interval(0.60, 0.92, Curves.easeOut);
  late final _footer = _interval(0.18, 0.55, AppMotion.enter);
  late final _rule = _interval(0.32, 0.70, AppMotion.emphasized);
  late final _title = _interval(0.66, 1.00, AppMotion.enter);

  Animation<double> _interval(double begin, double end, Curve curve) =>
      CurvedAnimation(parent: _intro, curve: Interval(begin, end, curve: curve));

  @override
  void initState() {
    super.initState();
    _loadLogo();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    // Se espera al primer frame para conocer el ajuste de accesibilidad.
    WidgetsBinding.instance.addPostFrameCallback((_) => _run());
  }

  Future<void> _loadLogo() async {
    try {
      final svg = await rootBundle.loadString(SplashScreen.logoAsset);
      final logo = LogoGeometry.fromSvg(svg);
      if (mounted) setState(() => _logo = logo);
    } catch (_) {
      // Si el SVG no se puede trazar, se usa el logo relleno con un fundido.
      if (mounted) setState(() => _logoFailed = true);
    }
  }

  Future<void> _run() async {
    if (!mounted) return;
    final reduced = AppMotion.reduced(context);

    if (reduced) {
      _intro.value = 1;
      await Future.wait([
        Future<void>.delayed(const Duration(milliseconds: 700)),
        _waitForAuthResolution(),
      ]);
      if (mounted) _checkAuthAndNavigate();
      return;
    }

    // El trazo arranca cuando el logo está listo (normalmente < 1 frame). Con
    // tope: si el asset tarda, sigue con el logo relleno.
    // Tope por intentos (~600 ms), no por reloj de pared.
    for (var i = 0; i < 38 && mounted && _logo == null && !_logoFailed; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 16));
    }
    if (!mounted) return;
    if (_logo == null) setState(() => _logoFailed = true);

    final auth = _waitForAuthResolution();
    await _intro.forward();
    await Future<void>.delayed(SplashScreen.hold);
    if (!mounted) return;

    // Si la sesión aún no responde, el halo respira mientras tanto.
    if (_isChecking) unawaited(_breath.repeat(reverse: true));
    await auth;
    if (!mounted) return;
    _breath.stop();

    await _exit.forward();
    if (mounted) _checkAuthAndNavigate();
  }

  bool get _isChecking => ref.read(authProvider).status == AuthStatus.checking;

  /// Si hay token pero el perfil aún no responde, el estado sigue en `checking`.
  /// Se espera (con tope) para no mandar al usuario a /welcome por error.
  Future<void> _waitForAuthResolution() async {
    final deadline = DateTime.now().add(const Duration(seconds: 4));
    while (mounted && _isChecking && DateTime.now().isBefore(deadline)) {
      await Future<void>.delayed(const Duration(milliseconds: 100));
    }
  }

  Future<void> _checkAuthAndNavigate() async {
    final authState = ref.read(authProvider);

    if (authState.status == AuthStatus.authenticated && authState.user != null) {
      context.go(dashboardPathForRole(authState.user?['role']));
      return;
    }

    final hasSeenOnboarding = await SecureStorageService.hasSeenOnboarding();
    if (!mounted) return;
    // Con cuentas recordadas va directo a «Continuar como…».
    final known = RememberedAccounts.list().isNotEmpty;
    context.go(known ? '/login' : hasSeenOnboarding ? '/welcome' : '/onboarding');
  }

  @override
  void dispose() {
    _intro.dispose();
    _exit.dispose();
    _breath.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Mismo azul que el splash nativo (icono y pantalla de arranque).
    const blue = AppTheme.brandBlue;
    // Sin sesión sigue la bienvenida u onboarding, también azules: no hay
    // fundido. Con sesión, se funde con el fondo claro del panel.
    final next = ref.read(authProvider).status == AuthStatus.authenticated ? AppTheme.pureWhite : blue;

    // Escala respecto al teléfono de referencia (393 dp de ancho), con límites
    // para pantallas muy chicas y tablets; en pantallas bajas (horizontal) el
    // emblema se limita por la altura para que nada se desborde.
    final screen = MediaQuery.sizeOf(context);
    final unit = (screen.shortestSide / 393).clamp(0.8, 1.5);
    final logoWidth = math.min(196 * unit, screen.height * 0.26 / _Emblem.aspect);

    return AnimatedBuilder(
      animation: Listenable.merge([_intro, _exit, _breath]),
      builder: (context, _) {
        final exit = Curves.easeInCubic.transform(_exit.value);
        final fade = 1 - exit;
        // El azul se funde con el fondo de la pantalla siguiente.
        Color bg(Color c) => Color.lerp(c, next, exit)!;

        // La tipografía ya escala con la pantalla; el ajuste de texto del sistema
        // se acota para que el splash mantenga su composición.
        return MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.15,
          child: Scaffold(
            backgroundColor: bg(blue),
            // Ocupa toda la pantalla: sin esto la columna se encoge al ancho del pie.
            body: Container(
              width: double.infinity,
              height: double.infinity,
              // El azul es el mismo del splash anterior (swissBlue); solo hay un
              // brillo muy leve detrás del emblema, los bordes no cambian de tono.
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: const Alignment(0, -0.12),
                  radius: 0.75,
                  colors: [bg(Color.lerp(blue, Colors.white, 0.07)!), bg(blue)],
                ),
              ),
              child: SafeArea(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    const Spacer(flex: 5),
                    Opacity(
                      opacity: fade,
                      child: Transform.scale(
                        scale: 1 + 0.12 * exit,
                        child: _Emblem(
                          width: logoWidth,
                          unit: unit,
                          logo: _logo,
                          logoFailed: _logoFailed,
                          draw: _draw.value,
                          fill: _fill.value,
                          glow: _glow.value * (1 - 0.35 * _breath.value),
                          title: _title.value,
                        ),
                      ),
                    ),
                    const Spacer(flex: 6),
                    Opacity(
                      opacity: _footer.value * fade,
                      child: Transform.translate(
                        offset: Offset(0, 14 * (1 - _footer.value) + 10 * exit),
                        child: _Footer(rule: _rule.value, unit: unit),
                      ),
                    ),
                    const SizedBox(height: 28),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _Emblem extends StatelessWidget {
  const _Emblem({
    required this.width,
    required this.unit,
    required this.logo,
    required this.logoFailed,
    required this.draw,
    required this.fill,
    required this.glow,
    required this.title,
  });

  final LogoGeometry? logo;
  final bool logoFailed;
  final double width, unit, draw, fill, glow, title;

  /// Alto / ancho del área del logo.
  static const aspect = 144 / 196;

  @override
  Widget build(BuildContext context) {
    const color = AppTheme.onBlue;
    final Widget mark;
    if (logo != null) {
      // Capa propia: el trazo se repinta sin arrastrar al resto de la pantalla.
      mark = RepaintBoundary(
        child: CustomPaint(
          size: Size(width, width * aspect),
          painter: LogoStrokePainter(
            geometry: logo!,
            draw: draw,
            fill: fill,
            glow: glow,
            color: color,
          ),
        ),
      );
    } else {
      mark = SizedBox(
        width: width,
        height: width * aspect,
        child: Opacity(
          opacity: logoFailed ? fill : 0,
          child: SvgPicture.asset(
            SplashScreen.logoAsset,
            colorFilter: const ColorFilter.mode(color, BlendMode.srcIn),
          ),
        ),
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(label: 'Logo de la Unidad Educativa', image: true, child: mark),
        SizedBox(height: 30 * unit),
        Opacity(
          opacity: title,
          child: Text(
            'U.E.C.G.',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: color,
                  // Las siglas llegan abiertas y se asientan.
                  letterSpacing: (26 - 10 * title) * unit,
                  fontWeight: FontWeight.w900,
                  fontSize: 11 * unit,
                ),
          ),
        ),
      ],
    );
  }
}

class _Footer extends StatelessWidget {
  const _Footer({required this.rule, required this.unit});

  final double rule, unit;

  @override
  Widget build(BuildContext context) {
    final base = Theme.of(context).textTheme.labelSmall;
    // Nunca se desborda: en pantallas angostas o con texto ampliado se reduce.
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 36 * unit * rule,
              height: 1.5,
              margin: EdgeInsets.only(bottom: 14 * unit),
              color: AppTheme.onBlue.withValues(alpha: 0.55),
            ),
            Text(
              'UNIDAD EDUCATIVA',
              style: base?.copyWith(
                color: AppTheme.onBlue.withValues(alpha: 0.62),
                fontSize: 10 * unit,
                fontWeight: FontWeight.w500,
                letterSpacing: 4.2 * unit,
              ),
            ),
            SizedBox(height: 5 * unit),
            Text(
              'ERNESTO CHE GUEVARA',
              style: base?.copyWith(
                color: AppTheme.onBlue,
                fontSize: 13 * unit,
                fontWeight: FontWeight.w800,
                letterSpacing: 2.6 * unit,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
