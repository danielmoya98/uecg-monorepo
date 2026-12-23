import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/calendar/data/models/calendar_season_model.dart';
import 'package:uecg_app/features/calendar/presentation/providers/calendar_provider.dart';

/// Aviso en el inicio cuando rige (o está por empezar) una temporada del calendario.
/// No ocupa espacio si no hay ninguna o si la consulta falla.
class SeasonBanner extends ConsumerWidget {
  const SeasonBanner({super.key});

  @translatable
  static const _days = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  @translatable
  static const _months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];

  /// "lunes 22 de junio"
  static String _fmt(DateTime d) => tr('{diaSemana} {dia} de {mes}', {
        'diaSemana': tr(_days[d.weekday - 1]),
        'dia': d.day,
        'mes': tr(_months[d.month - 1]),
      });

  static String describe(CalendarSeasonModel s, {required bool upcoming}) {
    final until = s.endDate == null ? tr('hasta nuevo aviso') : tr('hasta el {fecha}', {'fecha': _fmt(s.endDate!)});
    if (upcoming) return tr('Empieza el {fecha} ({plazo}).', {'fecha': _fmt(s.startDate), 'plazo': until});
    if (s.isWinter) return tr('Rige {plazo}. Revisa las nuevas horas de ingreso en el horario.', {'plazo': until});
    return tr('No hay clases {plazo}.', {'plazo': until});
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final seasons = ref.watch(currentSeasonsProvider).value;
    if (seasons == null || seasons.isEmpty) return const SizedBox.shrink();

    final items = seasons.active.isNotEmpty
        ? seasons.active.map((s) => (s, false))
        : [(seasons.upcoming.first, true)];

    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        children: [
          for (final (season, upcoming) in items)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: season.isWinter ? AppAccent.sky.soft : AppTheme.warningSoft,
                borderRadius: BorderRadius.circular(AppTheme.radiusMd),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    season.isWinter ? Icons.ac_unit_rounded : Icons.event_busy_rounded,
                    color: season.isWinter ? AppAccent.sky.color : AppTheme.warning,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          season.name,
                          style: TextStyle(fontWeight: FontWeight.w800, color: AppTheme.inkBlack),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          describe(season, upcoming: upcoming),
                          style: TextStyle(fontSize: 13, color: AppTheme.slateGray),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
