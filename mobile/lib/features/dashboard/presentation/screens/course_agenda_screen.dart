import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../data/models/agenda_models.dart';
import '../providers/agenda_provider.dart';
import '../utils/date_labels.dart';
import '../../data/models/homework_models.dart';
import '../providers/homework_provider.dart';
import '../widgets/agenda_card.dart';
import '../widgets/homework_widgets.dart';
import 'homework_review_screen.dart';

/// Exámenes y tareas que el docente anota en una materia.
class CourseAgendaScreen extends ConsumerWidget {
  const CourseAgendaScreen({super.key, required this.assignmentId, required this.courseLabel});

  final String assignmentId;
  final String courseLabel;

  Future<void> _remove(BuildContext context, WidgetRef ref, AgendaEntry e) async {
    final messenger = ScaffoldMessenger.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('¿Quitar «${e.title}»?'),
        content: const Text('Deja de verse y no se recordará. No se avisa al curso que se quitó.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('CANCELAR')),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text('QUITAR', style: TextStyle(color: AppTheme.danger)),
          ),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    var message = 'Quitado de la agenda.';
    try {
      await ref.read(agendaRepositoryProvider).remove(e.id);
    } catch (error) {
      message = apiErrorMessage(error, 'No se pudo quitar.');
    }
    if (context.mounted) {
      ref.invalidate(assignmentAgendaProvider(assignmentId));
      ref.invalidate(courseHomeworkProvider(assignmentId));
    }
    messenger.showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final provider = assignmentAgendaProvider(assignmentId);
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('EXÁMENES Y TAREAS', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () {
          ref.invalidate(courseHomeworkProvider(assignmentId));
          return ref.refresh(provider.future);
        },
        // Sin lista perezosa: al desplazar no se pierde lo que se está escribiendo.
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(courseLabel, style: textTheme.headlineMedium?.copyWith(fontSize: 20)),
              const SizedBox(height: 8),
              Text(
                'Lo ven los estudiantes del curso y sus tutores. Se avisa a los estudiantes al anotarlo, y a todos el día '
                'anterior.',
                style: small,
              ),
              const SizedBox(height: 16),
              ...ref.watch(provider).when(
                    loading: () => const [SkeletonCard(lines: 4)],
                    error: (error, _) => [
                      AppErrorState(
                        message: apiErrorMessage(error, 'No se pudo cargar la agenda.'),
                        onRetry: () => ref.invalidate(provider),
                      ),
                    ],
                    data: (agenda) => [
                      if (agenda.canWrite) ...[
                        _AgendaForm(assignmentId: assignmentId, isNotebookMode: agenda.isNotebookMode),
                        const SizedBox(height: 24),
                      ],
                      _OnlineHomeworkSection(assignmentId: assignmentId),
                      Text('LO QUE VIENE', style: textTheme.labelSmall),
                      const SizedBox(height: 8),
                      if (agenda.items.isEmpty) Text('Todavía no hay nada anotado.', style: small),
                      for (final e in agenda.items)
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                            border: Border.all(color: AppTheme.lineGray),
                          ),
                          child: AgendaTile(
                            entry: e,
                            day: dayLabel(e.date),
                            showNotes: true,
                            trailing: agenda.canWrite
                                ? IconButton(
                                    tooltip: 'Quitar ${e.title}',
                                    icon: Icon(Icons.delete_outline_rounded, size: 20, color: AppTheme.danger),
                                    onPressed: () => _remove(context, ref, e),
                                  )
                                : null,
                          ),
                        ),
                    ],
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Tareas que se entregan por la app, también las que ya vencieron.
class _OnlineHomeworkSection extends ConsumerWidget {
  const _OnlineHomeworkSection({required this.assignmentId});

  final String assignmentId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final state = ref.watch(courseHomeworkProvider(assignmentId));
    final items = state.value ?? const <CourseHomework>[];
    if (state.hasError) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: AppErrorState(
          message: apiErrorMessage(state.error!, 'No se pudieron cargar las entregas.'),
          onRetry: () => ref.invalidate(courseHomeworkProvider(assignmentId)),
        ),
      );
    }
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('ENTREGAS POR LA APP', style: textTheme.labelSmall),
        const SizedBox(height: 8),
        for (final h in items)
          HomeworkBox(
            onTap: () async {
              await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => HomeworkReviewScreen(id: h.id)));
              if (context.mounted) ref.invalidate(courseHomeworkProvider(assignmentId));
            },
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(h.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14.5)),
                      Text('Hasta: ${dayTimeLabel(h.submitBy)}', style: small),
                      Text('Entregaron ${h.submitted} de ${h.students}', style: small?.copyWith(color: AppTheme.inkBlack)),
                      if (h.toReview > 0)
                        Text('${h.toReview} por revisar', style: small?.copyWith(fontWeight: FontWeight.w700, color: AppTheme.warning)),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
              ],
            ),
          ),
        const SizedBox(height: 16),
      ],
    );
  }
}

