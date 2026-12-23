import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../../data/models/grade_model.dart';
import '../utils/grade_insights.dart';
import '../widgets/average_line_chart.dart';

/// Acceso al boletín visual desde las notas. Sin notas publicadas no aparece.
class VisualReportEntry extends StatelessWidget {
  const VisualReportEntry({super.key, required this.report});

  final GradesReportModel report;

  @override
  Widget build(BuildContext context) {
    final trends = GradeInsights.subjectTrends(report);
    if (trends.every((t) => t.scores.every((s) => s == null))) return const SizedBox.shrink();
    final up = trends.where((t) => (t.change ?? 0) > 0).length;
    final down = trends.where((t) => (t.change ?? 0) < 0).length;
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Material(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        child: InkWell(
          key: const Key('visual-report-entry'),
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => VisualReportScreen(report: report)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Icon(Icons.show_chart_rounded, color: AppTheme.swissBlue),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(tr('BOLETÍN VISUAL'), style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
                      const SizedBox(height: 2),
                      Text(
                        up + down == 0
                            ? tr('Cómo van las notas trimestre a trimestre')
                            : '${up == 1 ? tr('1 materia subió') : tr('{cantidad} materias subieron', {'cantidad': up})} · ${down == 1 ? tr('1 bajó') : tr('{cantidad} bajaron', {'cantidad': down})}',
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
      ),
    );
  }
}

/// Evolución de las notas publicadas por trimestre: promedio general y cada materia.
class VisualReportScreen extends StatelessWidget {
  const VisualReportScreen({super.key, required this.report});

  final GradesReportModel report;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final snapshots = [
      for (final t in GradeInsights.orderedTrimesters(report)) GradeInsights.snapshotFor(report, t),
    ];
    final trends = GradeInsights.subjectTrends(report);
    // Un promedio con pocas materias no se compara igual: se dice.
    final partial = [
      for (final s in snapshots)
        if (s.scores.isNotEmpty && s.scores.length < s.totalSubjects)
          tr('{trimestre}° trim.: {cantidad} de {total} materias', {'trimestre': s.trimester.order, 'cantidad': s.scores.length, 'total': s.totalSubjects}),
    ];

    SubjectTrend? best;
    SubjectTrend? worst;
    for (final t in trends) {
      final c = t.change ?? 0;
      if (c > (best?.change ?? 0)) best = t;
      if (c < (worst?.change ?? 0)) worst = t;
    }

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text(tr('BOLETÍN VISUAL'), style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          Text(toTitleCase(report.studentFullName), style: textTheme.headlineMedium?.copyWith(fontSize: 20)),
          const SizedBox(height: 4),
          Text(
            [report.classroomLabel, if (report.academicYearName.isNotEmpty) tr('Gestión {gestion}', {'gestion': report.academicYearName})].join(' · '),
            style: small,
          ),
          const SizedBox(height: 16),
          _Box(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(tr('PROMEDIO GENERAL'), style: textTheme.labelSmall),
                const SizedBox(height: 12),
                AverageLineChart(
                  labels: [for (final s in snapshots) tr('{trimestre}° TRIM.', {'trimestre': s.trimester.order})],
                  values: [for (final s in snapshots) s.average],
                  threshold: GradeInsights.passingScore,
                ),
                if (partial.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(tr('Promedio con notas que faltan. {detalle}.', {'detalle': partial.join(' · ')}), style: small),
                ],
              ],
            ),
          ),
          if (best != null || worst != null) ...[
            const SizedBox(height: 12),
            _Box(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(tr('LO QUE MÁS CAMBIÓ'), style: textTheme.labelSmall),
                  for (final t in [best, worst].nonNulls)
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t.name, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14)),
                          const SizedBox(height: 2),
                          _Change(t),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 20),
          Text(tr('POR MATERIA'), style: textTheme.labelSmall),
          const SizedBox(height: 12),
          for (final t in trends)
            Padding(padding: const EdgeInsets.only(bottom: 10), child: _SubjectCard(t)),
          const SizedBox(height: 6),
          Text(
            tr('La marca de cada barra es el mínimo para aprobar: {minimo}. Solo se muestran notas '
                'publicadas. Es informativo: el boletín oficial es el del SIE.', {'minimo': GradeInsights.passingScore}),
            style: small,
          ),
        ],
      ),
    );
  }
}

