import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../data/models/director_models.dart';
import '../../providers/director_provider.dart';
import '../../utils/date_labels.dart';
import '../../widgets/resolve_request_sheet.dart';

/// Solicitudes que Dirección aprueba o rechaza.
class DirectorRequestsView extends ConsumerWidget {
  const DirectorRequestsView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final kind = ref.watch(selectedRequestKindProvider);
    final provider = pendingRequestsProvider(kind);
    final state = ref.watch(provider);
    // Un error al actualizar se muestra: no se ofrecen respuestas sobre una lista vieja.
    final items = state.hasError ? const <PendingRequest>[] : state.value ?? const <PendingRequest>[];

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(provider);
        try {
          await ref.read(provider.future);
        } catch (_) {
          // El error se muestra en la lista.
        }
      },
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        itemCount: items.isEmpty ? 2 : items.length + 1,
        itemBuilder: (context, i) {
          if (i == 0) return _KindChips(selected: kind);
          if (items.isNotEmpty) return _RequestCard(key: ValueKey(items[i - 1].id), request: items[i - 1]);
          return state.when(
            loading: () => const SkeletonCard(lines: 4),
            error: (e, _) => AppErrorState(
              message: apiErrorMessage(e, 'No se pudieron cargar las solicitudes'),
              onRetry: () => ref.invalidate(provider),
            ),
            data: (_) => const AppEmptyState(
              icon: Icons.check_circle_outline_rounded,
              title: 'TODO AL DÍA',
              message: 'No hay solicitudes de este tipo por responder.',
            ),
          );
        },
      ),
    );
  }
}

class _KindChips extends ConsumerWidget {
  const _KindChips({required this.selected});

  final RequestKind selected;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Wrap(
        spacing: 8,
        runSpacing: 4,
        children: [
          for (final kind in RequestKind.values)
            ChoiceChip(
              label: Text(switch (ref.watch(pendingRequestsProvider(kind)).value?.length) {
                final count? => '${kind.label} ($count)',
                null => kind.label,
              }),
              selected: kind == selected,
              onSelected: (_) => ref.read(selectedRequestKindProvider.notifier).set(kind),
            ),
        ],
      ),
    );
  }
}

class _RequestCard extends ConsumerWidget {
  const _RequestCard({super.key, required this.request});

  final PendingRequest request;

  Future<void> _resolve(BuildContext context, WidgetRef ref, {required bool approve}) async {
    final messenger = ScaffoldMessenger.of(context);
    final done = await showResolveRequestSheet(context, request, approve: approve);
    if (!done) return;
    messenger.showSnackBar(SnackBar(
      // Breve: en celulares chicos tapa los botones de la siguiente solicitud.
      duration: const Duration(seconds: 2),
      content: Text(approve ? 'Solicitud aprobada.' : 'Solicitud rechazada.'),
    ));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final body = textTheme.bodyLarge?.copyWith(fontSize: 14, color: AppTheme.inkBlack);
    final strong = body?.copyWith(fontWeight: FontWeight.w700);
    final r = request;

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(r.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 2),
          Text(r.subtitle, style: small),
          const SizedBox(height: 12),
          switch (r.kind) {
            RequestKind.gradeChange => _GradeChanges(request: r),
            RequestKind.extension => Text(
                r.until == null ? 'No indicó hasta cuándo.' : 'Pide plazo hasta el ${momentLabel(r.until)}',
                style: strong,
              ),
            RequestKind.justification => Text(
                r.start == r.end ? dateLabel(r.start) : '${dateLabel(r.start)} al ${dateLabel(r.end)}',
                style: strong,
              ),
          },
          const SizedBox(height: 10),
          Text('«${r.reason}»', style: body),
          if (r.hasDocument)
            TextButton.icon(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () => showDocument(
                context,
                title: 'Certificado',
                load: () => ref.read(directorRepositoryProvider).justificationDocument(r.id),
              ),
              icon: const Icon(Icons.description_outlined, size: 18),
              label: const Text('VER CERTIFICADO'),
            ),
          const SizedBox(height: 6),
          Text(
            [
              if (r.requester.isNotEmpty) r.requester,
              if (r.createdAt != null) 'enviada el ${momentLabel(r.createdAt)}',
            ].join(' · '),
            style: small,
          ),
          const SizedBox(height: 14),
          // Con letra grande los botones pasan a dos filas en vez de cortarse.
          SizedBox(
            width: double.infinity,
            child: OverflowBar(
              spacing: 10,
              overflowSpacing: 8,
              alignment: MainAxisAlignment.end,
              overflowAlignment: OverflowBarAlignment.end,
              children: [
                OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppTheme.danger,
                    side: BorderSide(color: AppTheme.danger),
                  ),
                  onPressed: () => _resolve(context, ref, approve: false),
                  child: const Text('RECHAZAR'),
                ),
                FilledButton(
                  onPressed: () => _resolve(context, ref, approve: true),
                  child: const Text('APROBAR'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Antes y después de cada nota que cambia.
class _GradeChanges extends StatelessWidget {
  const _GradeChanges({required this.request});

  final PendingRequest request;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: AppTheme.surfaceTint, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Column(
        children: [
          for (final c in request.changes) ...[_row(context, c.label, c.from, c.to), const SizedBox(height: 6)],
          _row(context, 'NOTA FINAL', request.finalFrom, request.finalTo, isFinal: true),
        ],
      ),
    );
  }

  Widget _row(BuildContext context, String label, int? from, int? to, {bool isFinal = false}) {
    final textTheme = Theme.of(context).textTheme;
    final number = textTheme.titleMedium?.copyWith(fontWeight: isFinal ? FontWeight.w800 : FontWeight.w600);
    final failing = isFinal && to != null && to < 51;
    return MergeSemantics(
      child: Row(
        children: [
          Expanded(
            child: Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 10.5, color: AppTheme.slateGray)),
          ),
          Text(
            from?.toString() ?? '—',
            semanticsLabel: 'de ${from ?? 'sin nota'}',
            style: number?.copyWith(color: AppTheme.slateGray),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Icon(Icons.arrow_forward_rounded, size: 15, color: AppTheme.slateGray),
          ),
          Text(
            to?.toString() ?? '—',
            semanticsLabel: 'a ${to ?? 'sin nota'}',
            style: number?.copyWith(color: failing ? AppTheme.danger : AppTheme.inkBlack),
          ),
        ],
      ),
    );
  }
}
