/// Carnet digital del estudiante (`GET /identity/my-card`).
class StudentCardModel {
  /// ACTIVE · REVOKED (anulado/repuesto) · NOT_ISSUED · NOT_ENROLLED (sin inscripción vigente).
  final String status;
  final bool isActive;
  final String? token; // token firmado para dibujar el QR
  final String fullName;
  final String? rudeCode;
  final String? grade;
  final String? section;
  final String? level;
  final String? shift;
  final String? academicYearName;

  const StudentCardModel({
    this.status = 'ACTIVE',
    required this.isActive,
    this.token,
    required this.fullName,
    this.rudeCode,
    this.grade,
    this.section,
    this.level,
    this.shift,
    this.academicYearName,
  });

  bool get hasQr => status == 'ACTIVE' && isActive && token != null && token!.isNotEmpty;

  bool get isRevoked => status == 'REVOKED';

  /// Explica por qué no hay QR (o cómo usarlo) sin términos técnicos.
  String get statusMessage {
    if (hasQr) return 'Presenta este código en el acceso del colegio. Es personal e intransferible.';
    switch (status) {
      case 'REVOKED':
        return 'Tu carnet fue anulado (por pérdida, reposición o a pedido de Dirección). '
            'Si te entregaron uno nuevo, desliza hacia abajo para actualizar; si no, acércate a Dirección.';
      case 'NOT_ENROLLED':
        return 'No tienes una inscripción vigente en esta gestión, por eso tu carnet no está habilitado. '
            'Consulta en Dirección.';
      default:
        return 'Tu carnet digital aún no está activado. Solicítalo en Dirección.';
    }
  }

  static const _grades = {
    'PRIMERO': '1°',
    'SEGUNDO': '2°',
    'TERCERO': '3°',
    'CUARTO': '4°',
    'QUINTO': '5°',
    'SEXTO': '6°',
  };

  static const _shifts = {
    'MANANA': 'Mañana',
    'TARDE': 'Tarde',
    'NOCHE': 'Noche',
  };

  String get classroomLabel {
    if (grade == null) return '';
    final g = _grades[grade] ?? grade!;
    final l = level == null ? '' : ' ${level![0]}${level!.substring(1).toLowerCase()}';
    final s = (section ?? '').isEmpty ? '' : ' "$section"';
    return '$g$s$l';
  }

  String get shiftLabel => _shifts[shift] ?? (shift ?? '');

  factory StudentCardModel.fromJson(Map<String, dynamic> json) {
    final student = json['student'] is Map
        ? Map<String, dynamic>.from(json['student'] as Map)
        : <String, dynamic>{};
    final classroom = json['classroom'] is Map
        ? Map<String, dynamic>.from(json['classroom'] as Map)
        : <String, dynamic>{};
    final year = json['academicYear'] is Map
        ? Map<String, dynamic>.from(json['academicYear'] as Map)
        : <String, dynamic>{};
    final isActive = json['isActive'] as bool? ?? false;
    return StudentCardModel(
      status: json['status'] as String? ?? (isActive ? 'ACTIVE' : 'NOT_ISSUED'),
      isActive: isActive,
      token: json['token'] as String?,
      fullName: student['fullName']?.toString() ?? 'Estudiante',
      rudeCode: student['rudeCode'] as String?,
      grade: classroom['grade'] as String?,
      section: classroom['section'] as String?,
      level: classroom['level'] as String?,
      shift: classroom['shift'] as String?,
      academicYearName: year['name']?.toString(),
    );
  }
}
