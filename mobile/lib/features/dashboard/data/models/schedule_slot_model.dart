import 'package:uecg_app/core/i18n/app_language.dart';
class ScheduleSlotModel {
  final String id;
  final int dayOfWeek;
  final String startTime;
  final String endTime;
  final String subjectName;
  final String? teacherName;
  final String? classroomGrade;
  final String? classroomSection;
  final String? physicalSpaceName;
  final bool isBreak;

  /// Suplencia: titular al que cubre quien ve el horario (suplente).
  final String? substituteFor;

  /// Suplencia: docente que dicta esta clase en lugar del titular.
  final String? coveredBy;

  const ScheduleSlotModel({
    required this.id,
    required this.dayOfWeek,
    required this.startTime,
    required this.endTime,
    required this.subjectName,
    this.teacherName,
    this.classroomGrade,
    this.classroomSection,
    this.physicalSpaceName,
    this.isBreak = false,
    this.substituteFor,
    this.coveredBy,
  });

  /// Texto de la etiqueta de suplencia, o `null` si la clase es normal.
  String? get substitutionNote {
    if (substituteFor != null && substituteFor!.isNotEmpty) return tr('Suplencia: cubres a {docente}', {'docente': substituteFor});
    if (coveredBy != null && coveredBy!.isNotEmpty) return tr('Suplencia: la dicta {docente}', {'docente': coveredBy});
    return null;
  }

  String get timeRange => '$startTime - $endTime';

  String get locationName => physicalSpaceName ?? tr('Aula no asignada');

  factory ScheduleSlotModel.fromJson(Map<String, dynamic> json) {
    final period = json['classPeriod'] as Map<String, dynamic>? ?? {};
    final assignment = json['teacherAssignment'] as Map<String, dynamic>? ?? {};
    final subject = assignment['subject'] as Map<String, dynamic>? ?? {};
    final teacher = assignment['teacher'] as Map<String, dynamic>? ?? json['teacher'] as Map<String, dynamic>? ?? {};
    final classroom = json['classroom'] as Map<String, dynamic>? ?? assignment['classroom'] as Map<String, dynamic>? ?? {};
    final space = json['physicalSpace'] as Map<String, dynamic>?;

    return ScheduleSlotModel(
      id: json['id'] as String? ?? '',
      dayOfWeek: json['dayOfWeek'] as int? ?? 1,
      startTime: period['startTime'] as String? ?? json['startTime'] as String? ?? '',
      endTime: period['endTime'] as String? ?? json['endTime'] as String? ?? '',
      subjectName: subject['name'] as String? ?? json['subjectName'] as String? ?? 'Clase',
      teacherName: teacher['fullName'] as String? ?? json['teacherName'] as String?,
      classroomGrade: classroom['grade'] as String? ?? json['classroomGrade'] as String?,
      classroomSection: classroom['section'] as String? ?? json['classroomSection'] as String?,
      physicalSpaceName: space?['name'] as String? ?? json['physicalSpaceName'] as String?,
      isBreak: period['isBreak'] as bool? ?? json['isBreak'] as bool? ?? false,
      substituteFor: (json['substitution'] as Map?)?['originalTeacherName']?.toString() ??
          json['substituteFor']?.toString(),
      coveredBy: (json['coveredBy'] is Map
              ? (json['coveredBy'] as Map)['substituteName']
              : json['coveredBy'])
          ?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'dayOfWeek': dayOfWeek,
      'startTime': startTime,
      'endTime': endTime,
      'subjectName': subjectName,
      'teacherName': teacherName,
      'classroomGrade': classroomGrade,
      'classroomSection': classroomSection,
      'physicalSpaceName': physicalSpaceName,
      'isBreak': isBreak,
      'substituteFor': substituteFor,
      'coveredBy': coveredBy,
    };
  }
}
