import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/documents/document_attachment.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../providers/guardian_providers.dart';
import '../utils/time_utils.dart';

Future<void> showJustificationRequestSheet(
  BuildContext context,
  String childId, {
  DateTime? initialDate,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => JustificationRequestSheet(childId: childId, initialDate: initialDate),
  );
}

/// Formulario para solicitar la justificación de una ausencia
/// (`POST /guardians/students/:id/justifications`). Queda pendiente de revisión.
class JustificationRequestSheet extends ConsumerStatefulWidget {
  const JustificationRequestSheet({super.key, required this.childId, this.initialDate, this.picker = pickDocument});

  final String childId;
  final DocumentPicker picker;

  /// Fecha sugerida (por ejemplo, la de la falta que se quiere justificar).
  final DateTime? initialDate;

  @override
  ConsumerState<JustificationRequestSheet> createState() => _JustificationRequestSheetState();
}

class _JustificationRequestSheetState extends ConsumerState<JustificationRequestSheet> {
  final _formKey = GlobalKey<FormState>();
  final _reasonCtrl = TextEditingController();
  late DateTime _start;
  late DateTime _end;
  Uint8List? _document;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    final base = widget.initialDate ?? DateTime.now();
    _start = DateTime(base.year, base.month, base.day);
    _end = _start;
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  String _fmt(DateTime d) => '${d.day} ${TimeUtils.shortMonth(d.month)} ${d.year}';

  /// Primera fecha seleccionable: la falta más antigua aún en plazo.
  DateTime _firstDate(DateTime? earliest) {
    final now = DateTime.now();
    if (earliest != null) return DateTime(earliest.year, earliest.month, earliest.day);
    final fallback = DateTime(now.year, now.month - 2, 1);
    return fallback.isAfter(_start) ? DateTime(_start.year, _start.month, 1) : fallback;
  }

  Future<void> _pick({required bool isStart}) async {
    final now = DateTime.now();
    final first = _firstDate(ref.read(justificationEarliestDateProvider(widget.childId)).value);
    DateTime clamp(DateTime d) => d.isBefore(first) ? first : d;
    final picked = await showDatePicker(
      context: context,
      initialDate: clamp(isStart ? _start : _end),
      firstDate: first,
      lastDate: DateTime(now.year, now.month + 1, now.day),
    );
    if (picked == null) return;
    setState(() {
      if (isStart) {
        _start = picked;
        if (_end.isBefore(_start)) _end = _start;
      } else {
        _end = picked;
        if (_start.isAfter(_end)) _start = _end;
      }
    });
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _submitting = true);
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    try {
      await ref.read(guardianRepositoryProvider).requestJustification(
            widget.childId,
            startDate: _start,
            endDate: _end,
            reason: _reasonCtrl.text.trim(),
            document: _document,
          );
      ref.invalidate(childJustificationsProvider(widget.childId));
      if (!mounted) return;
      navigator.pop();
      messenger.showSnackBar(
        SnackBar(content: Text(tr('Solicitud enviada. Regencia la revisará.'))),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, tr('No se pudo enviar la solicitud.')))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final earliest = ref.watch(justificationEarliestDateProvider(widget.childId)).value;
    final outOfTime = earliest != null && _start.isBefore(DateTime(earliest.year, earliest.month, earliest.day));

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: Container(
        decoration: BoxDecoration(
          color: AppTheme.pureWhite,
          borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
        ),
        padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
        child: Form(
          key: _formKey,
          // En celulares chicos, o con el teclado abierto, el formulario se desplaza.
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(color: AppTheme.lineGray, borderRadius: BorderRadius.circular(2)),
                  ),
                ),
                const SizedBox(height: 18),
                Text(tr('SOLICITAR JUSTIFICACIÓN'), style: textTheme.labelSmall),
                const SizedBox(height: 6),
                Text(
                  tr('Indica los días de ausencia y el motivo. Regencia revisará la solicitud.'),
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
                ),
                if (earliest != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: outOfTime ? AppTheme.dangerSoft : AppTheme.surfaceTint,
                      borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                    ),
                    child: Text(
                      outOfTime
                          ? tr('Esa falta ya está fuera del plazo de 5 días hábiles. '
                              'Solo puedes justificar desde el {fecha}; para fechas anteriores acude a Regencia.', {'fecha': _fmt(earliest)})
                          : tr('Plazo: 5 días hábiles después de la falta. Hoy puedes justificar desde el {fecha}.', {'fecha': _fmt(earliest)}),
                      style: textTheme.bodyLarge?.copyWith(
                        fontSize: 12,
                        color: outOfTime ? AppTheme.danger : AppTheme.slateGray,
                      ),
                    ),
                  ),
                ],
                const SizedBox(height: 18),
                Row(
                  children: [
                    Expanded(child: _DateField(label: tr('DESDE'), value: _fmt(_start), onTap: () => _pick(isStart: true))),
                    const SizedBox(width: 12),
                    Expanded(child: _DateField(label: tr('HASTA'), value: _fmt(_end), onTap: () => _pick(isStart: false))),
                  ],
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _reasonCtrl,
                  maxLines: 3,
                  maxLength: 500,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: InputDecoration(labelText: tr('Motivo'), alignLabelWithHint: true),
                  validator: (v) => (v == null || v.trim().length < 5) ? tr('Escribe al menos 5 caracteres.') : null,
                ),
                const SizedBox(height: 4),
                DocumentAttachmentField(
                  label: tr('ADJUNTAR CERTIFICADO (OPCIONAL)'),
                  value: _document,
                  enabled: !_submitting,
                  picker: widget.picker,
                  onChanged: (bytes) => setState(() => _document = bytes),
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _submitting || outOfTime ? null : _submit,
                    child: _submitting
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : Text(tr('ENVIAR SOLICITUD')),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DateField extends StatelessWidget {
  const _DateField({required this.label, required this.value, required this.onTap});

  final String label;
  final String value;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return InkWell(
      borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppTheme.surfaceTint,
          borderRadius: BorderRadius.circular(AppTheme.radiusSm),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
            const SizedBox(height: 4),
            Text(value, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          ],
        ),
      ),
    );
  }
}