class _Box extends StatelessWidget {
  const _Box({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppTheme.pureWhite,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          border: Border.all(color: AppTheme.lineGray),
        ),
        child: child,
      );
}

/// Flecha y texto: el cambio no depende solo del color.
class _Change extends StatelessWidget {
  const _Change(this.trend);

  final SubjectTrend trend;

  @override
  Widget build(BuildContext context) {
    final label = trend.changeLabel;
    if (label == null) return const SizedBox.shrink();
    final change = trend.change!;
    final (icon, color) = change > 0
        ? (Icons.arrow_upward_rounded, AppTheme.success)
        : change < 0
            ? (Icons.arrow_downward_rounded, AppTheme.danger)
            : (Icons.arrow_forward_rounded, AppTheme.slateGray);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: color),
        const SizedBox(width: 4),
        Expanded(child: Text(label, style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 12.5))),
      ],
    );
  }
}

class _SubjectCard extends StatelessWidget {
  const _SubjectCard(this.trend);

  final SubjectTrend trend;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return _Box(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(trend.name, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14)),
          const SizedBox(height: 10),
          Row(
            children: [
              for (final (i, score) in trend.scores.indexed) ...[
                if (i > 0) const SizedBox(width: 12),
                Expanded(child: _ScoreCell(order: i + 1, score: score)),
              ],
            ],
          ),
          if (trend.changeLabel != null) ...[const SizedBox(height: 10), _Change(trend)],
        ],
      ),
    );
  }
}

class _ScoreCell extends StatelessWidget {
  const _ScoreCell({required this.order, required this.score});

  final int order;
  final int? score;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final value = score;
    final failing = value != null && value < GradeInsights.passingScore;
    return Semantics(
      label: value == null
          ? tr('{trimestre}° trimestre: sin nota', {'trimestre': order})
          : failing
              ? tr('{trimestre}° trimestre: {nota}, reprobado', {'trimestre': order, 'nota': value})
              : tr('{trimestre}° trimestre: {nota}', {'trimestre': order, 'nota': value}),
      excludeSemantics: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text('$order°', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
              Text(
                value?.toString() ?? '—',
                style: textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w800,
                  color: failing ? AppTheme.danger : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          SizedBox(
            height: 10,
            width: double.infinity,
            child: CustomPaint(
              painter: _ScoreBarPainter(
                value: value,
                bar: failing ? AppTheme.danger : AppTheme.swissBlue,
                track: AppTheme.lineGray,
                marker: AppTheme.slateGray,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Barra de 0 a 100 con la marca de aprobación. Sin animar: puede haber más de treinta.
class _ScoreBarPainter extends CustomPainter {
  const _ScoreBarPainter({required this.value, required this.bar, required this.track, required this.marker});

  final int? value;
  final Color bar;
  final Color track;
  final Color marker;

  @override
  void paint(Canvas canvas, Size size) {
    void draw(double width, Color color) => canvas.drawRRect(
          RRect.fromRectAndRadius(Rect.fromLTWH(0, 2, width, size.height - 4), const Radius.circular(3)),
          Paint()..color = color,
        );
    draw(size.width, track);
    if (value != null) draw(size.width * value!.clamp(0, 100) / 100, bar);
    final x = size.width * GradeInsights.passingScore / 100;
    canvas.drawRect(Rect.fromLTWH(x - 0.75, 0, 1.5, size.height), Paint()..color = marker);
  }

  @override
  bool shouldRepaint(_ScoreBarPainter old) =>
      old.value != value || old.bar != bar || old.track != track || old.marker != marker;
}
