import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/documents/document_attachment.dart';
import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/teacher_grades_models.dart';
import '../providers/continuous_provider.dart';

/// Pide a Dirección corregir una nota de un trimestre cerrado.
Future<bool?> showGradeChangeRequestSheet(BuildContext context, {required GradeSheetRow row}) =>
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (_) => GradeChangeRequestSheet(row: row),
    );

class GradeChangeRequestSheet extends ConsumerStatefulWidget {
  const GradeChangeRequestSheet({super.key, required this.row, this.picker = pickDocument});

  final GradeSheetRow row;
  final DocumentPicker picker;

  @override
  ConsumerState<GradeChangeRequestSheet> createState() => _GradeChangeRequestSheetState();
}

class _GradeChangeRequestSheetState extends ConsumerState<GradeChangeRequestSheet> {
  late final Map<GradeField, TextEditingController> _ctrl = {
    for (final f in GradeField.values) f: TextEditingController(text: widget.row.scoreOf(f)?.toString() ?? ''),
  };
  final _reason = TextEditingController();
  Uint8List? _document;
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    for (final c in _ctrl.values) {
      c.dispose();
    }
    _reason.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final proposed = <GradeField, int?>{};
    for (final f in GradeField.values) {
      final text = _ctrl[f]!.text.trim();
      final v = text.isEmpty ? null : int.tryParse(text);
      if (text.isNotEmpty && (v == null || v < 0 || v > f.max)) {
        setState(() => _error = '${f.label} debe estar entre 0 y ${f.max}.');
        return;
      }
      if (v != widget.row.scoreOf(f)) proposed[f] = v;
    }
    if (proposed.values.whereType<int>().isEmpty) {
      setState(() => _error = 'Cambia al menos una nota.');
      return;
    }
    if (_reason.text.trim().length < 10) {
      setState(() => _error = 'Explica el motivo (mínimo 10 caracteres).');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(continuousRepositoryProvider).requestGradeChange(
            gradeId: widget.row.gradeId!,
            reason: _reason.text,
            ser: proposed[GradeField.ser],
            saber: proposed[GradeField.saber],
            hacer: proposed[GradeField.hacer],
            auto: proposed[GradeField.auto],
            document: _document,
          );
      ref.invalidate(myGradeChangeRequestsProvider);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() {
        _saving = false;
        _error = apiErrorMessage(e, 'No se pudo enviar la solicitud');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Material(
      color: AppTheme.pureWhite,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg))),
      child: Padding(
        padding: EdgeInsets.fromLTRB(24, 20, 24, 24 + MediaQuery.viewInsetsOf(context).bottom),
        child: SingleChildScrollView(
          child: Column(
            key: const Key('grade-change-sheet'),
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('SOLICITAR CAMBIO DE NOTA', style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
              const SizedBox(height: 6),
              Text(widget.row.fullName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text('El trimestre está cerrado: Dirección revisa y aprueba o rechaza el cambio.',
                  style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
              const SizedBox(height: 16),
              Row(
                children: [
                  for (final f in GradeField.values) ...[
                    Expanded(
                      child: TextField(
                        key: Key('change-${f.name}'),
                        controller: _ctrl[f],
                        textAlign: TextAlign.center,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        decoration: InputDecoration(labelText: '${f.label} /${f.max}', isDense: true),
                      ),
                    ),
                    if (f != GradeField.values.last) const SizedBox(width: 8),
                  ],
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('change-reason'),
                controller: _reason,
                minLines: 2,
                maxLines: 4,
                decoration: const InputDecoration(labelText: 'Motivo', hintText: 'Ej. error al transcribir el examen del HACER'),
              ),
              const SizedBox(height: 4),
              DocumentAttachmentField(
                label: 'ADJUNTAR RESPALDO (OPCIONAL)',
                value: _document,
                enabled: !_saving,
                picker: widget.picker,
                onChanged: (bytes) => setState(() => _document = bytes),
              ),
              if (_error != null) ...[
                const SizedBox(height: 10),
                Text(_error!, style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  key: const Key('change-send'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.onBlue,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: _saving ? null : _send,
                  child: Text(_saving ? 'ENVIANDO…' : 'ENVIAR A DIRECCIÓN'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
