import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../dashboard/data/models/schedule_slot_model.dart';
import '../../domain/departure_plan.dart';
import '../../domain/school_route_models.dart';
import '../providers/school_route_provider.dart';

/// Acceso de color a "Ir al colegio" para el inicio de cada rol. Si ya se
/// calculó el camino alguna vez y hoy hay clases, sugiere la hora de salida.
class GoToSchoolCard extends ConsumerWidget {
  const GoToSchoolCard({super.key, this.todaySlots = const [], this.forChild = false});

  static const path = '/school-route';

  final List<ScheduleSlotModel> todaySlots;

  /// En el panel del tutor el horario es del hijo.
  final bool forChild;

  String _subtitle(TravelEstimate? eta, DateTime now) {
    final first = DeparturePlan.firstClassToday(todaySlots, now);
    if (first == null) return tr('Mira el camino desde donde estás');
    final (start, _) = first;
    if (eta == null) {
      return forChild
          ? tr('Entra a las {hora} · abre para calcular el tiempo', {'hora': hhmm(start)})
          : tr('Entras a las {hora} · abre para calcular el tiempo', {'hora': hhmm(start)});
    }
    final plan = DeparturePlan.compute(slots: todaySlots, travelSeconds: eta.seconds, now: now)!;
    final trip = tr('{minutos} min {medio}', {'minutos': (eta.seconds / 60).round(), 'medio': _modeText(eta.mode)});
    return plan.status == DepartureStatus.leaveNow
        ? tr('¡Hora de salir! Clase a las {hora} · {viaje}', {'hora': hhmm(start), 'viaje': trip})
        : tr('Sal a las {hora} · {viaje}', {'hora': hhmm(plan.leaveAt), 'viaje': trip});
  }

  static String _modeText(TravelMode mode) => switch (mode) {
        TravelMode.walking => tr('a pie'),
        TravelMode.driving => tr('en auto'),
        TravelMode.cycling => tr('en bici'),
      };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final eta = ref.watch(lastTravelEstimateProvider).value;
    final subtitle = _subtitle(eta, DateTime.now());

    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Material(
        color: Colors.transparent,
        child: Ink(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFF0284C7), Color(0xFF4F46E5)],
            ),
          ),
          child: InkWell(
            key: const Key('go-to-school'),
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            onTap: () {
              HapticFeedback.selectionClick();
              context.push(path, extra: todaySlots);
            },
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(Icons.route_rounded, color: Colors.white, size: 26),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(tr('IR AL COLEGIO'),
                            style: textTheme.labelSmall?.copyWith(color: Colors.white, fontSize: 11, letterSpacing: 1)),
                        const SizedBox(height: 3),
                        Text(
                          subtitle,
                          key: const Key('go-to-school-subtitle'),
                          style: textTheme.bodyMedium?.copyWith(color: Colors.white.withValues(alpha: 0.92)),
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.chevron_right_rounded, color: Colors.white),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
