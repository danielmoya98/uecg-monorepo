import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../../data/models/survey_model.dart';
import '../providers/surveys_provider.dart';
import '../utils/date_labels.dart';
import 'attendance_widgets.dart';

/// Encuesta del colegio: el tutor elige una opción y la envía una sola vez.
class SurveyCard extends ConsumerStatefulWidget {
  const SurveyCard({super.key, required this.survey});

  final Survey survey;

  @override
  ConsumerState<SurveyCard> createState() => _SurveyCardState();
}

class _SurveyCardState extends ConsumerState<SurveyCard> {
  String? _chosen;
  bool _saving = false;

  Future<void> _send() async {
    final chosen = _chosen;
    if (chosen == null) return;
    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(surveysRepositoryProvider).reply(widget.survey.id, chosen);
      messenger.showSnackBar(SnackBar(content: Text(tr('Gracias, tu respuesta se envió.'))));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, tr('No se pudo enviar tu respuesta.')))));
    } finally {
      // También si falló: pudo cerrarse mientras tanto o haberse enviado sin que llegara la confirmación.
      if (mounted) {
        ref.invalidate(surveysProvider);
        setState(() => _saving = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.survey;
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: s.answered ? AppTheme.lineGray : AppTheme.swissBlue, width: s.answered ? 1 : 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          s.answered
              ? StatusPill(text: tr('RESPONDIDA'), color: AppTheme.success, soft: AppTheme.successSoft)
              : StatusPill(text: tr('SIN RESPONDER'), color: AppTheme.warning, soft: AppTheme.warningSoft),
          const SizedBox(height: 8),
          Text(s.question, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(tr('Hasta: {fecha}', {'fecha': dayLabel(s.closesOn)}), style: small),
          if (s.answered) ...[
            const SizedBox(height: 4),
            Text(tr('Ya respondiste. El colegio no ve qué elegiste.'), style: small),
          ] else ...[
            const SizedBox(height: 10),
            for (final o in s.options) _option(o, textTheme),
            const SizedBox(height: 6),
            Text(tr('Es anónima: el colegio ve cuántos eligieron cada opción, no quién. No podrás cambiarla.'), style: small),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _saving || _chosen == null ? null : _send,
                child: _saving
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(tr('ENVIAR RESPUESTA')),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _option(({String id, String text}) option, TextTheme textTheme) {
    final selected = _chosen == option.id;
    return Semantics(
      button: true,
      inMutuallyExclusiveGroup: true,
      checked: selected,
      child: InkWell(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        onTap: _saving ? null : () => setState(() => _chosen = option.id),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Row(
            children: [
              Icon(
                selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                size: 22,
                color: selected ? AppTheme.swissBlue : AppTheme.slateGray,
              ),
              const SizedBox(width: 10),
              Expanded(child: Text(option.text, style: textTheme.bodyLarge)),
            ],
          ),
        ),
      ),
    );
  }
}
