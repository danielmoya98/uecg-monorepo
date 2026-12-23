import 'package:uecg_app/core/i18n/app_language.dart';

@translatable
enum AgendaKind {
  exam('Examen'),
  task('Tarea'),

  /// Entrega del cuaderno pedagógico.
  activity('Entrega'),
  event('Evento'),
  holiday('Sin clases');

  const AgendaKind(this.label);
  final String label;

  static AgendaKind parse(Object? raw) => switch (raw) {
        'EXAM' => exam,
        'TASK' => task,
        'ACTIVITY' => activity,
        'HOLIDAY' => holiday,
        _ => event,
      };
}

class AgendaEntry {
  final String id;

  /// Día, sin hora.
  final DateTime date;
  final AgendaKind kind;
  final String title;
  final String? subject;
  final String? notes;
  final String? time;

  /// Tarea que se entrega por la app: hasta cuándo, y si el estudiante ya la entregó.
  final DateTime? submitBy;
  final bool submitted;

  const AgendaEntry({
    required this.id,
    required this.date,
    required this.kind,
    required this.title,
    this.subject,
    this.notes,
    this.time,
    this.submitBy,
    this.submitted = false,
  });

  static AgendaEntry? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final date = DateTime.tryParse(raw['date']?.toString() ?? '');
    if (date == null) return null;
    return AgendaEntry(
      id: raw['id']?.toString() ?? '',
      date: DateTime(date.year, date.month, date.day),
      kind: AgendaKind.parse(raw['kind']),
      title: raw['title']?.toString() ?? '',
      subject: raw['subject']?.toString(),
      notes: raw['notes']?.toString(),
      time: raw['time']?.toString(),
      submitBy: DateTime.tryParse(raw['submitBy']?.toString() ?? '')?.toLocal(),
      submitted: raw['submitted'] == true,
    );
  }

  static List<AgendaEntry> listFrom(Object? raw) =>
      raw is List ? raw.map(tryParse).whereType<AgendaEntry>().toList() : const [];
}

/// `GET /agenda/assignments/:id`: lo anotado por el docente en una materia.
class AssignmentAgenda {
  final bool canWrite;
  final bool isNotebookMode;
  final List<AgendaEntry> items;

  const AssignmentAgenda({required this.canWrite, required this.isNotebookMode, required this.items});

  factory AssignmentAgenda.fromJson(Map<String, dynamic> json) => AssignmentAgenda(
        canWrite: json['canWrite'] == true,
        isNotebookMode: json['isNotebookMode'] == true,
        items: AgendaEntry.listFrom(json['items']),
      );
}
