import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../../core/widgets/kuntur.dart';
import '../../../data/models/director_models.dart';
import '../../providers/director_provider.dart';
import '../../screens/advised_course_screen.dart' show AlertPill;
import '../../screens/director_alert_screen.dart';

/// Alertas tempranas de todo el colegio.
class DirectorAlertsView extends ConsumerStatefulWidget {
  const DirectorAlertsView({super.key});

  @override
  ConsumerState<DirectorAlertsView> createState() => _DirectorAlertsViewState();
}

class _DirectorAlertsViewState extends ConsumerState<DirectorAlertsView> {
  bool _attended = false;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(directorAlertsProvider);
    final all = state.value ?? const <DirectorAlert>[];
    final items = all.where((a) => a.alert.attended == _attended).toList();
    final open = all.where((a) => !a.alert.attended).length;

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(directorAlertsProvider);
        try {
          await ref.read(directorAlertsProvider.future);
        } catch (_) {
          // El error se muestra en la lista.
        }
      },
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        itemCount: items.isEmpty ? 2 : items.length + 1,
        itemBuilder: (context, i) {
          if (i == 0) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [
                  for (final (attended, label, count) in [
                    (false, 'POR ATENDER', open),
                    (true, 'ATENDIDAS', all.length - open),
                  ])
                    ChoiceChip(
                      label: Text(state.hasValue ? '$label ($count)' : label),
                      selected: _attended == attended,
                      onSelected: (_) => setState(() => _attended = attended),
                    ),
                ],
              ),
            );
          }
          if (items.isNotEmpty) return _AlertTile(item: items[i - 1]);
          return state.when(
            loading: () => const SkeletonCard(lines: 4),
            error: (e, _) => AppErrorState(
              message: apiErrorMessage(e, 'No se pudieron cargar las alertas'),
              onRetry: () => ref.invalidate(directorAlertsProvider),
            ),
            data: (_) => AppEmptyState(
              pose: KunturPose.rest,
              title: _attended ? 'SIN ALERTAS ATENDIDAS' : 'TODO AL DÍA',
              message: _attended
                  ? 'Aquí verás los estudiantes con una nota de seguimiento.'
                  : 'Ningún estudiante tiene una alerta por atender.',
            ),
          );
        },
      ),
    );
  }
}

class _AlertTile extends StatelessWidget {
  const _AlertTile({required this.item});

  final DirectorAlert item;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => DirectorAlertScreen(initial: item)),
        ),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            border: Border.all(color: AppTheme.lineGray),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(item.fullName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    Text(item.course, style: small),
                    const SizedBox(height: 6),
                    for (final r in item.alert.reasons) Text(r.text, style: small?.copyWith(color: AppTheme.inkBlack)),
                    const SizedBox(height: 8),
                    AlertPill(alert: item.alert),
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
