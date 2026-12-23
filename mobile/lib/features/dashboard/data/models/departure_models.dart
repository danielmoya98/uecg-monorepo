/// Modelos del módulo de portería (`/departures/*`).
library;

Map<String, dynamic> _map(dynamic v) => v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};
List<Map<String, dynamic>> _list(dynamic v) =>
    v is List ? v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : const [];
String _str(dynamic v, [String fallback = '']) => v == null ? fallback : v.toString();
String? _strOrNull(dynamic v) {
  final s = v?.toString().trim();
  return (s == null || s.isEmpty) ? null : s;
}
DateTime? _date(dynamic v) => v == null ? null : DateTime.tryParse(v.toString())?.toLocal();
int _int(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;

/// Tipo de salida registrada en portería.
enum DepartureType {
  tutorPickup('TUTOR_PICKUP', 'Retiro por tutor'),
  temporaryPass('TEMPORARY_PASS', 'Pase temporal'),
  autonomous('AUTONOMOUS', 'Retiro autónomo');

  const DepartureType(this.apiValue, this.label);
  final String apiValue;
  final String label;

  static DepartureType fromApi(dynamic value) =>
      DepartureType.values.firstWhere((t) => t.apiValue == value?.toString(), orElse: () => DepartureType.tutorPickup);
}

/// Qué se sabe de un código escaneado sin internet, según la última lista guardada.
enum OfflineScanStatus {
  valid,

  /// No está en la lista: falso, anulado o emitido después de guardarla.
  unknown,

  /// Pase temporal: cambia durante el día, solo se verifica con internet.
  temporaryPass,

  /// Este celular todavía no guardó ninguna lista.
  noList,
}

class OfflineScanResult {
  const OfflineScanResult(this.status, {this.student, this.listAt});

  final OfflineScanStatus status;
  final ScannedStudent? student;

  /// Cuándo se guardó la lista.
  final DateTime? listAt;

  /// Un carnet anulado después de guardar la lista se vería vigente.
  bool isOld(DateTime now) => listAt != null && now.difference(listAt!) > const Duration(hours: 24);
}

/// Datos del estudiante que devuelve un escaneo.
class ScannedStudent {
  const ScannedStudent({
    required this.id,
    required this.fullName,
    required this.classroom,
    required this.level,
    this.rudeCode,
  });

  final String id;
  final String fullName;
  final String classroom;
  final String level;
  final String? rudeCode;

  bool get isPrimaria => level.toUpperCase() == 'PRIMARIA';

  factory ScannedStudent.fromJson(Map<String, dynamic> json) => ScannedStudent(
        id: _str(json['id']),
        fullName: _str(json['fullName'], 'Estudiante'),
        classroom: _str(json['classroom'], 'Sin aula'),
        level: _str(json['level'], 'PRIMARIA'),
        rudeCode: _strOrNull(json['rudeCode']),
      );
}

/// Persona que puede retirar al estudiante (tutor vinculado o pase temporal).
class PickupOption {
  const PickupOption({
    required this.type,
    required this.name,
    required this.relationship,
    required this.allowed,
    this.ci,
    this.passId,
    this.phone,
    this.note,
    this.validUntil,
  });

  final DepartureType type;
  final String name;
  final String relationship;
  final bool allowed;
  final String? ci;
  final String? passId;
  final String? phone;
  final String? note;
  final DateTime? validUntil;
}

/// Resultado de `POST /departures/verify-scan`: carnet del alumno o pase temporal.
class DepartureScanResult {
  const DepartureScanResult({
    required this.isTemporaryPass,
    required this.student,
    required this.options,
    this.canLeaveAlone = false,
    this.blockedReason,
    this.passStatus,
    this.requestedBy,
  });

  final bool isTemporaryPass;
  final ScannedStudent student;
  final List<PickupOption> options;
  final bool canLeaveAlone;
  final String? blockedReason;

  /// Solo para pases: ACTIVE, USED, EXPIRED, CANCELLED.
  final String? passStatus;
  final String? requestedBy;

  bool get hasAllowedOption => options.any((o) => o.allowed) || canLeaveAlone;

  factory DepartureScanResult.fromJson(Map<String, dynamic> json) {
    final student = ScannedStudent.fromJson(_map(json['student']));

    if (json['scanType'] == 'TEMPORARY_PASS') {
      final person = _map(json['authorizedPerson']);
      final requested = _map(json['requestedBy']);
      return DepartureScanResult(
        isTemporaryPass: true,
        student: student,
        passStatus: _str(json['status'], 'ACTIVE'),
        requestedBy: _strOrNull(requested['fullName']),
        options: [
          PickupOption(
            type: DepartureType.temporaryPass,
            name: _str(person['name'], 'Persona autorizada'),
            relationship: _str(person['relationship'], 'OTRO'),
            ci: _strOrNull(person['ci']),
            passId: _strOrNull(json['passId']),
            allowed: json['isUsable'] == true,
            note: _strOrNull(json['notes']),
            validUntil: _date(json['validUntil']),
          ),
        ],
      );
    }

    final rules = _map(json['departureRules']);
    return DepartureScanResult(
      isTemporaryPass: false,
      student: student,
      canLeaveAlone: rules['canLeaveAlone'] == true,
      blockedReason: _strOrNull(rules['autonomousBlockedReason']),
      options: [
        for (final g in _list(json['authorizedGuardians']))
          PickupOption(
            type: DepartureType.tutorPickup,
            name: _str(g['fullName'], 'Tutor'),
            relationship: _str(g['relationship'], 'TUTOR'),
            allowed: g['canPickUp'] == true,
            phone: _strOrNull(g['phone']),
            note: _strOrNull(g['pickupNotes']),
          ),
        for (final p in _list(json['activeTemporaryPasses']))
          PickupOption(
            type: DepartureType.temporaryPass,
            name: _str(p['authorizedPersonName'], 'Persona autorizada'),
            relationship: _str(p['relationship'], 'OTRO'),
            ci: _strOrNull(p['authorizedPersonCi']),
            passId: _strOrNull(p['id']),
            allowed: true,
            note: _strOrNull(p['notes']),
            validUntil: _date(p['validUntil']),
          ),
      ],
    );
  }
}

/// Respuesta de `POST /departures/record`.
class DepartureReceipt {
  const DepartureReceipt({
    required this.id,
    required this.studentName,
    required this.pickedUpBy,
    required this.notifiedCount,
    required this.guardiansNotified,
    this.timestamp,
  });

  final String id;
  final String studentName;
  final String pickedUpBy;

  /// Dispositivos que recibieron push.
  final int notifiedCount;

  /// Tutores con aviso en la bandeja de la app.
  final int guardiansNotified;
  final DateTime? timestamp;

  factory DepartureReceipt.fromJson(Map<String, dynamic> json) => DepartureReceipt(
        id: _str(json['departureId']),
        studentName: _str(json['studentName']),
        pickedUpBy: _str(json['pickedUpBy']),
        notifiedCount: _int(json['crossNotifiedCount']),
        guardiansNotified: _int(json['guardiansNotified']),
        timestamp: _date(json['timestamp']),
      );
}

/// Fila del historial (`GET /departures/history`).
class DepartureRecord {
  const DepartureRecord({
    required this.id,
    required this.studentName,
    required this.classroom,
    required this.type,
    required this.pickedUpByName,
    required this.relationship,
    required this.verifiedBy,
    required this.notifiedCount,
    this.rudeCode,
    this.pickedUpByCi,
    this.notes,
    this.timestamp,
  });

  final String id;
  final String studentName;
  final String classroom;
  final DepartureType type;
  final String pickedUpByName;
  final String relationship;
  final String verifiedBy;
  final int notifiedCount;
  final String? rudeCode;
  final String? pickedUpByCi;
  final String? notes;
  final DateTime? timestamp;

  /// Coincidencia de búsqueda por alumno, RUDE, curso o quien retira.
  bool matches(String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return true;
    return [studentName, classroom, pickedUpByName, rudeCode ?? '', pickedUpByCi ?? '']
        .any((f) => f.toLowerCase().contains(q));
  }

  factory DepartureRecord.fromJson(Map<String, dynamic> json) => DepartureRecord(
        id: _str(json['id']),
        studentName: _str(json['studentName'], 'Estudiante'),
        classroom: _str(json['classroom'], 'Sin aula'),
        type: DepartureType.fromApi(json['departureType']),
        pickedUpByName: _str(json['pickedUpByName']),
        relationship: _str(json['relationship']),
        verifiedBy: _str(json['verifiedBy']),
        notifiedCount: _int(json['crossNotifiedCount']),
        rudeCode: _strOrNull(json['rudeCode']),
        pickedUpByCi: _strOrNull(json['pickedUpByCi']),
        notes: _strOrNull(json['notes']),
        timestamp: _date(json['timestamp']),
      );
}

/// Página del historial con el total del servidor.
class DeparturesPage {
  const DeparturesPage({required this.items, required this.total, required this.page, required this.totalPages});

  final List<DepartureRecord> items;
  final int total;
  final int page;
  final int totalPages;

  bool get hasMore => page < totalPages;
}

/// Resumen del día (`GET /departures/summary`).
class PorteroDailySummary {
  const PorteroDailySummary({
    required this.date,
    required this.total,
    required this.byType,
    required this.byHour,
    required this.hallwayChecks,
    required this.hallwayWithoutPass,
    required this.activeTemporaryPasses,
    this.lastDeparture,
  });

  final String date;
  final int total;
  final Map<DepartureType, int> byType;

  /// Hora local (0-23) → salidas.
  final Map<int, int> byHour;
  final int hallwayChecks;
  final int hallwayWithoutPass;
  final int activeTemporaryPasses;
  final DepartureRecord? lastDeparture;

  int count(DepartureType type) => byType[type] ?? 0;

  /// Hora con más salidas (null si no hubo).
  int? get peakHour {
    if (byHour.isEmpty) return null;
    return byHour.entries.reduce((a, b) => b.value > a.value ? b : a).key;
  }

  factory PorteroDailySummary.fromJson(Map<String, dynamic> json) {
    final types = _map(json['byType']);
    final last = _map(json['lastDeparture']);
    return PorteroDailySummary(
      date: _str(json['date']),
      total: _int(json['total']),
      byType: {for (final t in DepartureType.values) t: _int(types[t.apiValue])},
      byHour: {for (final h in _list(json['byHour'])) _int(h['hour']): _int(h['count'])},
      hallwayChecks: _int(json['hallwayChecks']),
      hallwayWithoutPass: _int(json['hallwayWithoutPass']),
      activeTemporaryPasses: _int(json['activeTemporaryPasses']),
      lastDeparture: last.isEmpty
          ? null
          : DepartureRecord(
              id: _str(last['id']),
              studentName: _str(last['studentName'], 'Estudiante'),
              classroom: '',
              type: DepartureType.fromApi(last['departureType']),
              pickedUpByName: _str(last['pickedUpByName']),
              relationship: _str(last['relationship']),
              verifiedBy: '',
              notifiedCount: 0,
              timestamp: _date(last['timestamp']),
            ),
    );
  }
}

/// Resultado de `POST /departures/hallway-check`.
class HallwayCheckResult {
  const HallwayCheckResult({
    required this.student,
    required this.expectedSubject,
    required this.expectedTeacher,
    required this.hasHallwayPass,
    this.timestamp,
  });

  final ScannedStudent student;
  final String expectedSubject;
  final String expectedTeacher;
  final bool hasHallwayPass;
  final DateTime? timestamp;

  /// Hay una clase en curso y el alumno está fuera sin pase.
  bool get isOutOfClass => !hasHallwayPass && !expectedSubject.toLowerCase().startsWith('sin asignatura');

  factory HallwayCheckResult.fromJson(Map<String, dynamic> json) {
    final check = _map(json['scheduleCheck']);
    final student = _map(json['student']);
    final classroom = _str(student['classroom']);
    return HallwayCheckResult(
      student: ScannedStudent(
        id: _str(student['id']),
        fullName: _str(student['fullName'], 'Estudiante'),
        classroom: classroom.isEmpty ? 'Sin aula' : classroom,
        level: classroom.toUpperCase().contains('SECUNDARIA') ? 'SECUNDARIA' : 'PRIMARIA',
        rudeCode: _strOrNull(student['rudeCode']),
      ),
      expectedSubject: _str(check['expectedSubject'], 'Sin asignatura'),
      expectedTeacher: _str(check['expectedTeacher'], 'Sin docente'),
      hasHallwayPass: check['hasHallwayPass'] == true,
      timestamp: _date(check['timestamp']),
    );
  }
}

/// Fila del historial de controles de pasillo (`GET /departures/hallway-checks`).
class HallwayCheckRecord {
  const HallwayCheckRecord({
    required this.id,
    required this.studentName,
    required this.classroom,
    required this.hasHallwayPass,
    required this.inspector,
    this.expectedSubject,
    this.expectedTeacher,
    this.reason,
    this.timestamp,
  });

  final String id;
  final String studentName;
  final String classroom;
  final bool hasHallwayPass;
  final String inspector;
  final String? expectedSubject;
  final String? expectedTeacher;
  final String? reason;
  final DateTime? timestamp;

  bool get hadClass => expectedSubject != null && !expectedSubject!.toLowerCase().startsWith('sin asignatura');

  /// Estaba fuera del aula en hora de clase y sin pase.
  bool get isOutOfClass => !hasHallwayPass && hadClass;

  factory HallwayCheckRecord.fromJson(Map<String, dynamic> json) => HallwayCheckRecord(
        id: _str(json['id']),
        studentName: _str(json['studentName'], 'Estudiante'),
        classroom: _str(json['classroom'], 'Sin aula'),
        hasHallwayPass: json['hasHallwayPass'] == true,
        inspector: _str(json['inspector']),
        expectedSubject: _strOrNull(json['expectedSubject']),
        expectedTeacher: _strOrNull(json['expectedTeacher']),
        reason: _strOrNull(json['reason']),
        timestamp: _date(json['timestamp']),
      );
}
