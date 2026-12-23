import 'package:dio/dio.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/parent_meeting_model.dart';

/// Reuniones de padres del tutor.
class ParentMeetingsRepository {
  ParentMeetingsRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

  Future<List<ParentMeeting>> mine() async =>
      ParentMeeting.listFrom(unwrapApiData((await _dio.get('/parent-meetings/mine')).data));

  Future<void> reply(String id, {required bool attending, String comment = ''}) => _dio.patch<Object?>(
        '/parent-meetings/$id/reply',
        data: {'attending': attending, if (comment.isNotEmpty) 'comment': comment},
      );
}
