import 'package:uecg_app/core/i18n/app_language.dart';
class TrimesterInfo {
  final String id;
  final String name;
  final int order;
  final bool isOpen;

  const TrimesterInfo({
    required this.id,
    required this.name,
    required this.order,
    required this.isOpen,
  });

  String get displayName {
    switch (name) {
      case 'PRIMER_TRIMESTRE':
        return tr('1er Trimestre');
      case 'SEGUNDO_TRIMESTRE':
        return tr('2do Trimestre');
      case 'TERCER_TRIMESTRE':
        return tr('3er Trimestre');
      default:
        return name.replaceAll('_', ' ');
    }
  }

  String get statusLabel {
    if (isOpen) return tr('ABIERTO');
    return tr('CERRADO');
  }

  factory TrimesterInfo.fromJson(Map<String, dynamic> json) {
    return TrimesterInfo(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      order: json['order'] as int? ?? 1,
      isOpen: json['isOpen'] as bool? ?? false,
    );
  }
}

class TrimesterScore {
  final int? scoreSer;
  final int? scoreSaber;
  final int? scoreHacer;
  final int? scoreAuto;
  final int? totalScore;
  final int? recoveryScore;
  final int? finalScore;

  const TrimesterScore({
    this.scoreSer,
    this.scoreSaber,
    this.scoreHacer,
    this.scoreAuto,
    this.totalScore,
    this.recoveryScore,
    this.finalScore,
  });

  bool get hasScores =>
      scoreSer != null || scoreSaber != null || scoreHacer != null || scoreAuto != null;

  factory TrimesterScore.fromJson(Map<String, dynamic> json) {
    return TrimesterScore(
      scoreSer: json['scoreSer'] as int?,
      scoreSaber: json['scoreSaber'] as int?,
      scoreHacer: json['scoreHacer'] as int?,
      scoreAuto: json['scoreAuto'] as int?,
      totalScore: json['totalScore'] as int?,
      recoveryScore: json['recoveryScore'] as int?,
      finalScore: json['finalScore'] as int?,
    );
  }
}

class AnnualSubjectSummaryModel {
  final int? t1FinalScore;
  final int? t2FinalScore;
  final int? t3FinalScore;
  final int? annualAverage;
  final bool needsDecemberExam;
  final int? decemberExamScore;
  final int? finalAnnualScore;
  final bool? isApproved;

  const AnnualSubjectSummaryModel({
    this.t1FinalScore,
    this.t2FinalScore,
    this.t3FinalScore,
    this.annualAverage,
    this.needsDecemberExam = false,
    this.decemberExamScore,
    this.finalAnnualScore,
    this.isApproved,
  });

  factory AnnualSubjectSummaryModel.fromJson(Map<String, dynamic> json) {
    return AnnualSubjectSummaryModel(
      t1FinalScore: json['t1FinalScore'] as int?,
      t2FinalScore: json['t2FinalScore'] as int?,
      t3FinalScore: json['t3FinalScore'] as int?,
      annualAverage: json['annualAverage'] as int?,
      needsDecemberExam: json['needsDecemberExam'] as bool? ?? false,
      decemberExamScore: json['decemberExamScore'] as int?,
      finalAnnualScore: json['finalAnnualScore'] as int?,
      isApproved: json['isApproved'] as bool?,
    );
  }
}

class SubjectGradesModel {
  final String assignmentId;
  final String subjectId;
  final String subjectName;
  final String? area;
  final String teacherName;
  final Map<String, TrimesterScore> trimesterGrades;
  final AnnualSubjectSummaryModel? annualSummary;

  const SubjectGradesModel({
    required this.assignmentId,
    required this.subjectId,
    required this.subjectName,
    this.area,
    required this.teacherName,
    required this.trimesterGrades,
    this.annualSummary,
  });

  factory SubjectGradesModel.fromJson(Map<String, dynamic> json) {
    final rawGrades = json['trimesterGrades'] as Map<String, dynamic>? ?? {};
    final Map<String, TrimesterScore> mapped = {};

    rawGrades.forEach((trimesterId, val) {
      if (val is Map<String, dynamic>) {
        mapped[trimesterId] = TrimesterScore.fromJson(val);
      }
    });

    final rawAnnual = json['annualSummary'] as Map<String, dynamic>?;

    return SubjectGradesModel(
      assignmentId: json['assignmentId'] as String? ?? '',
      subjectId: json['subjectId'] as String? ?? '',
      subjectName: json['subjectName'] as String? ?? 'Materia',
      area: json['area'] as String?,
      teacherName: json['teacherName'] as String? ?? 'Profesor',
      trimesterGrades: mapped,
      annualSummary: rawAnnual != null ? AnnualSubjectSummaryModel.fromJson(rawAnnual) : null,
    );
  }
}

class GradesReportModel {
  final String academicYearName;
  final String studentFullName;
  final String classroomLabel;
  final String? promotionStatus;
  final String? promotionNotes;
  final List<TrimesterInfo> trimesters;
  final List<SubjectGradesModel> subjects;

  const GradesReportModel({
    required this.academicYearName,
    required this.studentFullName,
    required this.classroomLabel,
    this.promotionStatus,
    this.promotionNotes,
    required this.trimesters,
    required this.subjects,
  });

  bool get hasAnnualSummaries =>
      subjects.any((s) => s.annualSummary != null);

  String get promotionBadgeText {
    switch (promotionStatus) {
      case 'PROMOVIDO':
        return tr('PROMOVIDO AL SIGUIENTE CURSO');
      case 'RETENIDO':
        return tr('RETENIDO (REFORZAMIENTO REQUERIDO)');
      case 'EGRESADO':
        return tr('BACHILLER EGRESADO');
      case 'RETIRADO':
        return tr('RETIRADO');
      case 'ABANDONO':
        return tr('ABANDONO');
      default:
        return tr('EN EVALUACIÓN ANUAL');
    }
  }

  factory GradesReportModel.fromJson(Map<String, dynamic> json) {
    final year = json['academicYear'] as Map<String, dynamic>? ?? {};
    final student = json['student'] as Map<String, dynamic>? ?? {};
    final classroom = json['classroom'] as Map<String, dynamic>? ?? {};

    final rawTrimesters = json['trimesters'] as List<dynamic>? ?? [];
    final trimesters = rawTrimesters
        .map((t) => TrimesterInfo.fromJson(t as Map<String, dynamic>))
        .toList();

    final rawSubjects = json['subjects'] as List<dynamic>? ?? [];
    final subjects = rawSubjects
        .map((s) => SubjectGradesModel.fromJson(s as Map<String, dynamic>))
        .toList();

    final studentFullName =
        '${student['lastNamePaterno'] ?? ''} ${student['lastNameMaterno'] ?? ''} ${student['names'] ?? ''}'
            .trim();

    final classroomLabel =
        '${classroom['grade'] ?? ''} "${classroom['section'] ?? ''}" - ${classroom['level'] ?? ''}';

    return GradesReportModel(
      academicYearName: year['name'] as String? ?? (year['year']?.toString() ?? ''),
      studentFullName: studentFullName.isNotEmpty ? studentFullName : 'Estudiante',
      classroomLabel: classroomLabel,
      promotionStatus: json['promotionStatus'] as String?,
      promotionNotes: json['promotionNotes'] as String?,
      trimesters: trimesters,
      subjects: subjects,
    );
  }
}
