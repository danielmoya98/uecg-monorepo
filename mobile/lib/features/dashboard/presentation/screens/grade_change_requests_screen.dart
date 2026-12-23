import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/continuous_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/continuous_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

/// Solicitudes de cambio de nota del docente y su resolución por Dirección.
class GradeChangeRequestsScreen extends ConsumerWidget {
  const GradeChangeRequestsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final async = ref.watch(myGradeChangeRequestsProvider);
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text('CAMBIOS DE NOTA', style: textTheme.labelSmall),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () async => ref.invalidate(myGradeChangeRequestsProvider),
        child: async.when(
          loading: () => ListView(padding: const EdgeInsets.all(24), children: const [SkeletonCard(lines: 3)]),
          error: (e, _) => ListView(padding: const EdgeInsets.all(24), children: [
            AppErrorState(message: apiErrorMessage(e, 'No se pudieron cargar tus solicitudes'), onRetry: () => ref.invalidate(myGradeChangeRequestsProvider)),
          ]),
          data: (items) => items.isEmpty
              ? ListView(padding: const EdgeInsets.all(24), children: const [
                  AppEmptyState(
                    pose: KunturPose.point,
                    title: 'Sin solicitudes',
                    message: 'Cuando un trimestre está cerrado, pide el cambio desde la planilla del curso (ícono de lápiz junto al estudiante).',
                  ),
                ])
              : ListView.separated(
                  key: const Key('grade-change-list'),
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
                  itemCount: items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => _RequestCard(item: items[i]),
                ),
        ),
      ),
    );
  }
}

class _RequestCard extends ConsumerWidget {
  const _RequestCard({required this.item});

  final GradeChangeRequestModel item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final (label, color, soft) = switch (item.status) {
      'APPROVED' => ('APROBADA', AppTheme.success, AppTheme.successSoft),
      'REJECTED' => ('RECHAZADA', AppTheme.danger, AppTheme.dangerSoft),
      _ => ('PENDIENTE', AppTheme.warning, AppTheme.warningSoft),
    };
    const keys = [('ser', 'SER'), ('saber', 'SABER'), ('hacer', 'HACER'), ('auto', 'AUTO')];
    final changes = [
      for (final (k, l) in keys)
        if (item.proposed[k] != null) '$l ${item.current[k] ?? '—'} → ${item.proposed[k]}',
    ];
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(border: Border.all(color: AppTheme.lineGray), borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(item.studentName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, fontSize: 14))),
              StatusPill(text: label, color: color, soft: soft),
            ],
          ),
          const SizedBox(height: 4),
          Text('${item.subjectName} · ${item.courseLabel} · ${item.trimesterName.replaceAll('_', ' ')}',
              style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
          const SizedBox(height: 8),
          Text(changes.join('   '), style: textTheme.titleMedium?.copyWith(fontSize: 13, color: AppTheme.swissBlue, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          Text('Motivo: ${item.reason}', style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
          if (item.hasDocument)
            DocumentButton(
              label: 'VER RESPALDO',
              title: 'Respaldo',
              load: () => ref.read(continuousRepositoryProvider).changeRequestDocument(item.id),
            ),
          if (item.rejectionReason != null && item.rejectionReason!.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text('Respuesta de Dirección: ${item.rejectionReason}',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.danger)),
            ),
        ],
      ),
    );
  }
}
