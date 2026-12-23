import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../providers/offline_provider.dart';
import '../utils/date_labels.dart';

/// Franja de «Sin conexión» con la fecha de la copia que se está viendo.
class OfflineStrip extends ConsumerWidget {
  const OfflineStrip({super.key, this.note});

  /// Lo que cambia para este rol sin conexión.
  final String? note;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final since = ref.watch(offlineDataProvider);
    final offline = since != null || ref.watch(authProvider.select((s) => s.isOffline));
    String two(int n) => n.toString().padLeft(2, '0');
    final text = [
      since == null
          ? tr('Sin conexión.')
          : tr('Sin conexión · última copia: {fecha}, {hora}:{minuto}.', {'fecha': dayLabel(since).toLowerCase(), 'hora': two(since.hour), 'minuto': two(since.minute)}),
      if (note != null) note!,
    ].join(' ');
    return AnimatedSize(
      duration: AppMotion.scaled(context, AppMotion.base),
      curve: AppMotion.enter,
      child: !offline
          ? const SizedBox(width: double.infinity)
          : Container(
              width: double.infinity,
              color: AppTheme.warningSoft,
              padding: const EdgeInsets.only(left: 24, right: 12),
              child: Row(
                children: [
                  Icon(Icons.cloud_off_rounded, size: 16, color: AppTheme.warning),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Text(
                        text,
                        style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.warning),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: tr('Reintentar'),
                    icon: Icon(Icons.refresh_rounded, size: 20, color: AppTheme.warning),
                    onPressed: () => ref.read(offlineDataProvider.notifier).reload(),
                  ),
                ],
              ),
            ),
    );
  }
}
