import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/student_discipline_sheet.dart';

/// Kárdex disciplinario del hijo (`GET /guardians/students/:id/discipline`).
class ParentDisciplinePanel extends ConsumerWidget {
  const ParentDisciplinePanel({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(childDisciplineProvider(childId));

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async => ref.invalidate(childDisciplineProvider(childId)),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          state.when(
            loading: () => const Column(children: [SkeletonCard(lines: 2), SkeletonCard(lines: 3)]),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, tr('No se pudo cargar la conducta.')),
              onRetry: () => ref.invalidate(childDisciplineProvider(childId)),
            ),
            data: (data) => data.isClean
                ? AppEmptyState(
                    pose: KunturPose.greet,
                    title: tr('Conducta ejemplar'),
                    message: tr('No hay registros disciplinarios.'),
                  )
                : Column(
                    children: [
                      Reveal(child: DisciplineSummary(data: data)),
                      const SizedBox(height: 16),
                      for (var i = 0; i < data.records.length; i++)
                        Reveal(index: i + 1, child: DisciplineRecordTile(record: data.records[i])),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}
