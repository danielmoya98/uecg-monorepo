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

/// Actividad con entrega (se avisa a los estudiantes) o valoración en clase.
enum ContinuousItemKind {
  activity('ACTIVITY'),
  assessment('ASSESSMENT');

  const ContinuousItemKind(this.apiValue);
  final String apiValue;

  static ContinuousItemKind fromApi(dynamic v) => '$v' == 'ASSESSMENT' ? assessment : activity;
}

/// Estado de un estudiante en una actividad. `pending` = aún sin registrar.
enum ContinuousScoreStatus {
  delivered('DELIVERED'),
  notDelivered('NOT_DELIVERED'),
  exempt('EXEMPT'),
  pending('PENDING');

  const ContinuousScoreStatus(this.apiValue);
  final String apiValue;

  static ContinuousScoreStatus fromApi(dynamic v, {bool isExempt = false}) =>
      ContinuousScoreStatus.values.firstWhere(
        (s) => s.apiValue == '$v',
        orElse: () => isExempt ? exempt : delivered,
      );

  /// Etiqueta según el tipo: una actividad se "entrega"; una valoración se "presenta".
  String label(ContinuousItemKind kind) => switch (this) {
        delivered => kind == ContinuousItemKind.activity ? 'Entregó' : 'Evaluado',
        notDelivered => kind == ContinuousItemKind.activity ? 'No entregó' : 'No se presentó',
        exempt => 'Exento',
        pending => 'Pendiente',
      };
}

class ContinuousStudent {
  const ContinuousStudent({required this.enrollmentId, required this.studentId, required this.fullName, this.rude, this.gender});

  final String enrollmentId;
  final String studentId;
  final String fullName;
  final String? rude;
  final String? gender;

  factory ContinuousStudent.fromJson(Map<String, dynamic> j) => ContinuousStudent(
        enrollmentId: '${j['enrollmentId'] ?? ''}',
        studentId: '${j['studentId'] ?? ''}',
        fullName: '${j['fullName'] ?? 'Estudiante'}',
        rude: j['rude']?.toString(),
        gender: j['gender']?.toString(),
      );
}

class ContinuousScore {
  const ContinuousScore({
    required this.enrollmentId,
    this.status = ContinuousScoreStatus.delivered,
    this.score,
    this.notes,
  });

  final String enrollmentId;
  final ContinuousScoreStatus status;

  /// Solo cuenta cuando [status] es `delivered`.
  final double? score;
  final String? notes;

  bool get isExempt => status == ContinuousScoreStatus.exempt;

  factory ContinuousScore.fromJson(Map<String, dynamic> j) => ContinuousScore(
        enrollmentId: '${j['enrollmentId'] ?? ''}',
        status: ContinuousScoreStatus.fromApi(j['status'], isExempt: j['isExempt'] == true),
        score: _num(j['score']),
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
    this.kind = ContinuousItemKind.activity,
    this.activityDate,
    this.dueDate,
    this.description,
  });

  final String id;
  final String title;
  final AssessmentDimension dimension;
  final ContinuousItemKind kind;
  final int maxScore;
  final DateTime? activityDate;
  final DateTime? dueDate;
  final String? description;
  final List<ContinuousScore> scores;

  int countOf(ContinuousScoreStatus status) => scores.where((s) => s.status == status).length;

  ContinuousScore? scoreFor(String enrollmentId) {
    for (final s in scores) {
      if (s.enrollmentId == enrollmentId) return s;
    }
    return null;
  }

  /// Estudiantes con estado registrado (cualquiera salvo pendiente).
  int get gradedCount => scores.length;

  factory ContinuousItem.fromJson(Map<String, dynamic> j) => ContinuousItem(
        id: '${j['id'] ?? ''}',
        title: '${j['title'] ?? 'Actividad'}',
        dimension: AssessmentDimension.fromApi(j['dimension']),
        kind: ContinuousItemKind.fromApi(j['kind']),
        maxScore: _int(j['maxScore']) ?? 100,
        activityDate: DateTime.tryParse('${j['activityDate'] ?? ''}'),
        dueDate: DateTime.tryParse('${j['dueDate'] ?? ''}'),
        description: j['description']?.toString(),
        scores: j['scores'] is List
            ? (j['scores'] as List).whereType<Map>().map((e) => ContinuousScore.fromJson(Map<String, dynamic>.from(e))).toList()
            : const [],
      );
}

