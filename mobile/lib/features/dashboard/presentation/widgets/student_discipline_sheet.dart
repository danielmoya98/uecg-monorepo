import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_state_views.dart';
import '../../../../core/widgets/reveal.dart';
import '../../../../core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import '../../data/models/student_discipline_model.dart';
import '../providers/student_discipline_provider.dart';
import '../utils/time_utils.dart';

Future<void> showStudentDisciplineSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const StudentDisciplineSheet(),
  );
}

/// Conducta del estudiante: kárdex disciplinario (`GET /discipline/my-records`).
class StudentDisciplineSheet extends ConsumerWidget {
  const StudentDisciplineSheet({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(studentDisciplineProvider);

    return DraggableScrollableSheet(
      initialChildSize: 0.75,
      minChildSize: 0.4,
      maxChildSize: 0.95,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: AppTheme.pureWhite,
            borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
          ),
          child: Column(
            children: [
              const SizedBox(height: 10),
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: AppTheme.lineGray,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 18, 24, 12),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(tr('CONDUCTA Y DISCIPLINA'), style: textTheme.labelSmall),
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: RefreshIndicator(
                  color: AppTheme.swissBlue,
                  onRefresh: () => ref.read(studentDisciplineProvider.notifier).refresh(),
                  child: state.when(
                    loading: () => ListView(
                      controller: scrollController,
                      padding: const EdgeInsets.all(24),
                      children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 3)],
                    ),
                    error: (error, _) => ListView(
                      controller: scrollController,
                      padding: const EdgeInsets.all(24),
                      children: [
                        AppErrorState(
                          message: apiErrorMessage(error, tr('No se pudo cargar tu conducta.')),
                          onRetry: () => ref.read(studentDisciplineProvider.notifier).load(),
                        ),
                      ],
                    ),
                    data: (data) => ListView(
                      controller: scrollController,
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(24, 20, 24, 40),
                      children: [
                        if (data.isClean)
                          AppEmptyState(
                            pose: KunturPose.greet,
                            title: tr('Conducta ejemplar'),
                            message: tr('No tienes registros disciplinarios. ¡Sigue así!'),
                          )
                        else ...[
                          Reveal(child: DisciplineSummary(data: data)),
                          const SizedBox(height: 16),
                          for (var i = 0; i < data.records.length; i++)
                            Reveal(index: i + 1, child: DisciplineRecordTile(record: data.records[i])),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

Color _faultColor(String type) {
  switch (type) {
    case 'MUY_GRAVE':
      return AppTheme.danger;
    case 'GRAVE':
      return AppTheme.warning;
    default:
      return AppTheme.swissBlue;
  }
}

Color _faultSoft(String type) {
  switch (type) {
    case 'MUY_GRAVE':
      return AppTheme.dangerSoft;
    case 'GRAVE':
      return AppTheme.warningSoft;
    default:
      return AppTheme.surfaceTint;
  }
}

class DisciplineSummary extends StatelessWidget {
  const DisciplineSummary({super.key, required this.data});

  final StudentDisciplineModel data;

  @override
  Widget build(BuildContext context) {
    Widget cell(String label, int value, Color color) => Expanded(
          child: Column(
            children: [
              Text('$value', style: Theme.of(context).textTheme.displayLarge?.copyWith(fontSize: 24, color: color)),
              const SizedBox(height: 2),
              Text(label, style: Theme.of(context).textTheme.labelSmall?.copyWith(fontSize: 9)),
            ],
          ),
        );

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16),
      decoration: BoxDecoration(
        color: AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Row(
        children: [
          cell(tr('LEVES'), data.leve, AppTheme.swissBlue),
          cell(tr('GRAVES'), data.grave, AppTheme.warning),
          cell(tr('MUY GRAVES'), data.muyGrave, AppTheme.danger),
          cell(tr('SANCIONES\nACTIVAS'), data.activeSanctions, AppTheme.inkBlack),
        ],
      ),
    );
  }
}

class DisciplineRecordTile extends StatelessWidget {
  const DisciplineRecordTile({super.key, required this.record});

  final DisciplineRecordModel record;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final date = record.incidentDate;
    final dateText = date == null
        ? ''
        : '${date.day} ${TimeUtils.shortMonth(date.month)} ${date.year}';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: _faultSoft(record.faultType),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      record.faultLabel.toUpperCase(),
                      style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: _faultColor(record.faultType)),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Text(dateText, style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
            ],
          ),
          const SizedBox(height: 10),
          Text(record.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          if (record.description.trim().isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(record.description, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
          ],
          if (record.sanction != null && record.sanction!.trim().isNotEmpty) ...[
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  record.hasActiveSanction ? Icons.gavel_rounded : Icons.check_circle_outline,
                  size: 16,
                  color: record.hasActiveSanction ? AppTheme.warning : AppTheme.success,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${record.sanctionLabel}: ${record.sanction}',
                    style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
