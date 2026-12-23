import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import '../../data/models/agenda_models.dart';
import '../providers/agenda_provider.dart';
import '../screens/agenda_screen.dart';
import '../screens/homework_screen.dart';
import '../utils/date_labels.dart';
import 'attendance_widgets.dart';

/// Lo próximo de la agenda en el inicio del estudiante o del tutor.
class AgendaCard extends ConsumerWidget {
  const AgendaCard({super.key, this.childId, this.childName, this.index = 3});

  final String? childId;
  final String? childName;
  final int index;

  static const _visible = 3;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(agendaProvider(childId));
    return SwissCard(
      index: index,
      label: childName == null ? tr('AGENDA') : tr('AGENDA · {nombre}', {'nombre': childName!.toUpperCase()}),
      icon: Icons.event_note_outlined,
      accent: AppAccent.orange,
      actionText: tr('VER AGENDA COMPLETA'),
      onAction: () => Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => AgendaScreen(childId: childId, childName: childName)),
      ),
      content: state.when(
        loading: () => const SkeletonBox(height: 60),
        error: (error, _) => AppErrorState(
          message: apiErrorMessage(error, tr('No se pudo cargar la agenda.')),
          onRetry: () => ref.invalidate(agendaProvider(childId)),
        ),
        data: (items) => items.isEmpty
            ? EmptyLine(icon: Icons.event_available_outlined, text: tr('No hay exámenes ni tareas anotados.'))
            : Column(
                children: [
                  for (final (i, e) in items.take(_visible).indexed) ...[
                    if (i > 0) const Divider(height: 20),
                    AgendaTile(entry: e, day: dayLabel(e.date), onTap: openHomework(context, e, childId)),
                  ],
                ],
              ),
      ),
    );
  }
}

/// Al tocar una tarea en línea se abre para entregarla o ver cómo va; lo demás no abre nada.
VoidCallback? openHomework(BuildContext context, AgendaEntry entry, String? childId) => entry.submitBy == null
    ? null
    : () => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => HomeworkDetailScreen(id: entry.id, childId: childId)),
        );

/// Una línea de la agenda. [day] solo si el día no está ya en un título.
class AgendaTile extends StatelessWidget {
  const AgendaTile({super.key, required this.entry, this.day, this.showNotes = false, this.trailing, this.onTap});

  final AgendaEntry entry;
  final String? day;
  final bool showNotes;
  final Widget? trailing;
  final VoidCallback? onTap;

  static (IconData, Color) style(AgendaKind kind) => switch (kind) {
        AgendaKind.exam => (Icons.quiz_outlined, AppTheme.danger),
        AgendaKind.task || AgendaKind.activity => (Icons.assignment_outlined, AppTheme.swissBlue),
        AgendaKind.event => (Icons.celebration_outlined, AppTheme.warning),
        AgendaKind.holiday => (Icons.wb_sunny_outlined, AppTheme.success),
      };

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final (icon, color) = style(entry.kind);
    final what = entry.subject == null ? tr(entry.kind.label) : tr('{tipo} de {materia}', {'tipo': tr(entry.kind.label), 'materia': entry.subject});
    final notes = entry.notes?.trim() ?? '';
    final submitBy = entry.submitBy;
    final row = Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 20, color: color),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (day != null)
                Text(day!, style: small?.copyWith(fontWeight: FontWeight.w700, color: AppTheme.inkBlack)),
              Text(entry.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14.5)),
              Text([what, if (entry.time != null) entry.time!].join(' · '), style: small),
              if (submitBy != null) ...[
                Text(tr('Por la app, hasta: {fecha}', {'fecha': dayTimeLabel(submitBy)}), style: small),
                if (onTap != null)
                  Text(
                    entry.submitted ? tr('Entregada') : tr('Sin entregar'),
                    style: small?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: entry.submitted ? AppTheme.success : AppTheme.swissBlue,
                    ),
                  ),
              ],
              if (showNotes && notes.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(notes, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
              ],
            ],
          ),
        ),
        if (trailing != null) trailing! else if (onTap != null) Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
      ],
    );
    return onTap == null ? row : InkWell(onTap: onTap, child: row);
  }
}
