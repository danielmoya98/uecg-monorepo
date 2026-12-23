import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_state_views.dart';
import '../../../../core/widgets/reveal.dart';
import '../../../../core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import '../../data/models/notification_model.dart';
import '../providers/notifications_provider.dart';

Future<void> showNotificationsSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const NotificationsSheet(),
  );
}

class NotificationsSheet extends ConsumerStatefulWidget {
  const NotificationsSheet({super.key});

  @override
  ConsumerState<NotificationsSheet> createState() => _NotificationsSheetState();
}

class _NotificationsSheetState extends ConsumerState<NotificationsSheet> {
  @override
  void initState() {
    super.initState();
    // Al abrir, se sincroniza con la API.
    Future.microtask(() => ref.read(notificationsProvider.notifier).refresh());
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(notificationsProvider);
    final unread = state.value?.unreadCount ?? 0;

    return DraggableScrollableSheet(
      initialChildSize: 0.7,
      minChildSize: 0.4,
      maxChildSize: 0.92,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: AppTheme.pureWhite,
            borderRadius: BorderRadius.vertical(
              top: Radius.circular(AppTheme.radiusLg),
            ),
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
                padding: const EdgeInsets.fromLTRB(24, 18, 12, 8),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(tr('NOTIFICACIONES'), style: textTheme.labelSmall),
                    ),
                    if (unread > 0)
                      TextButton(
                        onPressed: () {
                          HapticFeedback.selectionClick();
                          ref.read(notificationsProvider.notifier).markAllAsRead();
                        },
                        child: Text(
                          tr('MARCAR TODAS'),
                          style: textTheme.labelSmall?.copyWith(fontSize: 10),
                        ),
                      ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: state.when(
                  loading: () => ListView(
                    padding: const EdgeInsets.all(24),
                    children: const [
                      SkeletonCard(lines: 2),
                      SkeletonCard(lines: 2),
                      SkeletonCard(lines: 2),
                    ],
                  ),
                  error: (error, _) => ListView(
                    padding: const EdgeInsets.all(24),
                    children: [
                      AppErrorState(
                        message: apiErrorMessage(error),
                        onRetry: () =>
                            ref.read(notificationsProvider.notifier).refresh(),
                      ),
                    ],
                  ),
                  data: (feed) {
                    if (feed.items.isEmpty) {
                      return ListView(
                        padding: const EdgeInsets.all(24),
                        children: [
                          AppEmptyState(
                            pose: KunturPose.rest,
                            title: tr('SIN NOTIFICACIONES'),
                            message:
                                tr('Aquí aparecerán los avisos del colegio sobre tus notas, asistencia y comunicados.'),
                          ),
                        ],
                      );
                    }
                    return RefreshIndicator(
                      color: AppTheme.swissBlue,
                      onRefresh: () =>
                          ref.read(notificationsProvider.notifier).refresh(),
                      child: ListView.separated(
                        controller: scrollController,
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        itemCount: feed.items.length,
                        separatorBuilder: (_, __) =>
                            const Divider(height: 1, indent: 24, endIndent: 24),
                        itemBuilder: (context, index) => Reveal(
                          index: index.clamp(0, 6).toInt(),
                          child: _NotificationTile(item: feed.items[index]),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _NotificationTile extends ConsumerWidget {
  const _NotificationTile({required this.item});

  final AppNotificationModel item;

  ({IconData icon, Color color, Color soft}) get _style {
    switch (item.type) {
      case 'SUCCESS':
        return (
          icon: Icons.check_circle_outline,
          color: AppTheme.success,
          soft: AppTheme.successSoft
        );
      case 'WARNING':
        return (
          icon: Icons.warning_amber_rounded,
          color: AppTheme.warning,
          soft: AppTheme.warningSoft
        );
      case 'CRITICAL':
        return (
          icon: Icons.error_outline,
          color: AppTheme.danger,
          soft: AppTheme.dangerSoft
        );
      case 'ACTION_REQUIRED':
        return (
          icon: Icons.bolt_rounded,
          color: AppTheme.swissBlue,
          soft: AppTheme.surfaceTint
        );
      default:
        return (
          icon: Icons.info_outline,
          color: AppTheme.swissBlue,
          soft: AppTheme.surfaceTint
        );
    }
  }

  static String _relativeTime(DateTime? date) {
    if (date == null) return '';
    final diff = DateTime.now().difference(date);
    if (diff.inMinutes < 1) return tr('Ahora');
    if (diff.inMinutes < 60) return tr('Hace {minutos} min', {'minutos': diff.inMinutes});
    if (diff.inHours < 24) return tr('Hace {horas} h', {'horas': diff.inHours});
    if (diff.inDays < 7) return tr('Hace {dias} d', {'dias': diff.inDays});
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final style = _style;

    return InkWell(
      onTap: () => ref.read(notificationsProvider.notifier).markAsRead(item.id),
      child: Container(
        color: item.read ? Colors.transparent : AppTheme.surfaceTint.withValues(alpha: 0.6),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: style.soft,
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              ),
              child: Icon(style.icon, color: style.color, size: 22),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          item.title,
                          style: textTheme.titleMedium?.copyWith(
                            fontSize: 15,
                            fontWeight:
                                item.read ? FontWeight.w600 : FontWeight.w800,
                          ),
                        ),
                      ),
                      if (!item.read)
                        Container(
                          width: 8,
                          height: 8,
                          margin: const EdgeInsets.only(left: 8),
                          decoration: BoxDecoration(
                            color: AppTheme.swissBlue,
                            shape: BoxShape.circle,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    item.message,
                    style: textTheme.bodyLarge?.copyWith(fontSize: 13.5, height: 1.4),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _relativeTime(item.createdAt),
                    style: textTheme.bodyLarge?.copyWith(
                      fontSize: 11,
                      color: AppTheme.slateGray.withValues(alpha: 0.8),
                    ),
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
