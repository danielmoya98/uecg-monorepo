import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import '../../data/models/director_models.dart';
import '../providers/director_provider.dart';
import '../utils/date_labels.dart';
import '../widgets/follow_up_note_form.dart';
import 'advised_course_screen.dart' show AlertPill;
import 'student_observations_screen.dart';

/// Una alerta temprana: por qué está, el seguimiento y la nota de Dirección.
class DirectorAlertScreen extends ConsumerWidget {
  const DirectorAlertScreen({super.key, required this.initial});

  /// Como estaba en la lista; se actualiza al guardar una nota.
  final DirectorAlert initial;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final ink = small?.copyWith(color: AppTheme.inkBlack);
    final item = ref
            .watch(directorAlertsProvider)
            .value
            ?.where((a) => a.enrollmentId == initial.enrollmentId)
            .firstOrNull ??
        initial;

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('ALERTA', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(item.fullName, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
            const SizedBox(height: 4),
            Text(item.course, style: small),
            const SizedBox(height: 16),
            SwissCard(
              label: item.alert.attended ? 'MOTIVOS · ATENDIDA' : 'MOTIVOS',
              icon: Icons.notifications_active_outlined,
              accent: AppAccent.rose,
              trailing: AlertPill(alert: item.alert),
              content: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final (i, r) in item.alert.reasons.indexed) ...[
                    if (i > 0) const SizedBox(height: 10),
                    Text(r.text, style: ink?.copyWith(fontSize: 14, fontWeight: FontWeight.w700)),
                    if (r.details.isNotEmpty) Text(r.details, style: small),
                  ],
                ],
              ),
            ),
            SwissCard(
              label: 'OBSERVACIONES',
              icon: Icons.rate_review_outlined,
              content: SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => openStudentObservations(context, enrollmentId: item.enrollmentId, fullName: item.fullName),
                  child: const Text('VER OBSERVACIONES'),
                ),
              ),
            ),
            SwissCard(
              label: 'SEGUIMIENTO',
              index: 1,
              content: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (item.followUps.isEmpty) Text('Todavía no hay notas.', style: small),
                  for (final f in item.followUps) ...[
                    Text(f.note, style: ink),
                    Text('${f.author} · ${dateLabel(f.date)}', style: small),
                    const SizedBox(height: 12),
                  ],
                  const SizedBox(height: 8),
                  FollowUpNoteForm(
                    label: '¿Qué se hizo?',
                    hint: 'Al guardar, la alerta queda atendida. El asesor del curso puede leer la nota; '
                        'la familia no. No se puede borrar.',
                    onSave: (note) async {
                      await ref.read(directorRepositoryProvider).addFollowUp(item.enrollmentId, note);
                      ref.invalidate(directorAlertsProvider);
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
