import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../../core/motion/app_motion.dart';
import '../../../../core/theme/app_theme.dart';
import '../providers/notifications_provider.dart';
import 'notifications_sheet.dart';

/// Campana con contador de no leídas conectada a `GET /notifications`.
class NotificationBell extends ConsumerWidget {
  const NotificationBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(
      notificationsProvider.select((state) => state.value?.unreadCount ?? 0),
    );

    return IconButton(
      tooltip: unread > 0
          ? tr('Notificaciones ({cantidad} sin leer)', {'cantidad': unread})
          : tr('Notificaciones'),
      onPressed: () => showNotificationsSheet(context),
      icon: Stack(
        clipBehavior: Clip.none,
        children: [
          Icon(Icons.notifications_none_rounded,
              color: AppTheme.inkBlack, size: 26),
          Positioned(
            right: -4,
            top: -4,
            child: AnimatedScale(
              scale: unread > 0 ? 1 : 0,
              duration: AppMotion.scaled(context, AppMotion.base),
              curve: AppMotion.spring,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                constraints: const BoxConstraints(minWidth: 16),
                decoration: BoxDecoration(
                  color: AppTheme.danger,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppTheme.pureWhite, width: 1.5),
                ),
                child: Text(
                  unread > 9 ? '9+' : '$unread',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: AppTheme.onBlue,
                    fontSize: 9,
                    fontWeight: FontWeight.w800,
                    height: 1.3,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
