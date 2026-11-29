import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/features/calendar/data/models/calendar_season_model.dart';

class CalendarRepository {
  final Dio _dio;

  CalendarRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Temporadas vigentes hoy y las que empiezan en los próximos 14 días.
  Future<CurrentSeasons> getCurrentSeasons() async {
    try {
      final response = await _dio.get('/calendar-seasons/current');
      final data = unwrapApiData(response.data);
      return data is Map ? CurrentSeasons.fromJson(Map<String, dynamic>.from(data)) : const CurrentSeasons();
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, 'No se pudo consultar el calendario escolar'));
    }
  }
}
