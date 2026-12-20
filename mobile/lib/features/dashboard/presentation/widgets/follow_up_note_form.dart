import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';

/// Nota de seguimiento de un estudiante (asesor de curso y Dirección).
class FollowUpNoteForm extends StatefulWidget {
  const FollowUpNoteForm({super.key, required this.label, required this.hint, required this.onSave});

  final String label;
  final String hint;
  final Future<void> Function(String note) onSave;

  @override
  State<FollowUpNoteForm> createState() => _FollowUpNoteFormState();
}

class _FollowUpNoteFormState extends State<FollowUpNoteForm> {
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
      await widget.onSave(_note.text);
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      _note.clear();
      FocusScope.of(context).unfocus();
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
          decoration: InputDecoration(labelText: widget.label, errorText: _error),
        ),
        Text(
          widget.hint,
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
