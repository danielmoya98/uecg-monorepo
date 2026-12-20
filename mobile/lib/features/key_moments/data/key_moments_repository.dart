import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';

/// Un logro para celebrar a pantalla completa. Los textos ya vienen listos de la API.
class KeyMoment {
  const KeyMoment({
    required this.key,
    required this.graduate,
    required this.kicker,
    required this.title,
    required this.message,
    required this.stats,
    this.reportYearId,
    this.reportStudentId,
  });

  final String key;

  /// Con birrete: pasó de curso, egresó o se cerró la gestión.
  final bool graduate;
  final String kicker;
  final String title;
  final String message;
  final List<({String label, String value})> stats;

  /// Boletín anual que se puede abrir desde la celebración (`null` si no corresponde).
  final String? reportYearId;

  /// Hijo del tutor; `null` para el propio estudiante.
  final String? reportStudentId;

  factory KeyMoment.fromJson(Map<String, dynamic> json) {
    final report = json['report'] as Map?;
    return KeyMoment(
      key: json['key'] as String,
      graduate: json['pose'] == 'GRADUATE',
      kicker: json['kicker']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      message: json['message']?.toString() ?? '',
      stats: [
        for (final s in (json['stats'] as List? ?? const []).whereType<Map>())
          (label: '${s['label']}', value: '${s['value']}'),
      ],
      reportYearId: report?['academicYearId'] as String?,
      reportStudentId: report?['studentId'] as String?,
    );
  }
}

class KeyMomentsRepository {
  KeyMomentsRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  final Dio _dio;

  /// Celebrar es un extra: sin conexión o con la API antigua no se muestra nada ni se avisa.
  Future<List<KeyMoment>> pending() async {
    try {
      final data = unwrapApiData((await _dio.get('/key-moments')).data);
      return [
        for (final m in (data is List ? data : const []).whereType<Map>())
          KeyMoment.fromJson(Map<String, dynamic>.from(m)),
      ];
    } catch (_) {
      return const [];
    }
  }

  /// Si falla, el momento se mostrará otra vez la próxima vez que se abra la app.
  Future<void> markSeen(String key) async {
    try {
      await _dio.post('/key-moments/seen', data: {'key': key});
    } on DioException catch (_) {}
  }
}

final keyMomentsRepositoryProvider = Provider<KeyMomentsRepository>((ref) => KeyMomentsRepository());
