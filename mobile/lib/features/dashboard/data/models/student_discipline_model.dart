import 'package:uecg_app/core/i18n/app_language.dart';
/// Falta registrada en el kárdex disciplinario del estudiante.
class DisciplineRecordModel {
  final String id;
  final String faultType; // LEVE | GRAVE | MUY_GRAVE
  final String title;
  final String description;
  final String? location;
  final DateTime? incidentDate;
  final String? sanction;
  final String sanctionStatus; // ACTIVE | FULFILLED | ...
  final String? academicYearName;

  const DisciplineRecordModel({
    required this.id,
    required this.faultType,
    required this.title,
    required this.description,
    this.location,
    this.incidentDate,
    this.sanction,
    required this.sanctionStatus,
    this.academicYearName,
  });

  String get faultLabel {
    switch (faultType) {
      case 'LEVE':
        return tr('Leve');
      case 'GRAVE':
        return tr('Grave');
      case 'MUY_GRAVE':
        return tr('Muy grave');
      default:
        return faultType;
    }
  }

  String get sanctionLabel {
    switch (sanctionStatus) {
      case 'FULFILLED':
        return tr('Sanción cumplida');
      case 'CANCELLED':
        return tr('Sanción anulada');
      default:
        return tr('Sanción vigente');
    }
  }

  bool get hasActiveSanction =>
      sanction != null && sanction!.trim().isNotEmpty && sanctionStatus == 'ACTIVE';

  factory DisciplineRecordModel.fromJson(Map<String, dynamic> json) {
    final year = json['academicYear'];
    return DisciplineRecordModel(
      id: json['id']?.toString() ?? '',
      faultType: json['faultType']?.toString() ?? 'LEVE',
      title: json['title']?.toString() ?? 'Registro disciplinario',
      description: json['description']?.toString() ?? '',
      location: json['location'] as String?,
      incidentDate: DateTime.tryParse(json['incidentDate']?.toString() ?? '')?.toLocal(),
      sanction: json['sanction'] as String?,
      sanctionStatus: json['sanctionStatus']?.toString() ?? 'ACTIVE',
      academicYearName: year is Map ? year['name']?.toString() : null,
    );
  }
}

/// Kárdex disciplinario propio (`GET /discipline/my-records`).
class StudentDisciplineModel {
  final int total;
  final int leve;
  final int grave;
  final int muyGrave;
  final int activeSanctions;
  final List<DisciplineRecordModel> records;

  const StudentDisciplineModel({
    required this.total,
    required this.leve,
    required this.grave,
    required this.muyGrave,
    required this.activeSanctions,
    required this.records,
  });

  bool get isClean => total == 0;

  factory StudentDisciplineModel.fromJson(Map<String, dynamic> json) {
    int n(dynamic v) => v is num ? v.toInt() : int.tryParse(v?.toString() ?? '') ?? 0;
    final totals = json['totals'] is Map
        ? Map<String, dynamic>.from(json['totals'] as Map)
        : <String, dynamic>{};
    final raw = json['records'] is List ? json['records'] as List<dynamic> : const <dynamic>[];
    return StudentDisciplineModel(
      total: n(totals['total']),
      leve: n(totals['leve']),
      grave: n(totals['grave']),
      muyGrave: n(totals['muyGrave']),
      activeSanctions: n(totals['activeSanctions']),
      records: raw
          .whereType<Map>()
          .map((e) => DisciplineRecordModel.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
    );
  }
}
