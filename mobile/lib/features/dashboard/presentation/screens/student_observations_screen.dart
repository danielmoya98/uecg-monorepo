import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../data/models/student_observation_model.dart';
import '../providers/student_observations_provider.dart';
import '../utils/date_labels.dart';

void openStudentObservations(BuildContext context, {required String enrollmentId, required String fullName}) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => StudentObservationsScreen(enrollmentId: enrollmentId, fullName: fullName),
    ),
  );
}

/// Observaciones de un estudiante. Escriben sus docentes y su asesor; Dirección solo lee.
class StudentObservationsScreen extends ConsumerStatefulWidget {
  const StudentObservationsScreen({super.key, required this.enrollmentId, required this.fullName});

  final String enrollmentId;
  final String fullName;

  @override
  ConsumerState<StudentObservationsScreen> createState() => _StudentObservationsScreenState();
}

class _StudentObservationsScreenState extends ConsumerState<StudentObservationsScreen> {
  /// La que se corrige; null si el formulario es para una nueva.
  StudentObservation? _editing;
  final _formKey = GlobalKey();

  void _edit(StudentObservation o) {
    setState(() => _editing = o);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final form = _formKey.currentContext;
      if (form != null) Scrollable.ensureVisible(form, duration: const Duration(milliseconds: 200));
    });
  }

  Future<void> _remove(StudentObservation o) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Borrar esta observación?'),
        content: const Text('No se puede recuperar.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('CANCELAR')),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text('BORRAR', style: TextStyle(color: AppTheme.danger)),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    var message = 'Observación borrada.';
    try {
      await ref.read(studentObservationsRepositoryProvider).remove(o.id);
      if (mounted && _editing?.id == o.id) setState(() => _editing = null);
    } catch (e) {
      message = apiErrorMessage(e, 'No se pudo borrar la observación.');
    }
    if (mounted) ref.invalidate(studentObservationsProvider(widget.enrollmentId));
    messenger.showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final provider = studentObservationsProvider(widget.enrollmentId);
    final state = ref.watch(provider);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('OBSERVACIONES', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(provider.future),
        // Sin lista perezosa: al desplazar no se pierde lo que se está escribiendo.
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(widget.fullName, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
              const SizedBox(height: 16),
              ...state.when(
                loading: () => const [SkeletonCard(lines: 4), SizedBox(height: 12), SkeletonCard(lines: 3)],
                error: (error, _) => [
                  AppErrorState(
                    message: apiErrorMessage(error, 'No se pudieron cargar las observaciones.'),
                    onRetry: () => ref.invalidate(provider),
                  ),
                ],
                data: (d) => [
                  Text(
                    d.seesAll
                        ? 'La familia y el estudiante no las ven; cada docente ve solo las que escribió.'
                        : 'Las ven tú, el asesor del curso y Dirección. La familia y el estudiante no.',
                    style: small,
                  ),
                  const SizedBox(height: 16),
                  if (d.canWrite) ...[
                    _ObservationForm(
                      key: _formKey,
                      enrollmentId: widget.enrollmentId,
                      data: d,
                      editing: _editing,
                      onDone: () => setState(() => _editing = null),
                    ),
                    const SizedBox(height: 24),
                  ],
                  if (d.items.isEmpty)
                    Text(
                      d.seesAll ? 'Todavía no hay observaciones.' : 'Todavía no escribiste ninguna.',
                      style: small,
                    ),
                  for (final o in d.items) _tile(textTheme, small, o),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tile(TextTheme textTheme, TextStyle? small, StudentObservation o) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
          border: Border.all(color: _editing?.id == o.id ? AppTheme.swissBlue : AppTheme.lineGray),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    observationKinds[o.kind] ?? 'Observación',
                    style: small?.copyWith(fontWeight: FontWeight.w700, color: AppTheme.inkBlack),
                  ),
                ),
                if (o.canEdit) ...[
                  IconButton(
                    tooltip: 'Corregir observación',
                    icon: Icon(Icons.edit_outlined, size: 20, color: AppTheme.slateGray),
                    onPressed: () => _edit(o),
                  ),
                  IconButton(
                    tooltip: 'Borrar observación',
                    icon: Icon(Icons.delete_outline_rounded, size: 20, color: AppTheme.danger),
                    onPressed: () => _remove(o),
                  ),
                ],
              ],
            ),
            const SizedBox(height: 4),
            Text(o.text, style: textTheme.bodyLarge?.copyWith(fontSize: 14)),
            const SizedBox(height: 6),
            Text(
              [
                o.author,
                o.subject ?? 'Asesor del curso',
                momentLabel(o.date),
                if (o.edited) 'Corregida',
              ].join(' · '),
              style: small,
            ),
          ],
        ),
      );
}

