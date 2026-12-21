/// Modelos de la planilla de notas trimestrales del docente (Ley 070).
///
/// Dimensiones: SER (0-10), SABER (0-45), HACER (0-40), AUTOEVALUACIÓN (0-5).
enum GradeField { ser, saber, hacer, auto }

extension GradeFieldX on GradeField {
  /// Nombre de la propiedad en la API (`scoreSer`, `scoreSaber`, ...).
  String get apiKey => switch (this) {
        GradeField.ser => 'scoreSer',
        GradeField.saber => 'scoreSaber',
        GradeField.hacer => 'scoreHacer',
        GradeField.auto => 'scoreAuto',
      };

  String get label => switch (this) {
        GradeField.ser => 'SER',
        GradeField.saber => 'SABER',
        GradeField.hacer => 'HACER',
        GradeField.auto => 'AUTO',
      };

  int get max => switch (this) {
        GradeField.ser => 10,
        GradeField.saber => 45,
        GradeField.hacer => 40,
        GradeField.auto => 5,
      };
}

/// Trimestre de la gestión vigente.
class TeacherTrimester {
  final String id;
  final String name;
  final int order;
  final bool isOpen;
  final DateTime? startDate;
  final DateTime? endDate;

  const TeacherTrimester({
    required this.id,
    required this.name,
    required this.order,
    required this.isOpen,
    this.startDate,
    this.endDate,
  });

  String get label => '$order° TRIM.';

  /// Días que faltan para el cierre (null si no hay fecha o ya pasó).
  int? daysUntilEnd([DateTime? now]) {
    final end = endDate;
    if (end == null) return null;
    final today = now ?? DateTime.now();
    final diff = DateTime(end.year, end.month, end.day)
        .difference(DateTime(today.year, today.month, today.day))
        .inDays;
    return diff < 0 ? null : diff;
  }

  factory TeacherTrimester.fromJson(Map<String, dynamic> json) {
    DateTime? date(dynamic raw) {
      final parsed = DateTime.tryParse(raw?.toString() ?? '');
      return parsed == null ? null : DateTime(parsed.year, parsed.month, parsed.day);
    }

    return TeacherTrimester(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      order: (json['order'] as num?)?.toInt() ?? 1,
      isOpen: json['isOpen'] as bool? ?? false,
      startDate: date(json['startDate']),
      endDate: date(json['endDate']),
    );
  }
}

/// Gestión vigente con sus trimestres.
class TeacherAcademicYear {
  final String id;
  final String name;
  final List<TeacherTrimester> trimesters;

  /// `DIRECT_SHEET` (planilla directa) o `PEDAGOGICAL_NOTEBOOK` (se calcula
  /// desde las actividades). Se fija al crear la gestión.
  final String gradingMode;

  const TeacherAcademicYear({
    required this.id,
    required this.name,
    required this.trimesters,
    this.gradingMode = 'DIRECT_SHEET',
  });

  bool get isNotebookMode => gradingMode == 'PEDAGOGICAL_NOTEBOOK';

  /// Trimestre abierto; si ninguno lo está, el último con inicio ya vencido.
  TeacherTrimester? get defaultTrimester {
    if (trimesters.isEmpty) return null;
    final ordered = [...trimesters]..sort((a, b) => a.order.compareTo(b.order));
    for (final t in ordered) {
      if (t.isOpen) return t;
    }
    final now = DateTime.now();
    final started = ordered.where((t) => t.startDate != null && !t.startDate!.isAfter(now)).toList();
    return started.isNotEmpty ? started.last : ordered.first;
  }

  factory TeacherAcademicYear.fromJson(Map<String, dynamic> json) {
    final raw = json['trimesters'] is List ? json['trimesters'] as List : const [];
    final list = raw
        .whereType<Map>()
        .map((e) => TeacherTrimester.fromJson(Map<String, dynamic>.from(e)))
        .toList()
      ..sort((a, b) => a.order.compareTo(b.order));
    return TeacherAcademicYear(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      trimesters: list,
      gradingMode: json['gradingMode']?.toString() ?? 'DIRECT_SHEET',
    );
  }
}

/// Fila de la planilla: un estudiante y sus notas del trimestre.
class GradeSheetRow {
  final String enrollmentId;
  final String fullName;
  final String studentId;
  final Map<GradeField, int?> scores;
  final int? recoveryScore;
  final int? serverFinalScore;
  final String status; // DRAFT | PUBLISHED | LOCKED | (vacío si no hay nota aún)

  /// Id de la nota guardada (necesario para pedir un cambio con trimestre cerrado).
  final String? gradeId;

  /// MASCULINO | FEMENINO (para el avatar).
  final String? gender;

  /// Nota definitiva de los otros trimestres, por orden (null si aún no tiene).
  final Map<int, int?> otherTrimesters;

  const GradeSheetRow({
    required this.enrollmentId,
    required this.fullName,
    required this.scores,
    this.studentId = '',
    this.recoveryScore,
    this.serverFinalScore,
    this.status = '',
    this.gradeId,
    this.gender,
    this.otherTrimesters = const {},
  });

  bool get isLocked => status == 'LOCKED';

  int? scoreOf(GradeField f) => scores[f];

  /// Total parcial sobre 100 (suma de las dimensiones registradas).
  int? get total {
    final values = scores.values.whereType<int>();
    if (values.isEmpty) return null;
    return values.fold<int>(0, (a, b) => a + b);
  }

