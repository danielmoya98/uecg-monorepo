import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import '../../data/models/advised_course_model.dart';
import '../providers/course_advisor_provider.dart';
import 'advised_course_screen.dart';

const _recentDays = 10;
String _date(DateTime? d) =>
    d == null ? '' : '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

/// Un estudiante del curso asesorado: notas de todas las materias, asistencia, conducta y seguimiento.
class AdvisedStudentScreen extends ConsumerWidget {
  const AdvisedStudentScreen({super.key, required this.enrollmentId, required this.fullName});

  final String enrollmentId;
  final String fullName;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final provider = advisedStudentProvider(enrollmentId);
    final state = ref.watch(provider);

    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('MI CURSO', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(provider.future),
        // Pocas tarjetas: se construyen todas para no perder la nota a medio escribir al desplazar.
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(fullName, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
              const SizedBox(height: 16),
              ...state.when(
                loading: () => const [SkeletonCard(lines: 4), SizedBox(height: 12), SkeletonCard(lines: 3)],
                error: (error, _) => [
                  AppErrorState(
                    message: apiErrorMessage(error, 'No se pudo cargar el estudiante.'),
                    onRetry: () => ref.invalidate(provider),
                  ),
                ],
                data: (d) => _sections(textTheme, d),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _sections(TextTheme textTheme, AdvisedStudentDetail d) {
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final strong = textTheme.bodyLarge?.copyWith(fontSize: 14, fontWeight: FontWeight.w700, color: AppTheme.inkBlack);
    final alert = d.alert;

    return [
      if (alert != null)
        SwissCard(
          label: alert.attended ? 'ALERTA · ATENDIDA' : 'ALERTA',
          icon: Icons.notifications_active_outlined,
          accent: AppAccent.rose,
          trailing: AlertPill(alert: alert),
          content: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final (i, r) in alert.reasons.indexed) ...[
                if (i > 0) const SizedBox(height: 10),
                Text(r.text, style: strong),
                if (r.details.isNotEmpty) Text(r.details, style: small),
              ],
            ],
          ),
        ),
      SwissCard(
        label: 'NOTAS POR TRIMESTRE',
        index: 1,
        content: !d.graded
            ? Text('Inicial se evalúa sin notas numéricas.', style: small)
            : d.subjects.isEmpty
                ? Text('Todavía no hay notas cargadas.', style: small)
                : Column(
                    children: [
                      _scoreRow(Text('MATERIA', style: small), [for (var t = 1; t <= 3; t++) Text('T$t', style: small)]),
                      for (final s in d.subjects) ...[
                        const Divider(height: 16),
                        _scoreRow(
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [Text(s.subject, style: strong), Text(s.teacher, style: small)],
                          ),
                          [
                            for (final score in s.scores)
                              Text(
                                score?.toString() ?? '—',
                                semanticsLabel: score == null ? 'Sin nota' : null,
                                style: strong?.copyWith(
                                  color: score != null && score < 51 ? AppTheme.danger : AppTheme.inkBlack,
                                ),
                              ),
                          ],
                        ),
                      ],
                    ],
                  ),
      ),
      SwissCard(
        label: 'ASISTENCIA DE LA GESTIÓN',
        index: 2,
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              spacing: 16,
              runSpacing: 4,
              children: [
                Text('Faltas: ${d.absences}', style: strong),
                Text('Atrasos: ${d.lates}', style: strong),
                Text('Licencias: ${d.excused}', style: strong),
              ],
            ),
            for (final day in d.days.take(_recentDays))
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Row(
                  children: [
                    Text(_date(day.day), style: small),
                    const SizedBox(width: 12),
                    Expanded(child: Text(day.label, textAlign: TextAlign.end, style: small)),
                  ],
                ),
              ),
            if (d.days.length > _recentDays)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text('Se muestran los $_recentDays días más recientes.', style: small),
              ),
          ],
        ),
      ),
      SwissCard(
        label: 'CONDUCTA',
        icon: Icons.gavel_rounded,
        accent: AppAccent.orange,
        index: 3,
        content: d.conduct.isEmpty
            ? Text('Sin faltas registradas en esta gestión.', style: small)
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final (i, c) in d.conduct.indexed) ...[
                    if (i > 0) const Divider(height: 20),
                    Text(c.title, style: strong),
                    Text('${c.fault} · ${_date(c.date)}', style: small),
                    const SizedBox(height: 4),
                    Text(c.description, style: small?.copyWith(color: AppTheme.inkBlack)),
                    if ((c.sanction ?? '').isNotEmpty) Text('Medida: ${c.sanction}', style: small),
                  ],
                ],
              ),
      ),
      SwissCard(
        label: 'SEGUIMIENTO',
        index: 4,
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (d.notes.isEmpty) Text('Todavía no hay notas.', style: small),
            for (final n in d.notes) ...[
              Text(n.note, style: small?.copyWith(color: AppTheme.inkBlack)),
              Text('${n.author} · ${_date(n.date)}', style: small),
              const SizedBox(height: 12),
            ],
            const SizedBox(height: 8),
            _NoteForm(enrollmentId: enrollmentId),
          ],
        ),
      ),
    ];
  }

  Widget _scoreRow(Widget subject, List<Widget> scores) => Row(
        children: [
          Expanded(child: subject),
          for (final s in scores) SizedBox(width: 38, child: Center(child: s)),
        ],
      );
}

class _NoteForm extends ConsumerStatefulWidget {
  const _NoteForm({required this.enrollmentId});

  final String enrollmentId;

  @override
  ConsumerState<_NoteForm> createState() => _NoteFormState();
}

class _NoteFormState extends ConsumerState<_NoteForm> {
  final _note = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_note.text.trim().length < 5) {
      setState(() => _error = 'Escribe al menos 5 letras.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(courseAdvisorRepositoryProvider).addNote(widget.enrollmentId, _note.text);
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      _note.clear();
      FocusScope.of(context).unfocus();
      ref.invalidate(advisedStudentProvider(widget.enrollmentId));
      messenger.showSnackBar(const SnackBar(content: Text('Nota guardada.')));
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, 'No se pudo guardar la nota.'));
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
        TextField(
          controller: _note,
          minLines: 2,
          maxLines: 5,
          maxLength: 500,
          decoration: InputDecoration(labelText: 'Agregar una nota', errorText: _error),
        ),
        Text(
          'La familia no la ve. Dirección la lee si el estudiante tiene una alerta, y no se puede borrar.',
          style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _sending ? null : _save,
            child: _sending
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('GUARDAR NOTA'),
          ),
        ),
      ],
    );
  }
}
