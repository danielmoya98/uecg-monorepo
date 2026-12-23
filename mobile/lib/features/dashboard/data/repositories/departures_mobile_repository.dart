import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_error.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

class DeparturesMobileRepository {
  DeparturesMobileRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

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
      // La API recibe un único nombre completo; teléfono y motivo viajan en `notes`.
      final fullName = [guestNames, guestLastNamePaterno, guestLastNameMaterno]
          .where((p) => p != null && p.trim().isNotEmpty)
          .map((p) => p!.trim())
          .join(' ');
      final noteParts = <String>[
        if (guestPhone.trim().isNotEmpty) 'Tel: ${guestPhone.trim()}',
        if (reason != null && reason.trim().isNotEmpty) 'Motivo: ${reason.trim()}',
      ];
      var notes = noteParts.join(' | ');
      if (notes.length > 300) notes = notes.substring(0, 300);

      // Mediodía local (en UTC) para que la fecha no se corra de día al convertirla.
      final now = DateTime.now();
      final validDate = DateTime(now.year, now.month, now.day, 12).toUtc();

      final response = await _dio.post(
        '/departures/temporary-passes',
        data: {
          'studentId': studentId,
          'authorizedPersonName': fullName,
          'authorizedPersonCi': guestCi.trim(),
          'relationship': relationship,
          'validDate': validDate.toIso8601String(),
          'validUntil': validUntil.toUtc().toIso8601String(),
          if (notes.isNotEmpty) 'notes': notes,
        },
      );
      return (response.data['data'] ?? response.data) as Map<String, dynamic>;
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, tr('Error al crear el pase temporal')));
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
      throw Exception(apiErrorMessage(e, tr('Error al obtener pases temporales')));
    }
  }

  Future<void> cancelTemporaryPass(String passId) async {
    try {
      await _dio.patch('/departures/temporary-passes/$passId/cancel');
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, tr('Error al cancelar el pase')));
    }
  }
}
