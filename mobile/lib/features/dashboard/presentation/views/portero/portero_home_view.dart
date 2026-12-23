import 'package:uecg_app/features/school_route/presentation/widgets/go_to_school_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../../core/network/api_error.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/animated_counter.dart';
import '../../../../../core/widgets/app_state_views.dart';
import '../../../../../core/widgets/reveal.dart';
import '../../../../../core/widgets/skeleton.dart';
import '../../../../../core/widgets/swiss_card.dart';
import '../../../../../core/widgets/swiss_header.dart';
import '../../../../auth/presentation/providers/auth_provider.dart';
import '../../../data/models/departure_models.dart';
import '../../providers/portero_provider.dart';
import '../../screens/visitors_screen.dart';
import '../../utils/time_utils.dart';
import '../../widgets/departure_sheets.dart';
import '../../widgets/portero_widgets.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';

/// Inicio del portero: acciones rápidas, jornada del día y últimas salidas.
class PorteroHomeView extends ConsumerWidget {
  const PorteroHomeView({super.key, required this.onNavigate});

  /// 0 inicio, 1 escanear, 2 historial, 3 perfil.
  final ValueChanged<int> onNavigate;

  void _openScanner(WidgetRef ref, PorteroScanMode mode) {
    ref.read(porteroScanModeProvider.notifier).set(mode);
    onNavigate(1);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final user = ref.watch(authProvider).user;
    final fullName = (user?['fullName'] ?? '').toString().trim();
    final firstName = fullName.isEmpty ? 'Portería' : PorteroFormat.titleCase(fullName.split(RegExp(r'\s+')).first);
    final summary = ref.watch(porteroSummaryProvider);
    final recent = ref.watch(porteroRecentProvider);

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(porteroSummaryProvider);
        ref.invalidate(porteroRecentProvider);
        ref.invalidate(visitorsProvider);
        await ref.read(porteroSummaryProvider.future).catchError((_) => _emptySummary);
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 40),
        children: [
          SwissHeader(
            greeting: TimeUtils.greeting(),
            title: firstName,
            avatar: PersonKind.porter,
            trailing: Text(PorteroFormat.dayLabel(DateTime.now()),
                style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
          ),
          const SizedBox(height: 20),
          Reveal(
            child: _ScanHero(
              onDeparture: () => _openScanner(ref, PorteroScanMode.departure),
              onHallway: () => _openScanner(ref, PorteroScanMode.hallway),
            ),
          ),
          const SizedBox(height: 16),
          const _VisitorsButton(),
          const SizedBox(height: 24),
          summary.when(
            loading: () => const Column(children: [SkeletonCard(lines: 2), SkeletonCard(lines: 3)]),
            error: (e, _) => AppErrorState(
              message: apiErrorMessage(e, 'No se pudo cargar el resumen del día'),
              onRetry: () => ref.invalidate(porteroSummaryProvider),
            ),
            data: (s) => _SummaryBlock(summary: s),
          ),
          const GoToSchoolCard(),
          SwissCard(
            index: 4,
            label: 'ÚLTIMAS SALIDAS',
            actionText: 'VER HISTORIAL',
            onAction: () => onNavigate(2),
            content: recent.when(
              loading: () => const Column(children: [SkeletonBox(height: 14), SizedBox(height: 12), SkeletonBox(height: 14)]),
              error: (e, _) => Text(apiErrorMessage(e, 'No se pudo cargar'), style: TextStyle(color: AppTheme.danger)),
              data: (items) => items.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Text('Aún no hay salidas registradas hoy.', style: textTheme.bodyLarge),
                    )
                  : Column(
                      children: [
                        for (var i = 0; i < items.length; i++) ...[
                          if (i > 0) const Divider(height: 1),
                          DepartureTile(
                            record: items[i],
                            onTap: () => showPorteroSheet<void>(context, DepartureDetailSheet(record: items[i])),
                          ),
                        ],
                      ],
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Acceso a los visitantes, con cuántos siguen adentro.
class _VisitorsButton extends ConsumerWidget {
  const _VisitorsButton();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final inside = ref.watch(visitorsProvider).value?.where((v) => v.isInside).length;
    return Material(
      color: AppTheme.pureWhite,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        side: BorderSide(color: AppTheme.lineGray),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: const Key('portero-visitors'),
        onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const VisitorsScreen())),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Icon(Icons.badge_outlined, color: AppTheme.swissBlue),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('VISITANTES', style: textTheme.labelSmall?.copyWith(color: AppTheme.inkBlack)),
                    const SizedBox(height: 2),
                    Text(
                      switch (inside) {
                        null => 'Registrar ingresos y salidas',
                        0 => 'Nadie adentro ahora',
                        1 => '1 persona adentro ahora',
                        _ => '$inside personas adentro ahora',
                      },
                      style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
            ],
          ),
        ),
      ),
    );
  }
}