class _ObservationForm extends ConsumerStatefulWidget {
  const _ObservationForm({
    super.key,
    required this.enrollmentId,
    required this.data,
    required this.editing,
    required this.onDone,
  });

  final String enrollmentId;
  final StudentObservations data;
  final StudentObservation? editing;
  final VoidCallback onDone;

  @override
  ConsumerState<_ObservationForm> createState() => _ObservationFormState();
}

class _ObservationFormState extends ConsumerState<_ObservationForm> {
  final _text = TextEditingController();
  String _kind = 'ACADEMIC';

  /// Vacío: como asesor del curso.
  late String _subjectId = widget.data.subjects.keys.firstOrNull ?? '';
  bool _sending = false;
  String? _error;

  @override
  void didUpdateWidget(_ObservationForm old) {
    super.didUpdateWidget(old);
    if (old.editing?.id == widget.editing?.id) return;
    _text.text = widget.editing?.text ?? '';
    _kind = widget.editing?.kind ?? 'ACADEMIC';
    _error = null;
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_text.text.trim().length < 5) {
      setState(() => _error = 'Escribe al menos 5 letras.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    final messenger = ScaffoldMessenger.of(context);
    final repo = ref.read(studentObservationsRepositoryProvider);
    final editing = widget.editing;
    try {
      if (editing != null) {
        await repo.update(editing.id, kind: _kind, text: _text.text);
      } else {
        await repo.create(
          widget.enrollmentId,
          kind: _kind,
          text: _text.text,
          subjectId: _subjectId.isEmpty ? null : _subjectId,
        );
      }
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      _text.clear();
      FocusScope.of(context).unfocus();
      ref.invalidate(studentObservationsProvider(widget.enrollmentId));
      widget.onDone();
      messenger.showSnackBar(
        SnackBar(content: Text(editing != null ? 'Observación corregida.' : 'Observación guardada.')),
      );
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, 'No se pudo guardar la observación.'));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final editing = widget.editing != null;
    final subjects = {...widget.data.subjects, if (widget.data.isAdvisor) '': 'Como asesor del curso'};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(editing ? 'CORREGIR OBSERVACIÓN' : 'NUEVA OBSERVACIÓN', style: textTheme.labelSmall),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          children: [
            for (final k in observationKinds.entries)
              ChoiceChip(
                label: Text(k.value),
                selected: _kind == k.key,
                onSelected: (_) => setState(() => _kind = k.key),
              ),
          ],
        ),
        if (!editing && subjects.length > 1) ...[
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            initialValue: subjects.containsKey(_subjectId) ? _subjectId : subjects.keys.first,
            isExpanded: true,
            decoration: const InputDecoration(labelText: 'Materia'),
            items: [
              for (final s in subjects.entries)
                DropdownMenuItem(value: s.key, child: Text(s.value, overflow: TextOverflow.ellipsis)),
            ],
            onChanged: (v) => setState(() => _subjectId = v ?? ''),
          ),
        ],
        const SizedBox(height: 8),
        TextField(
          controller: _text,
          minLines: 3,
          maxLines: 6,
          maxLength: 500,
          decoration: InputDecoration(labelText: 'Qué observaste', errorText: _error, errorMaxLines: 3),
        ),
        Text(
          'Escribe solo hechos que viste, sin diagnósticos ni opiniones. Puedes corregirla o borrarla durante 24 '
          'horas. Una falta de conducta va en «Reportar incidente».',
          style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _sending ? null : _save,
            child: _sending
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : Text(editing ? 'GUARDAR CORRECCIÓN' : 'GUARDAR OBSERVACIÓN'),
          ),
        ),
        if (editing)
          SizedBox(
            width: double.infinity,
            child: TextButton(onPressed: _sending ? null : widget.onDone, child: const Text('CANCELAR')),
          ),
      ],
    );
  }
}
