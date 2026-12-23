import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import '../providers/agenda_provider.dart';
import '../utils/date_labels.dart';
import '../widgets/agenda_card.dart';
import '../widgets/offline_strip.dart';
import 'homework_screen.dart';

/// Toda la agenda, día por día: del estudiante en sesión o de un hijo.
class AgendaScreen extends ConsumerWidget {
  const AgendaScreen({super.key, this.childId, this.childName});

  final String? childId;
  final String? childName;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final provider = agendaProvider(childId);
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text(childName == null ? tr('AGENDA') : tr('AGENDA · {nombre}', {'nombre': childName!.toUpperCase()}), style: textTheme.labelSmall),
        actions: [
          IconButton(
            tooltip: tr('Tareas para entregar por la app'),
            icon: const Icon(Icons.assignment_turned_in_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => HomeworkScreen(childId: childId, childName: childName)),
            ),
          ),
        ],
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: Column(
        children: [
          const OfflineStrip(),
          Expanded(child: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(provider.future),
        child: ref.watch(provider).when(
              loading: () => ListView(
                padding: const EdgeInsets.all(24),
                children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 2)],
              ),
              error: (error, _) => ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(24),
                children: [
                  AppErrorState(
                    message: apiErrorMessage(error, tr('No se pudo cargar la agenda.')),
                    onRetry: () => ref.invalidate(provider),
                  ),
                ],
              ),
              data: (items) => ListView.builder(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
                itemCount: items.isEmpty ? 1 : items.length,
                itemBuilder: (context, i) {
                  if (items.isEmpty) {
                    return AppEmptyState(
                      pose: KunturPose.rest,
                      title: tr('Nada por ahora'),
                      message: tr('Aquí aparecerán los exámenes y tareas que anoten los docentes.'),
                    );
                  }
                  final entry = items[i];
                  final newDay = i == 0 || items[i - 1].date != entry.date;
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (newDay)
                        Padding(
                          padding: const EdgeInsets.only(top: 16, bottom: 8),
                          child: Text(
                            dayLabel(entry.date).toUpperCase(),
                            style: textTheme.labelSmall?.copyWith(color: AppTheme.slateGray),
                          ),
                        ),
                      Container(
                        width: double.infinity,
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                          border: Border.all(color: AppTheme.lineGray),
                        ),
                        child: AgendaTile(entry: entry, showNotes: true, onTap: openHomework(context, entry, childId)),
                      ),
                    ],
                  );
                },
              ),
            ),
      )),
        ],
      ),
    );
  }
}
