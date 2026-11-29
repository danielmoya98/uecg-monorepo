/// Notificación del sistema (`GET /notifications`).
class AppNotificationModel {
  final String id;
  final String type; // INFO | SUCCESS | WARNING | CRITICAL | ACTION_REQUIRED
  final String title;
  final String message;
  final String? link;
  final bool read;
  final DateTime? createdAt;

  const AppNotificationModel({
    required this.id,
    required this.type,
    required this.title,
    required this.message,
    this.link,
    required this.read,
    this.createdAt,
  });

  AppNotificationModel copyWith({bool? read}) => AppNotificationModel(
        id: id,
        type: type,
        title: title,
        message: message,
        link: link,
        read: read ?? this.read,
        createdAt: createdAt,
      );

  factory AppNotificationModel.fromJson(Map<String, dynamic> json) {
    return AppNotificationModel(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString() ?? 'INFO',
      title: json['title']?.toString() ?? 'Notificación',
      message: json['message']?.toString() ?? '',
      link: json['link'] as String?,
      read: json['read'] as bool? ?? false,
      createdAt: DateTime.tryParse(json['createdAt']?.toString() ?? '')?.toLocal(),
    );
  }
}

/// Bandeja de notificaciones con su contador de no leídas.
class NotificationsFeed {
  final List<AppNotificationModel> items;
  final int unreadCount;

  const NotificationsFeed({required this.items, required this.unreadCount});

  factory NotificationsFeed.fromJson(Map<String, dynamic> json) {
    final raw = json['notifications'] is List
        ? json['notifications'] as List<dynamic>
        : const <dynamic>[];
    return NotificationsFeed(
      items: raw
          .whereType<Map>()
          .map((e) => AppNotificationModel.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
      unreadCount: (json['unreadCount'] as num?)?.toInt() ?? 0,
    );
  }
}
