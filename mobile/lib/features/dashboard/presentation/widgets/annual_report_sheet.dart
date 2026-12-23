import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_state_views.dart';
import '../../../../core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import '../../data/models/annual_report_model.dart';
import '../providers/grades_provider.dart';
import '../utils/grade_insights.dart';

/// Acceso al boletín anual: tarjeta que abre la hoja con el detalle.
class AnnualReportEntry extends StatelessWidget {
  const AnnualReportEntry({super.key, this.childId});

  /// `null` para el estudiante autenticado; el id del hijo para el tutor.
  final String? childId;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Material(
      color: AppTheme.surfaceTint,
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      child: InkWell(
        key: const Key('annual-report-entry'),
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: () => AnnualReportSheet.show(context, childId: childId),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Icon(Icons.workspace_premium_outlined, color: AppTheme.swissBlue),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('BOLETÍN ANUAL'), style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
                    const SizedBox(height: 2),
                    Text(tr('Promedios finales y dictamen de promoción'),
                        style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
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

class AnnualReportSheet extends ConsumerWidget {
  const AnnualReportSheet({super.key, this.childId, this.yearId});

  final String? childId;

  /// `null` = la gestión vigente.
  final String? yearId;

  static Future<void> show(BuildContext context, {String? childId, String? yearId}) => showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        backgroundColor: Colors.transparent,
        builder: (_) => AnnualReportSheet(childId: childId, yearId: yearId),
      );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = annualReportProvider((childId: childId, yearId: yearId));
    final async = ref.watch(provider);
    return Material(
      color: AppTheme.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
      ),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.9),
        child: async.when(
          loading: () => const Padding(
            padding: EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [SkeletonCard(lines: 4)]),
          ),
          error: (e, _) => Padding(
            padding: const EdgeInsets.all(24),
            child: AppErrorState(
              message: apiErrorMessage(e, tr('No se pudo cargar el boletín anual')),
              onRetry: () => ref.invalidate(provider),
            ),
          ),
          data: (r) => _ReportBody(report: r),
        ),
      ),
    );
  }
}

class _ReportBody extends StatelessWidget {
  const _ReportBody({required this.report});

  final AnnualReportModel report;

  static Map<String, (String, Color, Color, IconData)> get _promotion => {
    'PROMOVIDO': (tr('PROMOVIDO'), AppTheme.success, AppTheme.successSoft, Icons.verified_rounded),
    'EGRESADO': (tr('EGRESADO'), AppTheme.success, AppTheme.successSoft, Icons.school_rounded),
    'RETENIDO': (tr('RETENIDO'), AppTheme.danger, AppTheme.dangerSoft, Icons.report_outlined),
    'RETIRADO': (tr('RETIRADO'), AppTheme.slateGray, AppTheme.surfaceTint, Icons.logout_rounded),
    'ABANDONO': (tr('ABANDONO'), AppTheme.slateGray, AppTheme.surfaceTint, Icons.logout_rounded),
  };

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final r = report;
    final promo = r.promotionStatus == null ? null : _promotion[r.promotionStatus];

    return ListView(
      key: const Key('annual-report-sheet'),
      shrinkWrap: true,
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 32),
      children: [
        Center(
          child: Container(
            width: 40,
            height: 4,
            margin: const EdgeInsets.only(bottom: 16),
            decoration: BoxDecoration(color: AppTheme.lineGray, borderRadius: BorderRadius.circular(2)),
          ),
        ),
        Text(tr('BOLETÍN ANUAL {gestion}', {'gestion': r.academicYear}), style: textTheme.labelSmall),
        const SizedBox(height: 6),
        Text(r.classroom, style: textTheme.headlineMedium?.copyWith(fontSize: 20)),
        const SizedBox(height: 16),
        if (r.isPending)
          AppEmptyState(
            pose: KunturPose.think,
            title: tr('Boletín en preparación'),
            message: tr('Se publica cuando Dirección realiza el cierre de la gestión. Mientras tanto, revisa las notas por trimestre.'),
          )
        else ...[
          Row(
            children: [
              Expanded(
                child: _Metric(
                  label: tr('PROMEDIO FINAL'),
                  value: r.overallAverage?.toString() ?? '—',
                  tint: (r.overallAverage ?? 0) >= GradeInsights.passingScore ? AppTheme.swissBlue : AppTheme.danger,
                ),
              ),
              Expanded(child: _Metric(label: tr('APROBADAS'), value: '${r.approved}/${r.subjects.length}')),
              Expanded(
                child: _Metric(
                  label: tr('A 2DA INSTANCIA'),
                  value: '${r.inDecemberExam}',
                  tint: r.inDecemberExam > 0 ? AppTheme.warning : AppTheme.swissBlue,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (promo != null)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: promo.$3, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              child: Row(
                children: [
                  Icon(promo.$4, color: promo.$2),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(tr('DICTAMEN: {dictamen}', {'dictamen': promo.$1}), style: textTheme.labelSmall?.copyWith(color: promo.$2)),
                        if (r.promotionNotes != null)
                          Text(r.promotionNotes!, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: promo.$2)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          if (r.promotionStatus == 'RETENIDO') const SupportNote(),
          const SizedBox(height: 16),
          Text(tr('POR MATERIA'), style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
          const SizedBox(height: 8),
          for (final s in r.subjects) _SubjectLine(row: s),
        ],
      ],
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric({required this.label, required this.value, this.tint});

  final String label;
  final String value;
  final Color? tint;
  Color get color => tint ?? AppTheme.swissBlue;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9, color: AppTheme.slateGray)),
        const SizedBox(height: 4),
        Text(value, style: textTheme.displayLarge?.copyWith(fontSize: 24, color: color, letterSpacing: -0.5)),
      ],
    );
  }
}

class _SubjectLine extends StatelessWidget {
  const _SubjectLine({required this.row});

  final AnnualSubjectRow row;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    String n(int? v) => v?.toString() ?? '—';
    final failed = row.isApproved == false;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        border: Border.all(color: failed ? AppTheme.danger.withValues(alpha: 0.4) : AppTheme.lineGray),
        borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(row.subjectName,
                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, color: AppTheme.inkBlack, fontSize: 14)),
                const SizedBox(height: 2),
                Text(
                  'T1 ${n(row.t1)} · T2 ${n(row.t2)} · T3 ${n(row.t3)}'
                  '${row.needsDecemberExam ? tr(' · 2da instancia {nota}', {'nota': n(row.decemberScore)}) : ''}',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 11.5),
                ),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                n(row.finalScore ?? row.annualAverage),
                style: textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w900,
                  color: failed ? AppTheme.danger : AppTheme.swissBlue,
                ),
              ),
              if (QualitativeLevel.of(row.finalScore ?? row.annualAverage) case final level?)
                Text(
                  '${level.code} · ${level.label}',
                  style: TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w800,
                    color: failed ? AppTheme.danger : AppTheme.slateGray,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