const _emptySummary = PorteroDailySummary(
  date: '',
  total: 0,
  byType: {},
  byHour: {},
  hallwayChecks: 0,
  hallwayWithoutPass: 0,
  activeTemporaryPasses: 0,
);

class _ScanHero extends StatelessWidget {
  const _ScanHero({required this.onDeparture, required this.onHallway});

  final VoidCallback onDeparture;
  final VoidCallback onHallway;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppTheme.swissBlue, (AppTheme.isDark ? const Color(0xFF3A45C8) : const Color(0xFF2A2AB0))],
        ),
        borderRadius: BorderRadius.circular(AppTheme.radiusLg),
        boxShadow: [BoxShadow(color: AppTheme.swissBlue.withValues(alpha: 0.25), blurRadius: 20, offset: const Offset(0, 8))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('PORTERÍA', style: textTheme.labelSmall?.copyWith(color: AppTheme.onBlue.withValues(alpha: 0.7))),
          const SizedBox(height: 6),
          Text('Escanea el carnet o el pase temporal para autorizar la salida.',
              style: textTheme.titleMedium?.copyWith(color: AppTheme.onBlue, fontWeight: FontWeight.w600, height: 1.3)),
          const SizedBox(height: 18),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              key: const Key('portero-scan-departure'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.pureWhite,
                foregroundColor: AppTheme.swissBlue,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              ),
              onPressed: onDeparture,
              icon: const Icon(Icons.qr_code_scanner_rounded),
              label: const Text('ESCANEAR SALIDA', style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 1.2)),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              key: const Key('portero-scan-hallway'),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppTheme.onBlue,
                side: BorderSide(color: AppTheme.onBlue.withValues(alpha: 0.6)),
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              ),
              onPressed: onHallway,
              icon: const Icon(Icons.manage_search_rounded, size: 20),
              label: const Text('CONTROL DE PASILLO', style: TextStyle(fontWeight: FontWeight.w700, letterSpacing: 1.1)),
            ),
          ),
        ],
      ),
    );
  }
}

class _SummaryBlock extends StatelessWidget {
  const _SummaryBlock({required this.summary});

