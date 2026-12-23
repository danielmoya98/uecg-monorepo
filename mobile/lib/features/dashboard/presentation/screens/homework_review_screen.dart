import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../data/models/homework_models.dart';
import '../providers/homework_provider.dart';
import '../utils/date_labels.dart';
import '../widgets/homework_widgets.dart';

/// El docente ve quién entregó, qué entregó y quién falta.
class HomeworkReviewScreen extends ConsumerWidget {
  const HomeworkReviewScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final provider = homeworkRosterProvider(id);
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text('ENTREGAS', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(provider.future),
        // Sin lista perezosa: al desplazar no se pierde el comentario que se está escribiendo.
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          child: ref.watch(provider).when(
                skipLoadingOnReload: true,
                loading: () => const SkeletonCard(lines: 4),
                error: (error, _) => AppErrorState(
                  message: apiErrorMessage(error, 'No se pudieron cargar las entregas.'),
                  onRetry: () => ref.invalidate(provider),
                ),
                data: (roster) {
                  final missing = roster.students.where((s) => s.submission == null).toList();
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(roster.title, style: textTheme.headlineMedium?.copyWith(fontSize: 20)),
                      const SizedBox(height: 4),
                      Text(
                        'Hasta: ${dayTimeLabel(roster.submitBy)} · '
                        '${roster.acceptsLate ? 'recibe entregas tardías' : 'no recibe entregas tardías'}',
                        style: small,
                      ),
                      const SizedBox(height: 20),
                      Text('ENTREGARON (${roster.students.length - missing.length})', style: textTheme.labelSmall),
                      const SizedBox(height: 8),
                      if (missing.length == roster.students.length) Text('Todavía nadie entregó.', style: small),
                      for (final s in roster.students)
                        if (s.submission != null)
                          _SubmissionTile(
                            key: ValueKey(s.submission!.id),
                            rosterId: id,
                            name: s.name,
                            submission: s.submission!,
                            canReview: roster.canReview,
                          ),
                      const SizedBox(height: 20),
                      Text('FALTAN (${missing.length})', style: textTheme.labelSmall),
                      const SizedBox(height: 8),
                      if (missing.isEmpty)
                        Text('Entregó todo el curso.', style: small)
                      else
                        Text(missing.map((s) => s.name).join('\n'), style: textTheme.bodyLarge?.copyWith(fontSize: 13.5)),
                      const SizedBox(height: 20),
                      Text(
                        'El estudiante y sus tutores ven tu comentario. Si en un archivo se ve el rostro de alguien, elimínalo.',
                        style: small,
                      ),
                    ],
                  );
                },
              ),
        ),
      ),
    );
  }
}

class _SubmissionTile extends ConsumerStatefulWidget {
  const _SubmissionTile({
    super.key,
    required this.rosterId,
    required this.name,
    required this.submission,
    required this.canReview,
  });

  final String rosterId;
  final String name;
  final HomeworkSubmission submission;
  final bool canReview;

  @override
  ConsumerState<_SubmissionTile> createState() => _SubmissionTileState();
}

class _SubmissionTileState extends ConsumerState<_SubmissionTile> {
  final _feedback = TextEditingController();
  bool _editing = false;
  bool _busy = false;

  @override
  void dispose() {
    _feedback.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action, String done, String fallback) async {
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _busy = true);
    try {
      await action();
      messenger.showSnackBar(SnackBar(content: Text(done)));
      if (!mounted) return;
      setState(() => _editing = false);
      ref.invalidate(homeworkRosterProvider(widget.rosterId));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, fallback))));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _removeDocument() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('¿Eliminar el archivo?'),
        content: Text('El archivo de ${widget.name} se borra y no se puede recuperar. La entrega se conserva.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('CANCELAR')),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text('ELIMINAR', style: TextStyle(color: AppTheme.danger)),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    await _run(
      () => ref.read(homeworkRepositoryProvider).removeDocument(widget.submission.id),
      'Archivo eliminado.',
      'No se pudo eliminar el archivo.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final s = widget.submission;
    return HomeworkBox(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.name, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14.5)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              if (s.late) HomeworkTag('Con retraso', color: AppTheme.warning, soft: AppTheme.warningSoft),
              s.reviewed
                  ? HomeworkTag('Revisada', color: AppTheme.success, soft: AppTheme.successSoft)
                  : HomeworkTag('Por revisar', color: AppTheme.swissBlue, soft: AppTheme.surfaceTint),
            ],
          ),
          const SizedBox(height: 6),
          SubmissionView(
            submission: s,
            openTitle: widget.name,
            load: () => ref.read(homeworkRepositoryProvider).document(s.id),
          ),
          if (widget.canReview && !_editing)
            Wrap(
              spacing: 8,
              children: [
                TextButton.icon(
                  onPressed: _busy
                      ? null
                      : () => setState(() {
                            _feedback.text = s.feedback ?? '';
                            _editing = true;
                          }),
                  icon: const Icon(Icons.chat_bubble_outline_rounded, size: 18),
                  label: Text(s.feedback == null ? 'COMENTAR' : 'CAMBIAR COMENTARIO'),
                ),
                if (s.hasDocument)
                  TextButton(
                    onPressed: _busy ? null : _removeDocument,
                    child: Text('ELIMINAR ARCHIVO', style: TextStyle(color: AppTheme.danger)),
                  ),
              ],
            ),
          if (_editing) ...[
            const SizedBox(height: 8),
            TextField(
              controller: _feedback,
              enabled: !_busy,
              autofocus: true,
              minLines: 2,
              maxLines: 6,
              maxLength: 500,
              decoration: const InputDecoration(labelText: 'Comentario'),
            ),
            Wrap(
              spacing: 8,
              children: [
                ListenableBuilder(
                  listenable: _feedback,
                  builder: (_, __) => ElevatedButton(
                    onPressed: _busy || _feedback.text.trim().isEmpty
                        ? null
                        : () => _run(
                              () => ref.read(homeworkRepositoryProvider).sendFeedback(s.id, _feedback.text),
                              'Comentario enviado.',
                              'No se pudo enviar el comentario.',
                            ),
                    child: const Text('ENVIAR'),
                  ),
                ),
                TextButton(onPressed: _busy ? null : () => setState(() => _editing = false), child: const Text('CANCELAR')),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
