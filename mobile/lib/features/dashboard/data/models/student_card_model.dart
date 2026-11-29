/// Carnet digital del estudiante (`GET /identity/my-card`).
class StudentCardModel {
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

  bool get hasQr => isActive && token != null && token!.isNotEmpty;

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
    return StudentCardModel(
      isActive: json['isActive'] as bool? ?? false,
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