  /// Nota definitiva: el total o, si no llega a 51, el reforzamiento (máximo 51).
  int? get finalScore {
    final sum = total;
    if (sum == null || sum >= 51 || recoveryScore == null) return sum;
    return recoveryScore! > 51 ? 51 : recoveryScore;
  }

  bool get hasAllScores => GradeField.values.every((f) => scores[f] != null);

  GradeSheetRow withScores(Map<GradeField, int?> edits) => GradeSheetRow(
        enrollmentId: enrollmentId,
        fullName: fullName,
        studentId: studentId,
        scores: {...scores, ...edits},
        recoveryScore: recoveryScore,
        serverFinalScore: serverFinalScore,
        status: status,
        gradeId: gradeId,
        gender: gender,
        otherTrimesters: otherTrimesters,
      );

  factory GradeSheetRow.fromJson(Map<String, dynamic> json) {
    final student = json['student'] is Map ? Map<String, dynamic>.from(json['student'] as Map) : const <String, dynamic>{};
    final grade = json['grade'] is Map ? Map<String, dynamic>.from(json['grade'] as Map) : const <String, dynamic>{};

    int? n(dynamic v) => (v as num?)?.toInt();

    final names = [
      student['lastNamePaterno'],
      student['lastNameMaterno'],
    ].where((e) => e != null && e.toString().trim().isNotEmpty).join(' ');
    final given = student['names']?.toString().trim() ?? '';
    final fullName = names.isEmpty ? given : '$names, $given';

    return GradeSheetRow(
      enrollmentId: json['enrollmentId']?.toString() ?? '',
      fullName: fullName.isEmpty ? 'Estudiante' : fullName,
      studentId: student['id']?.toString() ?? '',
      scores: {
        GradeField.ser: n(grade['scoreSer']),
        GradeField.saber: n(grade['scoreSaber']),
        GradeField.hacer: n(grade['scoreHacer']),
        GradeField.auto: n(grade['scoreAuto']),
      },
      recoveryScore: n(grade['recoveryScore']),
      serverFinalScore: n(grade['finalScore']),
      status: grade['status']?.toString() ?? '',
      gradeId: grade['id']?.toString(),
      gender: student['gender']?.toString(),
      otherTrimesters: {
        if (json['otherTrimesters'] is List)
          for (final t in (json['otherTrimesters'] as List).whereType<Map>())
            if (n(t['order']) != null) n(t['order'])!: n(t['finalScore']),
      },
    );
  }
}

/// Resultado de leer una planilla: filas + si vienen del caché local.
class GradeSheet {
  final List<GradeSheetRow> rows;
  final bool fromCache;

  /// Estudiantes con cambios locales aún no sincronizados.
  final Set<String> pendingEnrollmentIds;

  const GradeSheet({required this.rows, this.fromCache = false, this.pendingEnrollmentIds = const {}});
}

/// Planilla en cola de sincronización.
class PendingGradeSheet {
  final String assignmentId;
  final String trimesterId;
  final bool publish;
  final DateTime queuedAt;

  /// enrollmentId -> { 'scoreSer': 7, ... } (solo campos editados; null = borrar).
  final Map<String, Map<String, int?>> grades;

  /// Último error del servidor, si la sincronización fue rechazada.
  final String? error;

  const PendingGradeSheet({
    required this.assignmentId,
    required this.trimesterId,
    required this.publish,
    required this.queuedAt,
    required this.grades,
    this.error,
  });

  String get key => '$assignmentId|$trimesterId';

  PendingGradeSheet copyWith({
    bool? publish,
    Map<String, Map<String, int?>>? grades,
    String? error,
    bool clearError = false,
  }) =>
      PendingGradeSheet(
        assignmentId: assignmentId,
        trimesterId: trimesterId,
        publish: publish ?? this.publish,
        queuedAt: DateTime.now(),
        grades: grades ?? this.grades,
        error: clearError ? null : (error ?? this.error),
      );

  Map<String, dynamic> toJson() => {
        'assignmentId': assignmentId,
        'trimesterId': trimesterId,
        'publish': publish,
        'queuedAt': queuedAt.toIso8601String(),
        'error': error,
        'grades': grades,
      };

  factory PendingGradeSheet.fromJson(Map<String, dynamic> json) {
    final raw = json['grades'] is Map ? json['grades'] as Map : const {};
    final grades = <String, Map<String, int?>>{};
    raw.forEach((enrollmentId, value) {
      if (value is Map) {
        grades[enrollmentId.toString()] = {
          for (final e in value.entries) e.key.toString(): (e.value as num?)?.toInt(),
        };
      }
    });
    return PendingGradeSheet(
      assignmentId: json['assignmentId']?.toString() ?? '',
      trimesterId: json['trimesterId']?.toString() ?? '',
      publish: json['publish'] as bool? ?? false,
      queuedAt: DateTime.tryParse(json['queuedAt']?.toString() ?? '') ?? DateTime.now(),
      error: json['error']?.toString(),
      grades: grades,
    );
  }
}

/// Resultado de sincronizar la cola.
class GradesSyncResult {
  final int synced;
  final int rejected;
  final bool offline;

  const GradesSyncResult({this.synced = 0, this.rejected = 0, this.offline = false});
}
