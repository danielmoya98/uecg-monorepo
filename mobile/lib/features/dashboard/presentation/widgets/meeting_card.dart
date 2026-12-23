import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../../data/models/parent_meeting_model.dart';
import '../providers/parent_meetings_provider.dart';
import '../utils/date_labels.dart';
import 'attendance_widgets.dart';

/// Reunión de padres: el tutor confirma si asistirá y puede cambiarlo hasta que empiece.
class MeetingCard extends ConsumerStatefulWidget {
  const MeetingCard({super.key, required this.meeting});

  final ParentMeeting meeting;

  @override
  ConsumerState<MeetingCard> createState() => _MeetingCardState();
}

class _MeetingCardState extends ConsumerState<MeetingCard> {
  bool _saving = false;

  Future<void> _reply(bool attending) async {
    var comment = '';
    if (!attending) {
      final reason = await showDialog<String>(context: context, builder: (_) => const _ReasonDialog());
      if (reason == null || !mounted) return;
      comment = reason;
    }
    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(parentMeetingsRepositoryProvider).reply(widget.meeting.id, attending: attending, comment: comment);
      messenger.showSnackBar(
        SnackBar(content: Text(attending ? tr('Confirmaste que asistirás.') : tr('Avisaste que no podrás asistir.'))),
      );
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, tr('No se pudo enviar tu respuesta.')))));
    } finally {
      // También si falló: la reunión pudo cancelarse o empezar mientras tanto.
      if (mounted) {
        ref.invalidate(parentMeetingsProvider);
        setState(() => _saving = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.meeting;
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5);
    final topics = m.topics?.trim() ?? '';
    final (text, color, soft) = switch ((m.cancelled, m.attending)) {
      (true, _) => (tr('CANCELADA'), AppTheme.danger, AppTheme.dangerSoft),
      (_, true) => (tr('ASISTIRÁS'), AppTheme.success, AppTheme.successSoft),
      (_, false) => (tr('NO PODRÁS IR'), AppTheme.slateGray, AppTheme.surfaceTint),
      _ => (tr('SIN RESPONDER'), AppTheme.warning, AppTheme.warningSoft),
    };
    Widget line(IconData icon, String text) => Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, size: 16, color: AppTheme.slateGray),
              const SizedBox(width: 6),
              Expanded(child: Text(text, style: small)),
            ],
          ),
        );

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: m.needsReply ? AppTheme.swissBlue : AppTheme.lineGray, width: m.needsReply ? 1.5 : 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          StatusPill(text: text, color: color, soft: soft),
          const SizedBox(height: 8),
          Text(m.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          if (topics.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(topics, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
          ],
          const SizedBox(height: 6),
          line(Icons.event_outlined, '${dayLabel(m.date)} · ${m.time}'),
          line(Icons.place_outlined, m.place),
          line(Icons.people_outline_rounded, m.wholeSchool ? tr('Todo el colegio') : tr('Por {nombres}', {'nombres': m.children.join(' y ')})),
          if (m.canReply) ...[
            const SizedBox(height: 14),
            if (m.attending != true)
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _saving ? null : () => _reply(true),
                  child: _saving
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : Text(tr('ASISTIRÉ')),
                ),
              ),
            if (m.attending != false)
              SizedBox(
                width: double.infinity,
                child: TextButton(
                  onPressed: _saving ? null : () => _reply(false),
                  child: Text(m.attending == null ? tr('NO PODRÉ IR') : tr('YA NO PODRÉ IR')),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

/// Devuelve el motivo (puede ser vacío), o `null` si se cancela.
class _ReasonDialog extends StatefulWidget {
  const _ReasonDialog();

  @override
  State<_ReasonDialog> createState() => _ReasonDialogState();
}

class _ReasonDialogState extends State<_ReasonDialog> {
  final _reason = TextEditingController();

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: Text(tr('¿No podrás ir?')),
        content: TextField(
          controller: _reason,
          maxLines: 3,
          maxLength: 200,
          decoration: InputDecoration(labelText: tr('Motivo (opcional)')),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: Text(tr('VOLVER'))),
          TextButton(onPressed: () => Navigator.pop(context, _reason.text.trim()), child: Text(tr('AVISAR'))),
        ],
      );
}
