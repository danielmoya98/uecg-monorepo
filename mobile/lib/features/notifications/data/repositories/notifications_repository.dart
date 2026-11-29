import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/notification_model.dart';

/// Notificaciones del usuario autenticado (`/notifications`).
class NotificationsRepository {
  final Dio _dio;

  NotificationsRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<NotificationsFeed> fetch({int limit = 30}) async {
    try {
      final response =
          await _dio.get('/notifications', queryParameters: {'limit': limit});
      final data = unwrapApiData(response.data);
      return NotificationsFeed.fromJson(Map<String, dynamic>.from(data as Map));
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'Error al obtener las notificaciones'));
    }
  }

  Future<void> markAsRead(String id) async {
    try {
      await _dio.patch('/notifications/$id/read');
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo marcar como leída'));
    }
  }

  Future<void> markAllAsRead() async {
    try {
      await _dio.patch('/notifications/read-all');
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudieron marcar como leídas'));
    }
  }
}
