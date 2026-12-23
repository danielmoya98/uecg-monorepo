import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/api_error.dart';
import '../models/director_models.dart';

/// App del director: usa los mismos endpoints que el panel web, con los mismos permisos.
class DirectorRepository {
  final Dio _dio;

  DirectorRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  Future<dynamic> _run(Future<Response<dynamic>> Function() call, String fallback) async {
    try {
      return unwrapApiData((await call()).data);
    } on DioException catch (e) {
      throw Exception(apiErrorMessage(e, fallback));
    }
  }

  Iterable<Map<String, dynamic>> _maps(dynamic data) =>
      (data is List ? data : const []).whereType<Map>().map((e) => Map<String, dynamic>.from(e));

  Future<DirectorSummary> summary() async {
    final data = await _run(() => _dio.get('/dashboard/global'), 'No se pudo cargar el resumen del día');
    return DirectorSummary.fromJson(data is Map ? Map<String, dynamic>.from(data) : const {});
  }

  /// Pendientes, de la más antigua a la más reciente.
  Future<List<PendingRequest>> pending(RequestKind kind) async {
    final data = await _run(
      () => switch (kind) {
        RequestKind.gradeChange => _dio.get('/grades/change-requests/pending'),
        RequestKind.extension => _dio.get('/grades/extension-requests', queryParameters: {'status': 'PENDING'}),
        RequestKind.justification => _dio.get('/attendance/justifications/pending'),
      },
      'No se pudieron cargar las solicitudes',
    );
    final list = _maps(data).map((e) => PendingRequest.fromJson(kind, e)).toList();
    final epoch = DateTime(0);
    return list..sort((a, b) => (a.createdAt ?? epoch).compareTo(b.createdAt ?? epoch));
  }

  /// Certificado de una justificación o respaldo de un cambio de nota.
  Future<Uint8List> document(PendingRequest r) => fetchDocument(
        _dio,
        r.kind == RequestKind.gradeChange
            ? '/grades/change-requests/${r.id}/document'
            : '/attendance/justifications/${r.id}/document',
      );

  /// [note] es el motivo del rechazo; [until], el plazo que se concede en una prórroga.
  Future<void> resolve(PendingRequest r, {required bool approve, String note = '', DateTime? until}) {
    return _run(
      () => switch (r.kind) {
        RequestKind.gradeChange => _dio.patch('/grades/change-requests/${r.id}/resolve', data: {
            'status': approve ? 'APPROVED' : 'REJECTED',
            if (!approve) 'rejectionReason': note.trim(),
          }),
        RequestKind.extension => approve
            ? _dio.patch('/grades/extension-requests/${r.id}/approve',
                data: {'expiresAt': until!.toUtc().toIso8601String()})
            : _dio.patch('/grades/extension-requests/${r.id}/reject', data: {'note': note.trim()}),
        RequestKind.justification =>
          _dio.patch('/attendance/justifications/${r.id}/review', data: {'approve': approve}),
      },
      'No se pudo resolver la solicitud',
    );
  }

  Future<List<DirectorAlert>> alerts() async {
    final data = await _run(() => _dio.get('/early-alerts'), 'No se pudieron cargar las alertas');
    return _maps(data is Map ? data['alerts'] : null).map(DirectorAlert.fromJson).toList();
  }

  Future<void> addFollowUp(String enrollmentId, String note) => _run(
        () => _dio.post('/early-alerts/$enrollmentId/follow-ups', data: {'note': note.trim()}),
        'No se pudo guardar la nota',
      );
}
