import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';

class ParentCitationModel {
  final String id;
  final String serialNumber;
  final String studentId;
  final String studentName;
  final String studentRude;
  final String reason;
  final String detailedReason;
  final String scheduledAt;
  final String location;
  final String status;
  final String? confirmedAt;
  final String? parentNotes;
  final String? meetingMinutes;

  ParentCitationModel({
    required this.id,
    required this.serialNumber,
    required this.studentId,
    required this.studentName,
    required this.studentRude,
    required this.reason,
    required this.detailedReason,
    required this.scheduledAt,
    required this.location,
    required this.status,
    this.confirmedAt,
    this.parentNotes,
    this.meetingMinutes,
  });

  factory ParentCitationModel.fromJson(Map<String, dynamic> json) {
    final student = json['student'] as Map<String, dynamic>?;
    final sName = student != null
        ? '${student['firstName'] ?? ''} ${student['lastName'] ?? ''}'.trim()
        : 'Estudiante';
    final sRude = student?['rudeCode']?.toString() ?? '';

    return ParentCitationModel(
      id: json['id']?.toString() ?? '',
      serialNumber: json['serialNumber']?.toString() ?? '',
      studentId: json['studentId']?.toString() ?? '',
      studentName: sName,
      studentRude: sRude,
      reason: json['reason']?.toString() ?? 'DISCIPLINARY_FAULT',
      detailedReason: json['detailedReason']?.toString() ?? '',
      scheduledAt: json['scheduledAt']?.toString() ?? '',
      location: json['location']?.toString() ?? 'Dirección / Regencia',
      status: json['status']?.toString() ?? 'PENDING',
      confirmedAt: json['confirmedAt']?.toString(),
      parentNotes: json['parentNotes']?.toString(),
      meetingMinutes: json['meetingMinutes']?.toString(),
    );
  }
}

class DisciplineMobileRepository {
  final Dio _dio;

  DisciplineMobileRepository({Dio? dio}) : _dio = dio ?? ApiClient.dio;

  /// Obtiene las citaciones dirigidas al tutor autenticado
  Future<List<ParentCitationModel>> getMyCitations() async {
    try {
      final response = await _dio.get('/discipline/citations/my');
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
          e.response?.data?['message'] ?? 'Error al obtener citaciones';
      throw Exception(message);
    } catch (e) {
      throw Exception('Error al cargar citaciones: $e');
    }
  }

  /// Acusa recibo y confirma asistencia a la citación
  Future<ParentCitationModel> confirmCitation(
    String citationId, {
    String? notes,
  }) async {
    try {
      final response = await _dio.patch(
        '/discipline/citations/$citationId/confirm',
        data: {if (notes != null && notes.isNotEmpty) 'notes': notes},
      );
      final data = response.data;
      final map = data is Map<String, dynamic> && data.containsKey('data')
          ? data['data'] as Map<String, dynamic>
          : data as Map<String, dynamic>;

      return ParentCitationModel.fromJson(map);
    } on DioException catch (e) {
      final message = e.response?.data?['message'] ??
          'Error al confirmar asistencia a la citación';
      throw Exception(message);
    } catch (e) {
      throw Exception('Error al confirmar citación: $e');
    }
  }
}
