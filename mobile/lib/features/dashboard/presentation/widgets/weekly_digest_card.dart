import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import '../providers/guardian_providers.dart';

/// Interruptor del resumen semanal en el perfil del tutor. No aparece si el
/// colegio lo tiene apagado o si no se pudo consultar.
class WeeklyDigestCard extends ConsumerStatefulWidget {
  const WeeklyDigestCard({super.key});

  @override
  ConsumerState<WeeklyDigestCard> createState() => _WeeklyDigestCardState();
}

class _WeeklyDigestCardState extends ConsumerState<WeeklyDigestCard> {
  bool _saving = false;

  Future<void> _change(bool enabled) async {
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _saving = true);
    try {
      await ref.read(guardianRepositoryProvider).setWeeklyDigest(enabled);
      if (!mounted) return;
      ref.invalidate(weeklyDigestProvider);
      await ref.read(weeklyDigestProvider.future);
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final digest = ref.watch(weeklyDigestProvider).value;
    if (digest == null || !digest.schoolEnabled) return const SizedBox.shrink();
    final textTheme = Theme.of(context).textTheme;

    return SwissCard(
      label: tr('AVISOS'),
      content: MergeSemantics(
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(tr('Resumen semanal'), style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 3),
                  Text(
                    tr('Faltas y notas nuevas de tus hijos, {horario}.', {'horario': digest.schedule}),
                    style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Switch(
              value: digest.enabled,
              activeThumbColor: AppTheme.swissBlue,
              onChanged: _saving ? null : _change,
            ),
          ],
        ),
      ),
    );
  }
}
