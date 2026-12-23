import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/documents/document_attachment.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/kuntur.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../data/models/homework_models.dart';
import '../providers/agenda_provider.dart';
import '../providers/homework_provider.dart';
import '../utils/date_labels.dart';
import '../widgets/homework_widgets.dart';

/// Tareas que se entregan por la app: del estudiante en sesión o de un hijo.
class HomeworkScreen extends ConsumerWidget {
  const HomeworkScreen({super.key, this.childId, this.childName});

  final String? childId;
  final String? childName;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final provider = homeworkProvider(childId);
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text(childName == null ? tr('MIS TAREAS') : tr('TAREAS · {nombre}', {'nombre': childName!.toUpperCase()}), style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(provider.future),
        child: ref.watch(provider).when(
              loading: () => ListView(
                padding: const EdgeInsets.all(24),
                children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 2)],
              ),
              error: (error, _) => ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(24),
                children: [
                  AppErrorState(
                    message: apiErrorMessage(error, tr('No se pudieron cargar las tareas.')),
                    onRetry: () => ref.invalidate(provider),
                  ),
                ],
              ),
              data: (items) {
                final now = DateTime.now();
                // Lo pendiente primero, y de eso lo que vence antes.
                final pending = items.where((h) => h.submission == null && h.isOpen(now)).toList().reversed;
                final rest = items.where((h) => h.submission != null || !h.isOpen(now));
                final rows = <Object>[
                  if (pending.isNotEmpty) tr('POR ENTREGAR'),
                  ...pending,
                  if (rest.isNotEmpty) tr('ANTERIORES Y ENTREGADAS'),
                  ...rest,
                ];
                if (rows.isEmpty) {
                  return ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(24),
                    children: [
                      AppEmptyState(
                        pose: KunturPose.rest,
                        title: tr('Nada por ahora'),
                        message: tr('Aquí aparecerán las tareas que los docentes pidan entregar por la app.'),
                      ),
                    ],
                  );
                }
                return ListView.builder(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
                  itemCount: rows.length,
                  itemBuilder: (context, i) {
                    final row = rows[i];
                    if (row is! Homework) {
                      return Padding(
                        padding: const EdgeInsets.only(top: 16, bottom: 8),
                        child: Text('$row', style: textTheme.labelSmall?.copyWith(color: AppTheme.slateGray)),
                      );
                    }
                    return HomeworkBox(
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(builder: (_) => HomeworkDetailScreen(id: row.id, childId: childId)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(row.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700, fontSize: 14.5)),
                          Text(
                            tr('{materia} · hasta: {fecha}', {'materia': row.subject, 'fecha': dayTimeLabel(row.submitBy)}),
                            style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray),
                          ),
                          const SizedBox(height: 8),
                          HomeworkTag.of(row, now: now),
                        ],
                      ),
                    );
                  },
                );
              },
            ),
      ),
    );
  }
}

/// Una tarea: el estudiante la entrega; su tutor solo mira.
class HomeworkDetailScreen extends ConsumerWidget {
  const HomeworkDetailScreen({super.key, required this.id, this.childId, this.picker = pickDocument});

  final String id;
  final String? childId;
  final DocumentPicker picker;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final provider = homeworkProvider(childId);
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        title: Text(tr('TAREA'), style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        child: ref.watch(provider).when(
              skipLoadingOnReload: true,
              loading: () => const SkeletonCard(lines: 4),
              error: (error, _) => AppErrorState(
                message: apiErrorMessage(error, tr('No se pudo cargar la tarea.')),
                onRetry: () => ref.invalidate(provider),
              ),
              data: (items) {
                final h = items.where((e) => e.id == id).firstOrNull;
                if (h == null) return Text(tr('Esa tarea ya no está disponible.'), style: small);
                final s = h.submission;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(h.title, style: textTheme.headlineMedium?.copyWith(fontSize: 20)),
                    const SizedBox(height: 4),
                    Text(h.subject, style: small),
                    Text(tr('Hasta: {fecha}', {'fecha': dayTimeLabel(h.submitBy)}), style: small?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 10),
                    HomeworkTag.of(h),
                    if (h.notes != null) ...[
                      const SizedBox(height: 12),
                      Text(h.notes!, style: textTheme.bodyLarge?.copyWith(fontSize: 14)),
                    ],
                    if (s != null) ...[
                      const Divider(height: 32),
                      SubmissionView(
                        submission: s,
                        openTitle: h.title,
                        load: () => ref.read(homeworkRepositoryProvider).document(s.id),
                      ),
                    ],
                    if (h.canSubmit) ...[
                      const Divider(height: 32),
                      // Al entregar cambia la fecha: el formulario empieza de nuevo con lo guardado.
                      _SubmitForm(key: ValueKey(s?.submittedAt), homework: h, picker: picker),
                    ],
                  ],
                );
              },
            ),
      ),
    );
  }
}

