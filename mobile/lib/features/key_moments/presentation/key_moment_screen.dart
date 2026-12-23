import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

import '../../../core/motion/app_motion.dart';
import '../../../core/theme/app_theme.dart';
import '../../dashboard/presentation/widgets/annual_report_sheet.dart';
import '../data/key_moments_repository.dart';
import '../../../core/widgets/kuntur.dart';

const _gold = Color(0xFFF5B301);
const _soft = Color(0xFFC7CBF5);

/// Celebración a pantalla completa. Si hay varias (un tutor con más de un hijo), pasan una por una.
///
/// Todo se mueve con un solo controlador que se detiene al terminar: después no gasta batería.
class KeyMomentScreen extends StatefulWidget {
  const KeyMomentScreen({super.key, required this.moments, required this.onSeen});

  final List<KeyMoment> moments;
  final ValueChanged<KeyMoment> onSeen;

  static Route<void> route(List<KeyMoment> moments, ValueChanged<KeyMoment> onSeen) => PageRouteBuilder<void>(
        fullscreenDialog: true,
        transitionDuration: AppMotion.base,
        reverseTransitionDuration: AppMotion.fast,
        pageBuilder: (_, __, ___) => KeyMomentScreen(moments: moments, onSeen: onSeen),
        transitionsBuilder: (_, animation, __, child) => FadeTransition(opacity: animation, child: child),
      );

  @override
  State<KeyMomentScreen> createState() => _KeyMomentScreenState();
}

class _KeyMomentScreenState extends State<KeyMomentScreen> with SingleTickerProviderStateMixin {
  late final _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 3200));

  late final _rise = _part(0, 0.26, AppMotion.spring);
  late final _wings = _part(0.18, 0.40, AppMotion.spring);
  late final _cap = _part(0.36, 0.52, Curves.bounceOut);
  late final _confetti = _part(0.42, 1, Curves.linear);

  int _index = 0;
  bool _started = false;

  KeyMoment get _moment => widget.moments[_index];
  bool get _isLast => _index == widget.moments.length - 1;

  Animation<double> _part(double from, double to, Curve curve) =>
      _ctrl.drive(CurveTween(curve: Interval(from, to, curve: curve)));

  /// Cascada del texto: título, mensaje, tarjetas y botones, uno detrás de otro (~80 ms).
  Animation<double> _step(int i) {
    final from = math.min(0.44 + i * 0.025, 0.84);
    return _part(from, from + 0.14, AppMotion.enter);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _play();
  }

  void _play() {
    widget.onSeen(_moment);
    if (AppMotion.reduced(context)) {
      _ctrl.value = 1;
    } else {
      _ctrl.forward(from: 0);
    }
  }

  /// Un toque durante la animación la completa; con todo a la vista, sigue o cierra.
  void _tap() => _ctrl.isAnimating && _ctrl.value < 0.7 ? _ctrl.value = 1 : _next();

  void _next() {
    if (_isLast) {
      Navigator.of(context).pop();
      return;
    }
    setState(() => _index++);
    _play();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Material(
        color: AppTheme.brandBlue,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: _tap,
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (!AppMotion.reduced(context))
                IgnorePointer(
                  child: RepaintBoundary(child: CustomPaint(painter: _ConfettiPainter(_confetti))),
                ),
              SafeArea(
                child: LayoutBuilder(
                  builder: (context, box) => SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: math.max(0, box.maxHeight - 32)),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 420),
                          child: _content(context, (box.maxHeight * 0.32).clamp(120.0, 260.0)),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _content(BuildContext context, double birdSize) {
    final m = _moment;
    final text = Theme.of(context).textTheme;
    TextStyle? soft(double size) => text.bodyMedium?.copyWith(color: _soft, fontSize: size);
    final afterCards = 2 + m.stats.length;

    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(m.kicker, style: soft(13), textAlign: TextAlign.center),
        const SizedBox(height: 8),
        _bird(m, birdSize),
        const SizedBox(height: 16),
        _Rise(
          _step(0),
          child: Semantics(
            header: true,
            liveRegion: true,
            child: Text(
              m.title,
              textAlign: TextAlign.center,
              style: text.headlineMedium
                  ?.copyWith(color: Colors.white, fontSize: 28, height: 1.15, fontWeight: FontWeight.w800),
            ),
          ),
        ),
        const SizedBox(height: 8),
        _Rise(
          _step(1),
          child: Text(
            m.message,
            textAlign: TextAlign.center,
            style: text.bodyLarge?.copyWith(color: Colors.white, fontSize: 15.5, height: 1.4),
          ),
        ),
        const SizedBox(height: 20),
        _cards(m),
        const SizedBox(height: 12),
        _Rise(
          _step(afterCards),
          child: SizedBox(
            width: double.infinity,
            child: FilledButton(
              key: const Key('key-moment-next'),
              style: FilledButton.styleFrom(
                backgroundColor: _gold,
                foregroundColor: const Color(0xFF1A1300),
                minimumSize: const Size.fromHeight(50),
                shape: const StadiumBorder(),
                textStyle: text.labelLarge?.copyWith(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              onPressed: _next,
              child: Text(_isLast ? tr('Continuar') : tr('Siguiente ({numero} de {total})', {'numero': _index + 1, 'total': widget.moments.length})),
            ),
          ),
        ),
        if (m.reportYearId != null)
          _Rise(
            _step(afterCards + 1),
            child: TextButton(
              key: const Key('key-moment-report'),
              style: TextButton.styleFrom(foregroundColor: Colors.white, minimumSize: const Size(120, 48)),
              onPressed: () =>
                  AnnualReportSheet.show(context, childId: m.reportStudentId, yearId: m.reportYearId),
              child: Text(tr('Ver boletín anual')),
            ),
          ),
      ],
    );
  }

  Widget _bird(KeyMoment m, double size) => RepaintBoundary(
        child: SizedBox.square(
          dimension: size,
          child: Stack(
            alignment: Alignment.center,
            children: [
              // Resplandor: separa las plumas oscuras del fondo azul marino.
              const DecoratedBox(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(colors: [Color(0xFF6B74FF), Color(0x006B74FF)], stops: [0.35, 1]),
                ),
                child: SizedBox.expand(),
              ),
              AnimatedBuilder(
                animation: _ctrl,
                builder: (_, __) => Opacity(
                  opacity: (_ctrl.value * 10).clamp(0.0, 1.0),
                  child: Transform.translate(
                    offset: Offset(0, size * 0.9 * (1 - _rise.value)),
                    child: Kuntur(size: size * 0.9, wings: _wings.value, cap: m.graduate ? _cap.value : 0),
                  ),
                ),
              ),
            ],
          ),
        ),
      );

  /// De a dos por fila; la que sobra ocupa todo el ancho.
  Widget _cards(KeyMoment m) => Column(
        children: [
          for (var i = 0; i < m.stats.length; i += 2)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(child: _Rise(_step(2 + i), child: _StatCard(m.stats[i]))),
                    if (i + 1 < m.stats.length) ...[
                      const SizedBox(width: 8),
                      Expanded(child: _Rise(_step(3 + i), child: _StatCard(m.stats[i + 1]))),
                    ],
                  ],
                ),
              ),
            ),
        ],
      );
}

