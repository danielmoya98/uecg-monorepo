/// Evaluación continua (Ley 070) y solicitudes de cambio de nota del docente.
library;

int? _int(dynamic v) => v is num ? v.round() : int.tryParse('${v ?? ''}');
double? _num(dynamic v) => v is num ? v.toDouble() : double.tryParse('${v ?? ''}');

/// Dimensión evaluada en una actividad.
enum AssessmentDimension {
  ser('SER', 'SER', 10),
  saber('SABER', 'SABER', 45),
  hacer('HACER', 'HACER', 40),
  auto('AUTOEVALUACION', 'AUTO', 5);

  const AssessmentDimension(this.apiValue, this.label, this.weight);
  final String apiValue;
  final String label;

  /// Puntos que aporta en la libreta trimestral.
  final int weight;

  static AssessmentDimension fromApi(dynamic v) =>
      AssessmentDimension.values.firstWhere((d) => d.apiValue == '$v', orElse: () => AssessmentDimension.saber);
}

class ContinuousStudent {
  const ContinuousStudent({required this.enrollmentId, required this.studentId, required this.fullName, this.rude});

  final String enrollmentId;
  final String studentId;
  final String fullName;
  final String? rude;

  factory ContinuousStudent.fromJson(Map<String, dynamic> j) => ContinuousStudent(
        enrollmentId: '${j['enrollmentId'] ?? ''}',
        studentId: '${j['studentId'] ?? ''}',
        fullName: '${j['fullName'] ?? 'Estudiante'}',
        rude: j['rude']?.toString(),
      );
}

class ContinuousScore {
  const ContinuousScore({required this.enrollmentId, this.score, this.isExempt = false, this.notes});

  final String enrollmentId;
  final double? score;
  final bool isExempt;
  final String? notes;

  factory ContinuousScore.fromJson(Map<String, dynamic> j) => ContinuousScore(
        enrollmentId: '${j['enrollmentId'] ?? ''}',
        score: _num(j['score']),
        isExempt: j['isExempt'] == true,
        notes: j['notes']?.toString(),
      );
}

class ContinuousItem {
  const ContinuousItem({
    required this.id,
    required this.title,
    required this.dimension,
    required this.maxScore,
    required this.scores,
    this.activityDate,
    this.description,
  });

  final String id;
  final String title;
  final AssessmentDimension dimension;
  final int maxScore;
  final DateTime? activityDate;
  final String? description;
  final List<ContinuousScore> scores;

  ContinuousScore? scoreFor(String enrollmentId) {
    for (final s in scores) {
      if (s.enrollmentId == enrollmentId) return s;
    }
    return null;
  }

  int get gradedCount => scores.where((s) => s.score != null || s.isExempt).length;

  factory ContinuousItem.fromJson(Map<String, dynamic> j) => ContinuousItem(
        id: '${j['id'] ?? ''}',
        title: '${j['title'] ?? 'Actividad'}',
        dimension: AssessmentDimension.fromApi(j['dimension']),
        maxScore: _int(j['maxScore']) ?? 100,
        activityDate: DateTime.tryParse('${j['activityDate'] ?? ''}'),
        description: j['description']?.toString(),
        scores: j['scores'] is List
            ? (j['scores'] as List).whereType<Map>().map((e) => ContinuousScore.fromJson(Map<String, dynamic>.from(e))).toList()
            : const [],
      );
}

/// Actividades del curso en el trimestre, con la lista de estudiantes.
class ContinuousBoard {
  const ContinuousBoard({required this.subjectName, required this.courseTitle, required this.students, required this.items});

  final String subjectName;
  final String courseTitle;
  final List<ContinuousStudent> students;
  final List<ContinuousItem> items;

  List<ContinuousItem> itemsOf(AssessmentDimension d) => items.where((i) => i.dimension == d).toList();

  factory ContinuousBoard.fromJson(Map<String, dynamic> j) {
    final a = j['assignment'] is Map ? Map<String, dynamic>.from(j['assignment'] as Map) : const <String, dynamic>{};
    List<Map<String, dynamic>> list(dynamic v) =>
        v is List ? v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : const [];
    return ContinuousBoard(
      subjectName: '${a['subjectName'] ?? ''}',
      courseTitle: '${a['courseTitle'] ?? ''}',
      students: list(j['students']).map(ContinuousStudent.fromJson).toList(),
      items: list(j['items']).map(ContinuousItem.fromJson).toList(),
    );
  }
}

/// Promedio calculado por dimensión para un estudiante y si ya está en la libreta.
class ContinuousAverage {
  const ContinuousAverage({this.ser, this.saber, this.hacer, this.auto, this.isConsolidated = false});

  final int? ser;
  final int? saber;
  final int? hacer;
  final int? auto;
  final bool isConsolidated;

  int? of(AssessmentDimension d) => switch (d) {
        AssessmentDimension.ser => ser,
        AssessmentDimension.saber => saber,
        AssessmentDimension.hacer => hacer,
        AssessmentDimension.auto => auto,
      };

  int? get total {
    final parts = [ser, saber, hacer, auto].whereType<int>().toList();
    return parts.isEmpty ? null : parts.reduce((a, b) => a + b);
  }

  factory ContinuousAverage.fromJson(Map<String, dynamic> j) => ContinuousAverage(
        ser: _int(j['scoreSer']),
        saber: _int(j['scoreSaber']),
        hacer: _int(j['scoreHacer']),
        auto: _int(j['scoreAuto']),
        isConsolidated: j['isConsolidated'] == true,
      );
}

/// Solicitud de cambio de nota (trimestre cerrado) del docente.
class GradeChangeRequestModel {
  const GradeChangeRequestModel({
    required this.id,
    required this.status,
    required this.reason,
    required this.studentName,
    required this.subjectName,
    required this.courseLabel,
    required this.trimesterName,
    required this.current,
    required this.proposed,
    this.rejectionReason,
    this.resolvedAt,
  });

  final String id;
  final String status; // PENDING | APPROVED | REJECTED
  final String reason;
  final String studentName;
  final String subjectName;
  final String courseLabel;
  final String trimesterName;
  final Map<String, int?> current;
  final Map<String, int?> proposed;
  final String? rejectionReason;
  final DateTime? resolvedAt;

  factory GradeChangeRequestModel.fromJson(Map<String, dynamic> j) {
    Map<String, int?> m(dynamic v) =>
        v is Map ? {for (final e in v.entries) '${e.key}': _int(e.value)} : const <String, int?>{};
    return GradeChangeRequestModel(
      id: '${j['id'] ?? ''}',
      status: '${j['status'] ?? 'PENDING'}',
      reason: '${j['reason'] ?? ''}',
      studentName: '${j['studentName'] ?? 'Estudiante'}',
      subjectName: '${j['subjectName'] ?? ''}',
      courseLabel: '${j['courseLabel'] ?? ''}',
      trimesterName: '${j['trimesterName'] ?? ''}',
      current: m(j['current']),
      proposed: m(j['proposed']),
      rejectionReason: j['rejectionReason']?.toString(),
      resolvedAt: DateTime.tryParse('${j['resolvedAt'] ?? ''}')?.toLocal(),
    );
  }
}
