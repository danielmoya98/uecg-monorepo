import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';

class DeparturesMobileRepository {
  final Dio _dio = ApiClient.dio;

  Future<Map<String, dynamic>> createTemporaryPass({
    required String studentId,
    required String guestNames,
    required String guestLastNamePaterno,
    String? guestLastNameMaterno,
    required String guestCi,
    required String guestPhone,
    required String relationship,
    required DateTime validUntil,
    String? reason,
  }) async {
    try {
      final response = await _dio.post(
        '/departures/temporary-passes',
        data: {
          'studentId': studentId,
          'guestNames': guestNames,
          'guestLastNamePaterno': guestLastNamePaterno,
          'guestLastNameMaterno': guestLastNameMaterno,
          'guestCi': guestCi,
          'guestPhone': guestPhone,
          'relationship': relationship,
          'validUntil': validUntil.toIso8601String(),
          'reason': reason,
        },
      );
      return (response.data['data'] ?? response.data) as Map<String, dynamic>;
    } on DioException catch (e) {
      final msg = e.response?.data?['message'];
      throw Exception(msg?.toString() ?? 'Error al crear el pase temporal');
    }
  }

  Future<List<dynamic>> getMyTemporaryPasses({String? studentId}) async {
    try {
      final response = await _dio.get(
        '/departures/temporary-passes',
        queryParameters: studentId != null ? {'studentId': studentId} : null,
      );
      final data = response.data['data'] ?? response.data;
      return data is List ? data : [];
    } on DioException catch (e) {
      final msg = e.response?.data?['message'];
      throw Exception(msg?.toString() ?? 'Error al obtener pases temporales');
    }
  }

  Future<void> cancelTemporaryPass(String passId) async {
    try {
      await _dio.patch('/departures/temporary-passes/$passId/cancel');
    } on DioException catch (e) {
      final msg = e.response?.data?['message'];
      throw Exception(msg?.toString() ?? 'Error al cancelar el pase');
    }
  }
}