class _StatCard extends StatelessWidget {
  const _StatCard(this.stat);

  final ({String label, String value}) stat;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      ),
      child: MergeSemantics(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              stat.value,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: text.titleMedium
                  ?.copyWith(color: Colors.white, fontSize: 18, height: 1.2, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              stat.label,
              textAlign: TextAlign.center,
              style: text.bodyMedium?.copyWith(color: _soft, fontSize: 12.5),
            ),
          ],
        ),
      ),
    );
  }
}

/// Aparece subiendo un poco.
class _Rise extends StatelessWidget {
  const _Rise(this.animation, {required this.child});

  final Animation<double> animation;
  final Widget child;

  @override
  Widget build(BuildContext context) => FadeTransition(
        opacity: animation,
        child: SlideTransition(
          position: Tween(begin: const Offset(0, 0.25), end: Offset.zero).animate(animation),
          child: child,
        ),
      );
}

/// Confeti breve: pocas piezas rectangulares, sin imágenes ni paquetes. Cae y se desvanece.
class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.t) : super(repaint: t);

  final Animation<double> t;

  static const _colors = [_gold, Colors.white, Color(0xFF6B74FF), Color(0xFF4ADE80), Color(0xFFFF8A8A)];
  static final _pieces = () {
    final r = math.Random(7);
    return List.generate(
      44,
      (i) => (
        x: r.nextDouble(),
        delay: r.nextDouble() * 0.3,
        sway: (r.nextDouble() - 0.5) * 60,
        spin: (r.nextDouble() - 0.5) * 14,
        size: 5 + r.nextDouble() * 5,
        color: _colors[i % _colors.length],
      ),
    );
  }();

  @override
  void paint(Canvas canvas, Size size) {
    final v = t.value;
    if (v <= 0 || v >= 1) return;
    final paint = Paint();
    for (final p in _pieces) {
      final own = ((v - p.delay) / (1 - p.delay)).clamp(0.0, 1.0);
      if (own == 0) continue;
      canvas.save();
      canvas.translate(p.x * size.width + p.sway * math.sin(own * 5), own * size.height * 0.95 - 12);
      canvas.rotate(p.spin * own);
      paint.color = p.color.withValues(alpha: own < 0.7 ? 1 : (1 - own) / 0.3);
      canvas.drawRect(Rect.fromCenter(center: Offset.zero, width: p.size, height: p.size * 0.55), paint);
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => old.t != t;
}
