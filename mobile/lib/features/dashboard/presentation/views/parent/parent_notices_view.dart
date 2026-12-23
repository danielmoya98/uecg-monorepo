import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/discipline_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/parent_meetings_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/surveys_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/meeting_card.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/survey_card.dart';
import 'package:uecg_app/features/notifications/data/models/notification_model.dart';
import 'package:uecg_app/features/notifications/presentation/providers/notifications_provider.dart';
import 'package:uecg_app/features/notifications/presentation/widgets/notifications_sheet.dart';

/// Avisos: encuestas (solo si hay), reuniones de padres y citaciones de Regencia (con confirmación), y notificaciones recientes.
class ParentNoticesView extends ConsumerWidget {
  const ParentNoticesView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final citations = ref.watch(parentCitationsProvider);
    final notifications = ref.watch(notificationsProvider);
    final meetings = ref.watch(parentMeetingsProvider);
    final surveys = ref.watch(surveysProvider);

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(parentCitationsProvider);
        ref.invalidate(parentMeetingsProvider);
        ref.invalidate(surveysProvider);
        await ref.read(notificationsProvider.notifier).refresh();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          // Son esporádicas: sin encuestas abiertas, la sección no ocupa lugar.
          if (surveys.hasError && !surveys.hasValue) ...[
            AppErrorState(
              message: apiErrorMessage(surveys.error!, tr('No se pudieron cargar las encuestas.')),
              onRetry: () => ref.invalidate(surveysProvider),
            ),
            const SizedBox(height: 24),
          ] else if (surveys.value?.isNotEmpty ?? false) ...[
            Text(tr('ENCUESTAS'), style: textTheme.labelSmall),
            const SizedBox(height: 12),
            for (final s in surveys.value!) SurveyCard(key: ValueKey(s.id), survey: s),
            const SizedBox(height: 12),
          ],
          Text(tr('REUNIONES DE PADRES'), style: textTheme.labelSmall),
          const SizedBox(height: 12),
          meetings.when(
            loading: () => const SkeletonCard(lines: 3),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, tr('No se pudieron cargar las reuniones.')),
              onRetry: () => ref.invalidate(parentMeetingsProvider),
            ),
            data: (items) => items.isEmpty
                ? EmptyLine(icon: Icons.groups_outlined, text: tr('No hay reuniones próximas.'))
                : Column(
                    children: [
                      for (final (i, m) in items.indexed)
                        Reveal(key: ValueKey(m.id), index: i.clamp(0, 8).toInt(), child: MeetingCard(meeting: m)),
                    ],
                  ),
          ),
          const SizedBox(height: 24),
          Text(tr('CITACIONES'), style: textTheme.labelSmall),
          const SizedBox(height: 12),
          citations.when(
            loading: () => const SkeletonCard(lines: 3),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, tr('No se pudieron cargar las citaciones.')),
              onRetry: () => ref.invalidate(parentCitationsProvider),
            ),
            data: (items) => items.isEmpty
                ? EmptyLine(
                    icon: Icons.mark_email_read_outlined,
                    text: tr('No tienes citaciones de Regencia.'),
                  )
                : Column(
                    children: [
                      for (var i = 0; i < items.length; i++)
                        Reveal(index: i.clamp(0, 8).toInt(), child: CitationCard(citation: items[i])),
                    ],
                  ),
          ),
          const SizedBox(height: 24),
          Row(
            children: [
              Expanded(child: Text(tr('NOTIFICACIONES'), style: textTheme.labelSmall)),
              TextButton(
                onPressed: () => showNotificationsSheet(context),
                child: Text(tr('VER TODAS'), style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          notifications.when(
            loading: () => const SkeletonCard(lines: 2),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, tr('No se pudieron cargar las notificaciones.')),
              onRetry: () => ref.read(notificationsProvider.notifier).refresh(),
            ),
            data: (feed) => feed.items.isEmpty
                ? EmptyLine(icon: Icons.notifications_none_rounded, text: tr('No tienes notificaciones.'))
                : Column(
                    children: [
                      for (final item in feed.items.take(5)) _NoticeTile(item: item),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

/// Tarjeta de una citación con acción de confirmar asistencia.
class CitationCard extends ConsumerStatefulWidget {
  const CitationCard({super.key, required this.citation});

  final ParentCitationModel citation;

  @override
  ConsumerState<CitationCard> createState() => _CitationCardState();
}

class _CitationCardState extends ConsumerState<CitationCard> {
  bool _saving = false;

  Future<void> _confirm() async {
    // El diálogo es dueño de su controlador: se libera cuando el campo ya salió
    // de pantalla (liberarlo aquí, mientras anima el cierre, rompe el árbol).
    final notes = await showDialog<String>(
      context: context,
      builder: (_) => const _ConfirmCitationDialog(),
    );
    if (notes == null || !mounted) return;

    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(disciplineMobileRepositoryProvider).confirmCitation(widget.citation.id, notes: notes);
      ref.invalidate(parentCitationsProvider);
      messenger.showSnackBar(SnackBar(content: Text(tr('Asistencia confirmada.'))));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, tr('No se pudo confirmar.')))));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.citation;
    final textTheme = Theme.of(context).textTheme;
    final date = c.scheduledDateTime;
    final dateText = date == null
        ? ''
        : '${date.day} ${TimeUtils.shortMonth(date.month)} ${date.year} · ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
    final (color, soft) = switch (c.status) {
      'CONFIRMED_BY_PARENT' || 'ATTENDED' => (AppTheme.success, AppTheme.successSoft),
      'UNATTENDED' || 'CANCELLED' => (AppTheme.danger, AppTheme.dangerSoft),
      _ => (AppTheme.warning, AppTheme.warningSoft),
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: c.needsConfirmation ? AppTheme.swissBlue : AppTheme.lineGray, width: c.needsConfirmation ? 1.5 : 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text('N° ${c.serialNumber}', style: textTheme.labelSmall?.copyWith(fontSize: 10))),
              StatusPill(text: c.statusLabel, color: color, soft: soft),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            c.title.isNotEmpty ? c.title : tr('Citación de Regencia'),
            style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 2),
          Text(tr('Estudiante: {nombre}', {'nombre': c.studentName}), style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
          if (c.detailedReason.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(c.detailedReason, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
          ],
          const SizedBox(height: 10),
          Row(
            children: [
              Icon(Icons.event_outlined, size: 16, color: AppTheme.slateGray),
              const SizedBox(width: 6),
              Expanded(child: Text(dateText, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5))),
            ],
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              Icon(Icons.place_outlined, size: 16, color: AppTheme.slateGray),
              const SizedBox(width: 6),
              Expanded(child: Text(c.location, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5))),
            ],
          ),
          if (c.hasDocument)
            DocumentButton(
              label: tr('VER DOCUMENTO'),
              title: tr('Documento de la citación'),
              load: () => ref.read(disciplineMobileRepositoryProvider).citationDocument(c.id),
            ),
          if (c.needsConfirmation) ...[
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _saving ? null : _confirm,
                child: _saving
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(tr('CONFIRMAR ASISTENCIA')),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Diálogo para confirmar asistencia a una citación. Devuelve el comentario
/// (puede ser vacío) al confirmar, o `null` si se cancela.
class _ConfirmCitationDialog extends StatefulWidget {
  const _ConfirmCitationDialog();

  @override
  State<_ConfirmCitationDialog> createState() => _ConfirmCitationDialogState();
}

class _ConfirmCitationDialogState extends State<_ConfirmCitationDialog> {
  final _notes = TextEditingController();

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      title: Text(tr('Confirmar asistencia')),
      content: TextField(
        controller: _notes,
        maxLines: 3,
        decoration: InputDecoration(labelText: tr('Comentario (opcional)')),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: Text(tr('CANCELAR'))),
        TextButton(onPressed: () => Navigator.pop(context, _notes.text.trim()), child: Text(tr('CONFIRMAR'))),
      ],
    );
  }
}

class _NoticeTile extends ConsumerWidget {
  const _NoticeTile({required this.item});

  final AppNotificationModel item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    return InkWell(
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      onTap: () => ref.read(notificationsProvider.notifier).markAsRead(item.id),
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: item.read ? AppTheme.pureWhite : AppTheme.surfaceTint,
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          border: Border.all(color: AppTheme.lineGray),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (!item.read)
              Container(
                width: 8,
                height: 8,
                margin: const EdgeInsets.only(top: 6, right: 10),
                decoration: BoxDecoration(color: AppTheme.swissBlue, shape: BoxShape.circle),
              ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14)),
                  const SizedBox(height: 2),
                  Text(item.message, maxLines: 3, overflow: TextOverflow.ellipsis,
                      style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
