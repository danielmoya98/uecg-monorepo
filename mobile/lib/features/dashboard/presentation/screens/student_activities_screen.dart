import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/continuous_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/continuous_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

/// Actividades del cuaderno pedagógico: del estudiante en sesión (`childId == null`)
/// o de un hijo (tutor). Solo lectura: la entrega se registra en clase.
FutureProvider<StudentActivities> _source(String? childId) =>
    childId == null ? myActivitiesProvider : childActivitiesProvider(childId);

/// Acceso desde la vista de notas. Solo aparece si la gestión usa el cuaderno pedagógico.
class StudentActivitiesEntry extends ConsumerWidget {
  const StudentActivitiesEntry({super.key, this.childId});

  final String? childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(_source(childId)).value;
    if (data == null || !data.isNotebookMode) return const SizedBox.shrink();
    final textTheme = Theme.of(context).textTheme;
    final pending = data.items.where((i) => i.status == ContinuousScoreStatus.pending).length;
    final missed = data.items.where((i) => i.status == ContinuousScoreStatus.notDelivered).length;
    final summary = [
      if (pending > 0) pending == 1 ? tr('1 pendiente') : tr('{cantidad} pendientes', {'cantidad': pending}),
      if (missed > 0) tr('{cantidad} sin entregar', {'cantidad': missed}),
    ];
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Material(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        child: InkWell(
          key: const Key('student-activities-entry'),
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => StudentActivitiesScreen(childId: childId)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Icon(Icons.assignment_outlined, color: AppTheme.swissBlue),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(childId == null ? tr('MIS ACTIVIDADES') : tr('ACTIVIDADES'),
                          style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
                      const SizedBox(height: 2),
                      Text(
                        summary.isEmpty ? tr('Tareas y valoraciones del trimestre') : summary.join(' · '),
                        style: textTheme.bodyLarge?.copyWith(
                          fontSize: 12.5,
                          color: missed > 0 ? AppTheme.danger : null,
                          fontWeight: missed > 0 ? FontWeight.w600 : null,
                        ),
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

class StudentActivitiesScreen extends ConsumerWidget {
  const StudentActivitiesScreen({super.key, this.childId});

  final String? childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final provider = _source(childId);
    final async = ref.watch(provider);
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text(childId == null ? tr('MIS ACTIVIDADES') : tr('ACTIVIDADES'), style: textTheme.labelSmall),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () async {
          ref.invalidate(provider);
          await ref.read(provider.future);
        },
        child: async.when(
          loading: () => ListView(
            padding: const EdgeInsets.all(24),
            children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 2), SkeletonCard(lines: 2)],
          ),
          error: (e, _) => ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(24),
            children: [
              AppErrorState(
                message: apiErrorMessage(e, tr('No se pudieron cargar las actividades')),
                onRetry: () => ref.invalidate(provider),
              ),
            ],
          ),
          data: (data) {
            final pending = data.items.where((i) => i.status == ContinuousScoreStatus.pending).toList()
              ..sort((a, b) => (a.dueDate ?? DateTime(9999)).compareTo(b.dueDate ?? DateTime(9999)));
            final done = data.items.where((i) => i.status != ContinuousScoreStatus.pending).toList();
            return ListView(
              key: const Key('student-activities'),
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
              children: [
                Text(
                  tr('Las entregas se registran en clase. "No entregó" cuenta como 0 en la nota.'),
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12),
                ),
                const SizedBox(height: 16),
                if (data.items.isEmpty)
                  AppEmptyState(
                    pose: KunturPose.rest,
                    title: tr('Sin actividades'),
                    message: tr('Aquí aparecerán las tareas que asignen los docentes.'),
                  ),
                if (pending.isNotEmpty) ...[
                  _Section(tr('POR ENTREGAR · {cantidad}', {'cantidad': pending.length})),
                  for (final a in pending) _ActivityCard(activity: a),
                  const SizedBox(height: 8),
                ],
                if (done.isNotEmpty) ...[
                  _Section(tr('REGISTRADAS · {cantidad}', {'cantidad': done.length})),
                  for (final a in done) _ActivityCard(activity: a),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(text, style: Theme.of(context).textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
      );
}

class _ActivityCard extends StatelessWidget {
  const _ActivityCard({required this.activity});

  final StudentActivity activity;

  String _date(DateTime d) {
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    final u = d.toUtc();
    return '${u.day} ${months[u.month - 1]}';
  }

  String _fmt(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(1);

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final a = activity;
    final overdue = a.isOverdue();
    final (String text, Color color, Color soft) = switch (a.status) {
      ContinuousScoreStatus.delivered => (tr('ENTREGÓ'), AppTheme.success, AppTheme.successSoft),
      ContinuousScoreStatus.notDelivered => (tr('NO ENTREGÓ'), AppTheme.danger, AppTheme.dangerSoft),
      ContinuousScoreStatus.exempt => (tr('EXENTO'), AppTheme.slateGray, AppTheme.surfaceTint),
      ContinuousScoreStatus.pending =>
        overdue ? (tr('VENCIDA'), AppTheme.danger, AppTheme.dangerSoft) : (tr('PENDIENTE'), AppTheme.warning, AppTheme.warningSoft),
    };
    return Container(
      key: Key('activity-${a.id}'),
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        border: Border.all(color: AppTheme.lineGray),
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${a.subjectName.toUpperCase()} · ${a.dimension.label}',
                        style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.swissBlue)),
                    const SizedBox(height: 4),
                    Text(a.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14.5)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              StatusPill(text: text, color: color, soft: soft),
            ],
          ),
          if (a.description != null && a.description!.trim().isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(a.description!, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
          ],
          const SizedBox(height: 8),
          Row(
            children: [
              Icon(Icons.event_outlined, size: 14, color: AppTheme.slateGray),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  a.dueDate != null
                      ? tr('Entrega: {fecha}', {'fecha': _date(a.dueDate!)})
                      : (a.activityDate != null ? tr('Fecha: {fecha}', {'fecha': _date(a.activityDate!)}) : ''),
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: overdue ? AppTheme.danger : null),
                ),
              ),
              if (a.status == ContinuousScoreStatus.delivered && a.score != null)
                Text('${_fmt(a.score!)}/${a.maxScore}',
                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w900, color: AppTheme.swissBlue)),
              if (a.status == ContinuousScoreStatus.notDelivered)
                Text('0/${a.maxScore}',
                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w900, color: AppTheme.danger)),
            ],
          ),
          if (a.notes != null && a.notes!.trim().isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(tr('Docente: {comentario}', {'comentario': a.notes}), style: textTheme.bodyLarge?.copyWith(fontSize: 12, fontStyle: FontStyle.italic)),
          ],
        ],
      ),
    );
  }
}
