/// Boletín anual del estudiante (`GET /annual-closure/my-report` y
/// `GET /annual-closure/student-report/:id`). Se completa con el cierre de gestión.
class AnnualSubjectRow {
  const AnnualSubjectRow({
    required this.subjectName,
    this.t1,
    this.t2,
    this.t3,
    this.annualAverage,
    this.needsDecemberExam = false,
    this.decemberScore,
    this.finalScore,
    this.isApproved,
  });

  final String subjectName;
  final int? t1;
  final int? t2;
  final int? t3;
  final int? annualAverage;
  final bool needsDecemberExam;
  final int? decemberScore;
  final int? finalScore;
  final bool? isApproved;

  factory AnnualSubjectRow.fromJson(Map<String, dynamic> j) {
    int? n(dynamic v) => v is num ? v.round() : int.tryParse('${v ?? ''}');
    return AnnualSubjectRow(
      subjectName: '${j['subjectName'] ?? 'Materia'}',
      t1: n(j['t1']),
      t2: n(j['t2']),
      t3: n(j['t3']),
      annualAverage: n(j['annualAverage']),
      needsDecemberExam: j['needsDecemberExam'] == true,
      decemberScore: n(j['decemberScore']),
      finalScore: n(j['finalScore']),
      isApproved: j['isApproved'] is bool ? j['isApproved'] as bool : null,
    );
  }
}

class AnnualReportModel {
  const AnnualReportModel({
    required this.academicYear,
    required this.classroom,
    required this.subjects,
    this.promotionStatus,
    this.promotionNotes,
    this.overallAverage,
  });

  final String academicYear;
  final String classroom;
  final List<AnnualSubjectRow> subjects;

  /// PROMOVIDO | RETENIDO | EGRESADO | RETIRADO | ABANDONO (null mientras está PENDING).
  final String? promotionStatus;
  final String? promotionNotes;
  final int? overallAverage;

  /// Aún no se ejecutó el cierre anual de la gestión.
  bool get isPending => subjects.isEmpty && promotionStatus == null;

  int get approved => subjects.where((s) => s.isApproved == true).length;
  int get failed => subjects.where((s) => s.isApproved == false).length;
  int get inDecemberExam => subjects.where((s) => s.needsDecemberExam).length;

  factory AnnualReportModel.fromJson(Map<String, dynamic> j) {
    final raw = j['subjects'];
    final status = '${j['promotionStatus'] ?? ''}'.trim();
    final notes = '${j['promotionNotes'] ?? ''}'.trim();
    return AnnualReportModel(
      academicYear: '${j['academicYear'] ?? ''}',
      classroom: '${j['classroom'] ?? ''}',
      promotionStatus: status.isEmpty || status == 'null' || status == 'PENDING' ? null : status,
      promotionNotes: notes.isEmpty || notes == 'null' ? null : notes,
      overallAverage: j['overallAverage'] is num ? (j['overallAverage'] as num).round() : null,
      subjects: raw is List
          ? raw.whereType<Map>().map((e) => AnnualSubjectRow.fromJson(Map<String, dynamic>.from(e))).toList()
          : const [],
    );
  }
}