/// Actividades del curso en el trimestre, con la lista de estudiantes.
class ContinuousBoard {
  const ContinuousBoard({
    required this.subjectName,
    required this.courseTitle,
    required this.students,
    required this.items,
    this.gradingMode = 'DIRECT_SHEET',
  });

  final String gradingMode;
  bool get isNotebookMode => gradingMode == 'PEDAGOGICAL_NOTEBOOK';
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
      gradingMode: '${j['gradingMode'] ?? 'DIRECT_SHEET'}',
    );
  }
}

/// Actividad vista por el estudiante o su tutor (`/grades/continuous/my-activities`).
class StudentActivity {
  const StudentActivity({
    required this.id,
    required this.title,
    required this.subjectName,
    required this.dimension,
    required this.status,
    required this.maxScore,
    this.trimesterName,
    this.description,
    this.activityDate,
    this.dueDate,
    this.score,
    this.notes,
  });

  final String id;
  final String title;
  final String subjectName;
  final AssessmentDimension dimension;
  final ContinuousScoreStatus status;
  final int maxScore;
  final String? trimesterName;
  final String? description;
  final DateTime? activityDate;
  final DateTime? dueDate;
  final double? score;
  final String? notes;

  /// Pendiente y con fecha de entrega ya pasada (sin contar hoy).
  bool isOverdue([DateTime? now]) {
    final due = dueDate;
    if (status != ContinuousScoreStatus.pending || due == null) return false;
    final t = now ?? DateTime.now();
    return DateTime.utc(due.year, due.month, due.day).isBefore(DateTime.utc(t.year, t.month, t.day));
  }

  factory StudentActivity.fromJson(Map<String, dynamic> j) => StudentActivity(
        id: '${j['id'] ?? ''}',
        title: '${j['title'] ?? 'Actividad'}',
        subjectName: '${j['subjectName'] ?? ''}',
        dimension: AssessmentDimension.fromApi(j['dimension']),
        status: j['status'] == 'PENDING' || j['status'] == null
            ? ContinuousScoreStatus.pending
            : ContinuousScoreStatus.fromApi(j['status']),
        maxScore: _int(j['maxScore']) ?? 100,
        trimesterName: j['trimesterName']?.toString(),
        description: j['description']?.toString(),
        activityDate: DateTime.tryParse('${j['activityDate'] ?? ''}'),
        dueDate: DateTime.tryParse('${j['dueDate'] ?? ''}'),
        score: _num(j['score']),
        notes: j['notes']?.toString(),
      );
}

/// Respuesta de las actividades del estudiante, con el modo de la gestión.
class StudentActivities {
  const StudentActivities({required this.gradingMode, required this.items});

  final String gradingMode;
  final List<StudentActivity> items;

  bool get isNotebookMode => gradingMode == 'PEDAGOGICAL_NOTEBOOK';

  factory StudentActivities.fromJson(dynamic data) {
    final m = data is Map ? Map<String, dynamic>.from(data) : const <String, dynamic>{};
    final raw = m['items'] is List ? m['items'] as List : const [];
    return StudentActivities(
      gradingMode: '${m['gradingMode'] ?? 'DIRECT_SHEET'}',
      items: raw.whereType<Map>().map((e) => StudentActivity.fromJson(Map<String, dynamic>.from(e))).toList(),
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
    this.hasDocument = false,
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
  final bool hasDocument;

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
      hasDocument: j['documentFileId'] != null,
    );
  }
}
