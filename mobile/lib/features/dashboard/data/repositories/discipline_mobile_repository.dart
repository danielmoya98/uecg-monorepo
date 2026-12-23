import 'package:uecg_app/core/i18n/app_language.dart';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import '../../../../core/documents/document_viewer.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_error.dart';

class ParentCitationModel {
  final String id;
  final String serialNumber;
  final String studentId;
  final String studentName;
  final String studentRude;
  final String reason;
  final String detailedReason;
  final String title;
  final String scheduledAt;
  final String location;
  final String status;
  final String? confirmedAt;
  final String? parentNotes;
  final String? meetingMinutes;
  final String? issuedByName;

  /// Si Dirección o Regencia adjuntó un documento.
  final bool hasDocument;

  ParentCitationModel({
    required this.id,
    required this.serialNumber,
    required this.studentId,
    required this.studentName,
    required this.studentRude,
    required this.reason,
    required this.detailedReason,
    this.title = '',
    required this.scheduledAt,
    required this.location,
    required this.status,
    this.confirmedAt,
    this.parentNotes,
    this.meetingMinutes,
    this.issuedByName,
    this.hasDocument = false,
  });

  factory ParentCitationModel.fromJson(Map<String, dynamic> json) {
    final student = json['student'] as Map<String, dynamic>?;
    final sName = student != null
        ? [student['names'] ?? student['firstName'], student['lastNamePaterno'] ?? student['lastName']]
            .where((e) => e != null && e.toString().trim().isNotEmpty)
            .join(' ')
        : '';
    final issuedBy = json['issuedBy'] as Map<String, dynamic>?;

    return ParentCitationModel(
      id: json['id']?.toString() ?? '',
      serialNumber: (json['citationNumber'] ?? json['serialNumber'])?.toString() ?? '',
      studentId: json['studentId']?.toString() ?? '',
      studentName: sName.isEmpty ? 'Estudiante' : sName,
      studentRude: student?['rudeCode']?.toString() ?? '',
      reason: json['reason']?.toString() ?? 'DISCIPLINARY',
      detailedReason:
          (json['description'] ?? json['detailedReason'])?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      scheduledAt: (json['scheduledDate'] ?? json['scheduledAt'])?.toString() ?? '',
      location: json['location']?.toString() ?? 'Regencia / Inspectoría General',
      status: json['status']?.toString() ?? 'PENDING',
      confirmedAt: (json['parentConfirmedAt'] ?? json['confirmedAt'])?.toString(),
      parentNotes: (json['parentResponseNotes'] ?? json['parentNotes'])?.toString(),
      meetingMinutes: (json['attendanceMinutes'] ?? json['meetingMinutes'])?.toString(),
      issuedByName: issuedBy?['fullName']?.toString(),
      hasDocument: json['documentFileId'] != null,
    );
  }
}

class DisciplineMobileRepository {
  final Dio _dio;

  DisciplineMobileRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Obtiene las citaciones dirigidas al tutor autenticado
  Future<List<ParentCitationModel>> getMyCitations() async {
    try {
      final response = await _dio.get('/discipline/citations/my-citations');
      final data = response.data;
      final list = data is List
          ? data
          : (data is Map && data.containsKey('data') ? data['data'] as List : []);

      return list
          .map((item) =>
              ParentCitationModel.fromJson(item as Map<String, dynamic>))
          .toList();
    } on DioException catch (e) {
      final message =
          apiErrorMessage(e, tr('Error al obtener citaciones'));
      throw Exception(message);
    } catch (e) {
      throw Exception('${tr('Error al cargar citaciones')}: $e');
    }
  }

  Future<Uint8List> citationDocument(String id) => fetchDocument(_dio, '/discipline/citations/$id/document');

  /// Acusa recibo y confirma asistencia a la citación
  Future<ParentCitationModel> confirmCitation(
    String citationId, {
    String? notes,
  }) async {
    try {
      final response = await _dio.patch(
        '/discipline/citations/$citationId/confirm',
        data: {if (notes != null && notes.isNotEmpty) 'responseNotes': notes},
      );
      final data = response.data;
      final map = data is Map<String, dynamic> && data.containsKey('data')
          ? data['data'] as Map<String, dynamic>
          : data as Map<String, dynamic>;

      return ParentCitationModel.fromJson(map);
    } on DioException catch (e) {
      final message = apiErrorMessage(e, tr('Error al confirmar asistencia a la citación'));
      throw Exception(message);
    } catch (e) {
      throw Exception('${tr('Error al confirmar citación')}: $e');
    }
  }
}

extension ParentCitationX on ParentCitationModel {
  DateTime? get scheduledDateTime => DateTime.tryParse(scheduledAt)?.toLocal();

  /// Citación que requiere acción del tutor.
  bool get needsConfirmation => status == 'PENDING' || status == 'NOTIFIED';

  String get statusLabel {
    switch (status) {
      case 'CONFIRMED_BY_PARENT':
        return 'CONFIRMADA';
      case 'ATTENDED':
        return 'ATENDIDA';
      case 'UNATTENDED':
        return 'NO ASISTIÓ';
      case 'CANCELLED':
        return 'CANCELADA';
      default:
        return 'PENDIENTE';
    }
  }
}