  final PorteroDailySummary summary;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final s = summary;
    final last = s.lastDeparture;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Reveal(
          index: 1,
          child: Row(
            children: [
              Expanded(
                child: PorteroStatTile(
                  key: const Key('portero-stat-total'),
                  label: 'SALIDAS HOY',
                  icon: Icons.logout_rounded,
                  value: AnimatedCounter(value: s.total),
                  caption: last == null ? 'Sin movimientos' : 'Última ${PorteroFormat.time(last.timestamp)}',
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: PorteroStatTile(
                  label: 'CONTROLES DE PASILLO',
                  icon: Icons.manage_search_rounded,
                  tint: s.hallwayWithoutPass > 0 ? AppTheme.danger : AppTheme.swissBlue,
                  softTint: s.hallwayWithoutPass > 0 ? AppTheme.dangerSoft : AppTheme.surfaceTint,
                  value: AnimatedCounter(value: s.hallwayChecks),
                  caption: s.hallwayWithoutPass > 0 ? '${s.hallwayWithoutPass} sin pase' : 'Todos con pase',
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SwissCard(
          index: 2,
          label: 'CÓMO SALIERON',
          content: Column(
            children: [
              for (final type in DepartureType.values)
                _TypeBar(type: type, count: s.count(type), total: s.total),
              if (s.activeTemporaryPasses > 0) ...[
                const SizedBox(height: 4),
                PorteroBanner(
                  icon: Icons.confirmation_number_outlined,
                  text: '${s.activeTemporaryPasses} pase(s) temporal(es) vigente(s) hoy: espera a terceros autorizados.',
                  color: AppTheme.warning,
                  soft: AppTheme.warningSoft,
                ),
              ],
            ],
          ),
        ),
        SwissCard(
          index: 3,
          label: 'MOVIMIENTO POR HORA',
          trailing: s.peakHour == null
              ? null
              : Text('PICO ${s.peakHour.toString().padLeft(2, '0')}:00',
                  style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.swissBlue)),
          content: _HourChart(byHour: s.byHour),
        ),
      ],
    );
  }
}

class _TypeBar extends StatelessWidget {
  const _TypeBar({required this.type, required this.count, required this.total});

  final DepartureType type;
  final int count;
  final int total;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final ratio = total == 0 ? 0.0 : count / total;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        children: [
          Row(
            children: [
              Icon(type.icon, size: 16, color: type.color),
              const SizedBox(width: 8),
              Expanded(child: Text(type.label, style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.inkBlack))),
              Text('$count', style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: type.color)),
            ],
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: ratio),
              duration: const Duration(milliseconds: 700),
              curve: Curves.easeOutQuart,
              builder: (_, v, __) => LinearProgressIndicator(
                value: v,
                minHeight: 6,
                color: type.color,
                backgroundColor: type.soft,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Barras por hora de la jornada escolar (07:00–19:00).
class _HourChart extends StatelessWidget {
  const _HourChart({required this.byHour});

  final Map<int, int> byHour;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final hours = [for (var h = 7; h <= 19; h++) h];
    final outside = byHour.entries.where((e) => e.key < 7 || e.key > 19).fold<int>(0, (a, e) => a + e.value);
    final max = byHour.values.fold<int>(0, (a, b) => b > a ? b : a);
    final nowHour = DateTime.now().hour;

    if (max == 0) {
      return Text('Las barras aparecen cuando se registran salidas.', style: textTheme.bodyLarge?.copyWith(fontSize: 12.5));
    }

    return Column(
      children: [
        SizedBox(
          height: 96,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              for (final h in hours)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        if ((byHour[h] ?? 0) > 0)
                          Text('${byHour[h]}', style: textTheme.labelSmall?.copyWith(fontSize: 8.5, color: AppTheme.inkBlack)),
                        const SizedBox(height: 2),
                        TweenAnimationBuilder<double>(
                          tween: Tween(begin: 0, end: (byHour[h] ?? 0) / max),
                          duration: const Duration(milliseconds: 700),
                          curve: Curves.easeOutQuart,
                          builder: (_, v, __) => Container(
                            height: 4 + 68 * v,
                            decoration: BoxDecoration(
                              color: h == nowHour ? AppTheme.swissBlue : AppTheme.swissBlue.withValues(alpha: 0.35),
                              borderRadius: BorderRadius.circular(3),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            for (final h in hours)
              Expanded(
                child: Text(
                  h.isOdd ? '$h' : '',
                  textAlign: TextAlign.center,
                  style: textTheme.labelSmall?.copyWith(fontSize: 8.5, color: AppTheme.slateGray),
                ),
              ),
          ],
        ),
        if (outside > 0) ...[
          const SizedBox(height: 8),
          Text('$outside salida(s) fuera del horario 07–19 h', style: textTheme.bodyLarge?.copyWith(fontSize: 11.5)),
        ],
      ],
    );
  }
}
