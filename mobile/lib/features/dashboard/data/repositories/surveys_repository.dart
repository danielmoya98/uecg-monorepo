import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/survey_model.dart';

/// Encuestas del colegio para el tutor.
class SurveysRepository {
  SurveysRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

  Future<List<Survey>> mine() async => Survey.listFrom(unwrapApiData((await _dio.get('/surveys/mine')).data));

  Future<void> reply(String id, String optionId) =>
      _dio.post<Object?>('/surveys/$id/reply', data: {'optionId': optionId});
}
