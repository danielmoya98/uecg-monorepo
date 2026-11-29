import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import '../../../auth/presentation/providers/current_user_provider.dart';
import '../../data/models/notification_model.dart';
import '../../data/repositories/notifications_repository.dart';

final notificationsRepositoryProvider =
    Provider<NotificationsRepository>((ref) => NotificationsRepository());

class NotificationsNotifier extends StateNotifier<AsyncValue<NotificationsFeed>> {
  final NotificationsRepository _repository;

  NotificationsNotifier(this._repository, {bool autoLoad = true})
      : super(const AsyncValue.loading()) {
    if (autoLoad) refresh();
  }

  Future<void> refresh() async {
    try {
      final feed = await _repository.fetch();
      if (mounted) state = AsyncValue.data(feed);
    } catch (e, stackTrace) {
      // Si ya había datos, se conservan: un fallo de red no borra la bandeja.
      if (mounted && !state.hasValue) state = AsyncValue.error(e, stackTrace);
    }
  }

  /// Marca como leída (optimista) y revierte si la API falla.
  Future<void> markAsRead(String id) async {
    final current = state.value;
    if (current == null) return;
    final target = current.items.where((n) => n.id == id);
    if (target.isEmpty || target.first.read) return;

    state = AsyncValue.data(NotificationsFeed(
      items: [for (final n in current.items) n.id == id ? n.copyWith(read: true) : n],
      unreadCount: (current.unreadCount - 1).clamp(0, 1 << 31).toInt(),
    ));
    try {
      await _repository.markAsRead(id);
    } catch (_) {
      if (mounted) state = AsyncValue.data(current);
    }
  }

  Future<void> markAllAsRead() async {
    final current = state.value;
    if (current == null || current.unreadCount == 0) return;

    state = AsyncValue.data(NotificationsFeed(
      items: [for (final n in current.items) n.copyWith(read: true)],
      unreadCount: 0,
    ));
    try {
      await _repository.markAllAsRead();
    } catch (_) {
      if (mounted) state = AsyncValue.data(current);
    }
  }
}

final notificationsProvider =
    StateNotifierProvider<NotificationsNotifier, AsyncValue<NotificationsFeed>>((ref) {
  final repository = ref.watch(notificationsRepositoryProvider);
  final userId = ref.watch(currentUserIdProvider);
  return NotificationsNotifier(repository, autoLoad: userId != null);
});
