/// Visitante registrado en portería.
class VisitorModel {
  const VisitorModel({
    required this.id,
    required this.fullName,
    required this.visiting,
    required this.isInside,
    this.ci,
    this.reason,
    this.enteredAt,
    this.exitedAt,
  });

  final String id;
  final String fullName;
  final String visiting;
  final bool isInside;
  final String? ci;
  final String? reason;
  final DateTime? enteredAt;
  final DateTime? exitedAt;

  factory VisitorModel.fromJson(Map<String, dynamic> j) {
    DateTime? moment(dynamic v) => DateTime.tryParse('${v ?? ''}')?.toLocal();
    return VisitorModel(
      id: '${j['id'] ?? ''}',
      fullName: '${j['fullName'] ?? ''}',
      visiting: '${j['visiting'] ?? ''}',
      isInside: j['status'] == 'INSIDE',
      ci: j['ci']?.toString(),
      reason: j['reason']?.toString(),
      enteredAt: moment(j['enteredAt']),
      exitedAt: moment(j['exitedAt']),
    );
  }
}