class _SubmitForm extends ConsumerStatefulWidget {
  const _SubmitForm({super.key, required this.homework, required this.picker});

  final Homework homework;
  final DocumentPicker picker;

  @override
  ConsumerState<_SubmitForm> createState() => _SubmitFormState();
}

class _SubmitFormState extends ConsumerState<_SubmitForm> {
  late final HomeworkSubmission? _previous = widget.homework.submission;
  late final _text = TextEditingController(text: _previous?.text ?? '');
  Uint8List? _document;
  bool _removeOld = false;
  bool _sending = false;
  String? _error;

  bool get _changed => _text.text.trim() != (_previous?.text ?? '') || _document != null || _removeOld;

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final keepsOld = _previous?.hasDocument == true && !_removeOld;
    if (_text.text.trim().isEmpty && _document == null && !keepsOld) {
      setState(() => _error = tr('Escribe algo o adjunta un documento.'));
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      _sending = true;
      _error = null;
    });
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref
          .read(homeworkRepositoryProvider)
          .submit(widget.homework.id, text: _text.text, document: _document, removeDocument: _removeOld);
      messenger.showSnackBar(SnackBar(content: Text(tr('Tarea entregada.'))));
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      ref.invalidate(homeworkProvider(null));
      ref.invalidate(agendaProvider(null));
      setState(() {
        _document = null;
        _removeOld = false;
      });
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, tr('No se pudo entregar la tarea.')));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _confirmLeave() async {
    final navigator = Navigator.of(context);
    final leave = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(tr('¿Salir sin entregar?')),
        content: Text(tr('Se pierde lo que escribiste o adjuntaste.')),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(tr('SEGUIR AQUÍ'))),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(tr('SALIR'), style: TextStyle(color: AppTheme.danger)),
          ),
        ],
      ),
    );
    if (leave == true) navigator.pop();
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final late = DateTime.now().isAfter(widget.homework.submitBy);
    return PopScope(
      canPop: !_changed && !_sending,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && !_sending) _confirmLeave();
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(_previous == null ? tr('TU ENTREGA') : tr('CAMBIAR TU ENTREGA'), style: textTheme.labelSmall),
          const SizedBox(height: 4),
          Text(
            late
                ? tr('El plazo ya pasó: quedará como entregada con retraso.')
                : tr('Puedes cambiarla hasta: {fecha}.', {'fecha': dayTimeLabel(widget.homework.submitBy)}),
            style: small,
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _text,
            enabled: !_sending,
            minLines: 4,
            maxLines: 12,
            maxLength: 4000,
            decoration: InputDecoration(labelText: tr('Tu respuesta'), alignLabelWithHint: true),
          ),
          const SizedBox(height: 8),
          if (_previous?.hasDocument == true && _document == null)
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              value: !_removeOld,
              onChanged: _sending ? null : (keep) => setState(() => _removeOld = keep == false),
              title: Text(tr('Conservar el archivo que ya entregué')),
            ),
          DocumentAttachmentField(
            label: _previous?.hasDocument == true ? tr('CAMBIAR EL ARCHIVO') : tr('ADJUNTAR FOTO DE LA HOJA O PDF'),
            value: _document,
            enabled: !_sending,
            picker: widget.picker,
            onChanged: (bytes) => setState(() => _document = bytes),
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(_error!, style: small?.copyWith(color: AppTheme.danger)),
          ],
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _sending || !_changed ? null : _submit,
              child: _sending
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : Text(_previous == null ? tr('ENTREGAR TAREA') : tr('GUARDAR CAMBIOS'), textAlign: TextAlign.center),
            ),
          ),
        ],
      ),
    );
  }
}
