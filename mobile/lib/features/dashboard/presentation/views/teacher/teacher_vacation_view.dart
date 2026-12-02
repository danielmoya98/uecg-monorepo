import 'package:flutter/material.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/utils/grade_formatter.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/core/widgets/swiss_header.dart';
import 'package:uecg_app/features/calendar/presentation/widgets/season_banner.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_year_summary_model.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';

const _months = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/// "1 de febrero" (fecha de calendario, sin hora).
String _dayMonth(DateTime d) => '${d.day} de ${_months[d.month - 1]}';

String _course(String grade, String section) =>
    '${GradeFormatter.format(grade)} ${section.isEmpty ? '' : '"$section"'}'.trim();

/// Inicio del docente en vacaciones: sin agenda ni asistencia pendiente.
/// Muestra el resultado de la última gestión, cuándo empiezan las clases y la
/// carga ya asignada para la gestión que viene.
class TeacherVacationView extends StatelessWidget {
  const TeacherVacationView({super.key, required this.stats, required this.firstName, required this.onRefresh});

  final TeacherDashboardStats stats;
  final String firstName;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final s = stats.yearSummary;
    final notice = stats.upcomingYear != null && stats.upcomingStart != null
        ? 'Vacaciones · la gestión ${stats.upcomingYear} empieza el ${_dayMonth(stats.upcomingStart!)}'
        : 'Vacaciones · no hay clases programadas';

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
        children: [
          SwissHeader(
            greeting: TimeUtils.greeting(),
            title: firstName.isEmpty ? 'DOCENTE' : firstName.toUpperCase(),
            avatar: PersonKind.teacher,
          ),
          const SizedBox(height: 16),
          const SeasonBanner(),
          Reveal(
            index: 0,
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(color: AppTheme.successSoft, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.beach_access_rounded, color: AppTheme.success),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          notice,
                          style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.success, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'No hay agenda ni asistencia pendiente hasta el inicio de clases.',
                          style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.success),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          if (s == null)
            const EmptyLine(icon: Icons.insights_outlined, text: 'Aún no hay resultados de una gestión cerrada.')
          else ...[
            Text('RESULTADO DE LA GESTIÓN ${s.year}', style: textTheme.labelSmall),
            const SizedBox(height: 10),
            Reveal(
              index: 1,
              child: Row(
                children: [
                  Expanded(child: _Tile(label: 'ESTUDIANTES', value: '${s.studentsCount}')),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _Tile(
                      label: 'ASISTENCIA',
                      value: s.attendanceRate == null ? '—' : '${_pct(s.attendanceRate!)}%',
                      hint: '${s.absences} faltas',
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Reveal(
              index: 2,
              child: Row(
                children: [
                  Expanded(
                    child: _Tile(
                      label: 'PROMOVIDOS',
                      value: '${s.promoted + s.graduated}',
                      hint: s.graduated > 0 ? '${s.graduated} egresados' : null,
                      tint: AppTheme.success,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(child: _Tile(label: 'RETENIDOS', value: '${s.retained}', tint: AppTheme.danger)),
                ],
              ),
            ),
            const SizedBox(height: 20),
            SwissCard(
              index: 3,
              label: 'POR MATERIA Y CURSO',
              content: s.courses.isEmpty
                  ? const EmptyLine(icon: Icons.menu_book_outlined, text: 'No tuviste materias asignadas.')
                  : Column(
                      children: [
                        for (final c in s.courses)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(c.subject, maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                                      Text(
                                        '${_course(c.grade, c.section)} · ${c.students} est. · ${c.approved} aprob. · ${c.failed} reprob.',
                                        style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  c.average?.toString() ?? '—',
                                  style: textTheme.titleMedium?.copyWith(
                                    fontWeight: FontWeight.w800,
                                    color: (c.average ?? 100) < 51 ? AppTheme.danger : AppTheme.swissBlue,
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
            ),
          ],
          if (stats.upcomingYear != null && stats.nextYearLoad.isNotEmpty)
            SwissCard(
              index: 4,
              label: 'TU CARGA ${stats.upcomingYear}',
              content: Column(
                children: [
                  for (final l in stats.nextYearLoad)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Row(
                        children: [
                          Expanded(child: Text(l.subject, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600))),
                          Text(_course(l.grade, l.section), style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray)),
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

  static String _pct(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(1);
}

class _Tile extends StatelessWidget {
  const _Tile({required this.label, required this.value, this.hint, this.tint});

  final String label;
  final String value;
  final String? hint;
  final Color? tint;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final color = tint ?? AppTheme.swissBlue;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Color.alphaBlend(color.withValues(alpha: AppTheme.isDark ? 0.14 : 0.07), AppTheme.pureWhite),
        border: Border.all(color: color.withValues(alpha: 0.22)),
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
          const SizedBox(height: 10),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(value, style: textTheme.displayLarge!.copyWith(fontSize: 28, color: color, letterSpacing: -0.5)),
          ),
          if (hint != null)
            Text(hint!, maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.bodyLarge?.copyWith(fontSize: 11, color: AppTheme.slateGray)),
        ],
      ),
    );
  }
}
