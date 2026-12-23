import 'package:uecg_app/core/i18n/app_language.dart';
export 'student_discipline_model.dart';

/// Hijo vinculado al tutor (`GET /guardians/me`).
class GuardianChildModel {
  final String id;
  final String firstName;
  final String lastName;
  final String course;
  final String? level; // INICIAL | PRIMARIA | SECUNDARIA
  final bool allowsAutonomousDeparture;

  /// Inscrito en la gestión vigente. Si no (egresó o no continuó), solo consulta.
  final bool enrolled;

  /// MASCULINO | FEMENINO (para el avatar).
  final String? gender;

  const GuardianChildModel({
    required this.id,
    required this.firstName,
    required this.lastName,
    required this.course,
    this.level,
    this.allowsAutonomousDeparture = false,
    this.enrolled = true,
    this.gender,
  });

  String get fullName => '$firstName $lastName'.trim();

  String get initials {
    final f = firstName.isNotEmpty ? firstName[0] : '';
    final l = lastName.isNotEmpty ? lastName[0] : '';
    final value = '$f$l'.toUpperCase();
    return value.isEmpty ? 'E' : value;
  }

  /// El retiro autónomo solo aplica a secundaria.
  bool get canToggleAutonomousDeparture => enrolled && level == 'SECUNDARIA';

  GuardianChildModel copyWith({bool? allowsAutonomousDeparture}) => GuardianChildModel(
        id: id,
        firstName: firstName,
        lastName: lastName,
        course: course,
        level: level,
        allowsAutonomousDeparture: allowsAutonomousDeparture ?? this.allowsAutonomousDeparture,
        enrolled: enrolled,
        gender: gender,
      );

  factory GuardianChildModel.fromJson(Map<String, dynamic> json) {
    return GuardianChildModel(
      id: json['id']?.toString() ?? '',
      firstName: json['firstName']?.toString() ?? '',
      lastName: json['lastName']?.toString() ?? '',
      course: json['course']?.toString() ?? 'Sin asignar',
      level: json['level'] as String?,
      allowsAutonomousDeparture: json['allowsAutonomousDeparture'] as bool? ?? false,
      enrolled: json['enrolled'] as bool? ?? true,
      gender: json['gender']?.toString(),
    );
  }
}

/// Perfil del tutor con sus hijos.
class GuardianProfileModel {
  final String firstName;
  final String lastName;
  final List<GuardianChildModel> children;

  /// PADRE | MADRE | TUTOR (para el avatar).
  final String? relationship;

  const GuardianProfileModel({
    required this.firstName,
    required this.lastName,
    required this.children,
    this.relationship,
  });

  String get fullName => '$firstName $lastName'.trim();

  factory GuardianProfileModel.fromJson(Map<String, dynamic> json) {
    final raw = json['students'] is List ? json['students'] as List<dynamic> : const <dynamic>[];
    return GuardianProfileModel(
      firstName: json['firstName']?.toString() ?? '',
      lastName: json['lastName']?.toString() ?? '',
      relationship: json['relationship']?.toString(),
      children: raw
          .whereType<Map>()
          .map((e) => GuardianChildModel.fromJson(Map<String, dynamic>.from(e)))
          .where((c) => c.id.isNotEmpty)
          .toList(),
    );
  }
}

/// Solicitud de justificación enviada por el tutor.
class JustificationRequestModel {
  final String id;
  final DateTime? startDate;
  final DateTime? endDate;
  final String reason;
  final String status; // PENDING | APPROVED | REJECTED

  /// Si el tutor adjuntó el certificado.
  final bool hasDocument;

  const JustificationRequestModel({
    required this.id,
    this.startDate,
    this.endDate,
    required this.reason,
    required this.status,
    this.hasDocument = false,
  });

  String get statusLabel {
    switch (status) {
      case 'APPROVED':
        return tr('APROBADA');
      case 'REJECTED':
        return tr('RECHAZADA');
      default:
        return tr('EN REVISIÓN');
    }
  }

  factory JustificationRequestModel.fromJson(Map<String, dynamic> json) {
    return JustificationRequestModel(
      id: json['id']?.toString() ?? '',
      startDate: DateTime.tryParse(json['startDate']?.toString() ?? ''),
      endDate: DateTime.tryParse(json['endDate']?.toString() ?? ''),
      reason: json['reason']?.toString() ?? '',
      status: json['status']?.toString() ?? 'PENDING',
      hasDocument: json['documentFileId'] != null,
    );
  }
}

/// Feriado o día no lectivo.
class HolidayModel {
  final String id;
  final String name;
  final DateTime date;

  const HolidayModel({required this.id, required this.name, required this.date});

  factory HolidayModel.fromJson(Map<String, dynamic> json) {
    return HolidayModel(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? 'Feriado',
      // `date` llega como fecha (sin hora): se interpreta sin desfase de zona.
      date: _dateOnly(json['date']?.toString()),
    );
  }

  static DateTime _dateOnly(String? raw) {
    final parsed = DateTime.tryParse(raw ?? '');
    if (parsed == null) return DateTime.fromMillisecondsSinceEpoch(0);
    return DateTime(parsed.year, parsed.month, parsed.day);
  }
}

/// Datos públicos de la unidad educativa (`GET /institutions/current`).
class InstitutionContactModel {
  final String name;
  final String? phone;
  final String? email;
  final String? address;

  const InstitutionContactModel({required this.name, this.phone, this.email, this.address});

  bool get hasContact => (phone?.isNotEmpty ?? false) || (email?.isNotEmpty ?? false);

  factory InstitutionContactModel.fromJson(Map<String, dynamic> json) {
    String? clean(dynamic v) {
      final s = v?.toString().trim();
      return (s == null || s.isEmpty) ? null : s;
    }

    return InstitutionContactModel(
      name: clean(json['name']) ?? 'Unidad Educativa',
      phone: clean(json['phone']),
      email: clean(json['email']),
      address: clean(json['address']),
    );
  }
}

/// Aviso semanal con las faltas y notas nuevas de los hijos.
class WeeklyDigestModel {
  const WeeklyDigestModel({
    required this.enabled,
    required this.schoolEnabled,
    required this.weekday,
    required this.time,
  });

  /// Lo que eligió el tutor.
  final bool enabled;

  /// El colegio puede apagarlo para todos.
  final bool schoolEnabled;

  /// 5 viernes, 6 sábado, 0 domingo.
  final int weekday;
  final String time;

  String get schedule => switch (weekday) {
        6 => tr('los sábados a las {hora}', {'hora': time}),
        0 => tr('los domingos a las {hora}', {'hora': time}),
        _ => tr('los viernes a las {hora}', {'hora': time}),
      };

  factory WeeklyDigestModel.fromJson(Map<String, dynamic> json) => WeeklyDigestModel(
        enabled: json['enabled'] == true,
        schoolEnabled: json['schoolEnabled'] == true,
        weekday: (json['weekday'] as num?)?.toInt() ?? 5,
        time: json['time']?.toString() ?? '18:00',
      );
}
