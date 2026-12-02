import '../../../../core/utils/grade_formatter.dart';

/// Suplencia vigente hoy sobre la materia: el suplente carga las notas y el
/// titular solo las ve hasta que termine.
class CourseSubstitution {
  /// true: el usuario cubre la materia de [teacherName]; false: [teacherName] lo cubre.
  final bool iAmSubstitute;
  final String teacherName;
  final DateTime? endDate;

  const CourseSubstitution({required this.iAmSubstitute, required this.teacherName, this.endDate});

  static CourseSubstitution? fromJson(Object? json) {
    if (json is! Map) return null;
    final end = DateTime.tryParse(json['endDate']?.toString() ?? '');
    return CourseSubstitution(
      iAmSubstitute: json['role'] == 'SUBSTITUTE',
      teacherName: json['teacherName']?.toString() ?? '',
      endDate: end == null ? null : DateTime.utc(end.year, end.month, end.day),
    );
  }

  String get _until => endDate == null ? '' : ' hasta el ${endDate!.day}/${endDate!.month}';

  /// Texto corto para la tarjeta del curso.
  String get note => iAmSubstitute ? 'Suplencia: cubres a $teacherName$_until' : 'Te suple $teacherName$_until';

  Map<String, dynamic> toJson() => {
        'role': iAmSubstitute ? 'SUBSTITUTE' : 'COVERED',
        'teacherName': teacherName,
        'endDate': endDate?.toIso8601String(),
      };
}

class TeacherCourseModel {
  final String id;

  /// Curso (aula) de la asignación. Un docente con varias materias en el mismo
  /// curso tiene varias asignaciones con el mismo [classroomId].
  final String classroomId;
  final String grade;
  final String section;
  final String level;
  final String shift;
  final String? subjectName;
  final String? subjectArea;
  final int enrolledCount;
  final int capacity;
  final String? baseRoomName;

  /// Suplencia vigente hoy sobre esta materia, si la hay.
  final CourseSubstitution? substitution;

  /// El titular cubierto por una suplencia solo ve las notas.
  bool get gradesReadOnly => substitution != null && !substitution!.iAmSubstitute;

  const TeacherCourseModel({
    required this.id,
    String? classroomId,
    required this.grade,
    required this.section,
    required this.level,
    required this.shift,
    this.subjectName,
    this.subjectArea,
    this.enrolledCount = 0,
    this.capacity = 35,
    this.baseRoomName,
    this.substitution,
  }) : classroomId = classroomId ?? id;

  String get displayName {
    final formattedGrade = GradeFormatter.format(grade);
    if (subjectName != null && subjectName!.isNotEmpty) {
      return '$subjectName - $formattedGrade "$section"'.toUpperCase();
    }
    return '$formattedGrade "$section" ($level)'.toUpperCase();
  }

  factory TeacherCourseModel.fromJson(Map<String, dynamic> json) {
    // Si viene desde /teacher-assignments
    if (json.containsKey('classroom') && json.containsKey('subject')) {
      final classroom = json['classroom'] as Map<String, dynamic>? ?? {};
      final subject = json['subject'] as Map<String, dynamic>? ?? {};
      final countObj = classroom['_count'] as Map<String, dynamic>? ?? {};

      return TeacherCourseModel(
        id: json['id'] as String? ?? classroom['id'] as String? ?? '',
        classroomId: classroom['id'] as String? ?? json['classroomId'] as String?,
        grade: classroom['grade'] as String? ?? '',
        section: classroom['section'] as String? ?? '',
        level: classroom['level'] as String? ?? '',
        shift: classroom['shift'] as String? ?? '',
        subjectName: subject['name'] as String?,
        subjectArea: subject['area'] as String?,
        enrolledCount: countObj['enrollments'] as int? ?? 0,
        capacity: classroom['capacity'] as int? ?? 35,
        baseRoomName: classroom['baseRoom']?['name'] as String?,
        substitution: CourseSubstitution.fromJson(json['substitution']),
      );
    }

    // Si viene directamente de /classrooms
    final countObj = json['_count'] as Map<String, dynamic>? ?? {};
    return TeacherCourseModel(
      id: json['id'] as String? ?? '',
      grade: json['grade'] as String? ?? '',
      section: json['section'] as String? ?? '',
      level: json['level'] as String? ?? '',
      shift: json['shift'] as String? ?? '',
      enrolledCount: countObj['enrollments'] as int? ?? 0,
      capacity: json['capacity'] as int? ?? 35,
      baseRoomName: json['baseRoom']?['name'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'classroomId': classroomId,
      'grade': grade,
      'section': section,
      'level': level,
      'shift': shift,
      'subjectName': subjectName,
      'subjectArea': subjectArea,
      'enrolledCount': enrolledCount,
      'capacity': capacity,
      'baseRoomName': baseRoomName,
      'substitution': substitution?.toJson(),
    };
  }
}

/// Estudiantes distintos a cargo: cada curso cuenta una sola vez aunque el
/// docente dicte varias materias en él.
int distinctStudentCount(Iterable<TeacherCourseModel> courses) {
  final byClassroom = <String, int>{};
  for (final c in courses) {
    byClassroom[c.classroomId] = c.enrolledCount;
  }
  return byClassroom.values.fold(0, (sum, n) => sum + n);
}