class _AgendaForm extends ConsumerStatefulWidget {
  const _AgendaForm({required this.assignmentId, required this.isNotebookMode});

  final String assignmentId;
  final bool isNotebookMode;

  @override
  ConsumerState<_AgendaForm> createState() => _AgendaFormState();
}

class _AgendaFormState extends ConsumerState<_AgendaForm> {
  final _title = TextEditingController();
  final _notes = TextEditingController();
  AgendaKind _kind = AgendaKind.exam;
  DateTime? _date;
  bool _online = false;
  bool _acceptsLate = false;
  TimeOfDay _time = const TimeOfDay(hour: 20, minute: 0);
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: _date ?? today,
      firstDate: today,
      lastDate: DateTime(now.year, 12, 31),
      helpText: 'FECHA',
    );
    if (picked != null && mounted) setState(() => _date = picked);
  }

  String get _timeText => '${_time.hour.toString().padLeft(2, '0')}:${_time.minute.toString().padLeft(2, '0')}';

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _time, helpText: 'HORA LÍMITE');
    if (picked != null && mounted) setState(() => _time = picked);
  }

  Future<void> _save() async {
    final date = _date;
    if (_title.text.trim().length < 3 || date == null) {
      setState(() => _error = date == null ? 'Elige la fecha.' : 'Escribe el tema.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref
          .read(agendaRepositoryProvider)
          .create(
            widget.assignmentId,
            kind: _kind,
            title: _title.text,
            date: date,
            notes: _notes.text,
            submitTime: _kind == AgendaKind.task && _online ? _timeText : null,
            acceptsLate: _acceptsLate,
          );
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      _title.clear();
      _notes.clear();
      FocusScope.of(context).unfocus();
      setState(() => _date = null);
      ref.invalidate(assignmentAgendaProvider(widget.assignmentId));
      ref.invalidate(courseHomeworkProvider(widget.assignmentId));
      messenger.showSnackBar(const SnackBar(content: Text('Anotado. Se avisó al curso.')));
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, 'No se pudo anotar.'));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          children: [
            for (final k in const [AgendaKind.exam, AgendaKind.task])
              ChoiceChip(label: Text(k.label), selected: _kind == k, onSelected: (_) => setState(() => _kind = k)),
          ],
        ),
        const SizedBox(height: 8),
        TextField(controller: _title, maxLength: 100, decoration: const InputDecoration(labelText: 'Tema')),
        TextField(
          controller: _notes,
          minLines: 2,
          maxLines: 4,
          maxLength: 300,
          decoration: const InputDecoration(labelText: 'Qué estudiar o traer (opcional)'),
        ),
        OutlinedButton.icon(
          onPressed: _sending ? null : _pickDate,
          icon: const Icon(Icons.event_outlined, size: 18),
          label: Text(_date == null ? 'ELEGIR FECHA' : dayLabel(_date!).toUpperCase()),
        ),
        if (_kind == AgendaKind.task) ...[
          SwitchListTile.adaptive(
            contentPadding: EdgeInsets.zero,
            value: _online,
            activeThumbColor: AppTheme.swissBlue,
            onChanged: _sending ? null : (v) => setState(() => _online = v),
            title: const Text('Se entrega por la app'),
            subtitle: const Text('Un texto o un documento. La nota la pones tú, como siempre.'),
          ),
          if (_online) ...[
            OutlinedButton.icon(
              onPressed: _sending ? null : _pickTime,
              icon: const Icon(Icons.schedule_rounded, size: 18),
              label: Text('HORA LÍMITE: $_timeText'),
            ),
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              value: _acceptsLate,
              activeThumbColor: AppTheme.swissBlue,
              onChanged: _sending ? null : (v) => setState(() => _acceptsLate = v),
              title: const Text('Recibir también después'),
              subtitle: const Text('Quedan marcadas «Con retraso».'),
            ),
          ],
        ],
        if (widget.isNotebookMode && _kind == AgendaKind.task) ...[
          const SizedBox(height: 8),
          Text(
            'Si la tarea lleva nota, créala en «Actividades»: aparece sola en la agenda.',
            style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray),
          ),
        ],
        if (_error != null) ...[
          const SizedBox(height: 8),
          Text(_error!, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.danger)),
        ],
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _sending ? null : _save,
            child: _sending
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('ANOTAR Y AVISAR AL CURSO', textAlign: TextAlign.center),
          ),
        ),
      ],
    );
  }
}
