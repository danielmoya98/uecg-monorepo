import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../providers/teacher_grades_provider.dart';
import '../providers/teacher_requests_provider.dart';

Future<bool?> showReportIncidentSheet(BuildContext context, {required String studentId, required String studentName}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => ReportIncidentSheet(studentId: studentId, studentName: studentName),
  );
}

/// Reporte de incidente de conducta de un estudiante. Queda como falta
/// pendiente de revisión en el kárdex disciplinario; la sanción la decide Regencia/Dirección.
class ReportIncidentSheet extends ConsumerStatefulWidget {
  const ReportIncidentSheet({super.key, required this.studentId, required this.studentName});

  final String studentId;
  final String studentName;

  @override
  ConsumerState<ReportIncidentSheet> createState() => _ReportIncidentSheetState();
}

class _ReportIncidentSheetState extends ConsumerState<ReportIncidentSheet> {
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _location = TextEditingController();
  String _fault = 'LEVE';
  bool _sending = false;
  String? _error;

  static const _faults = {'LEVE': 'LEVE', 'GRAVE': 'GRAVE', 'MUY_GRAVE': 'MUY GRAVE'};

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    _location.dispose();
    super.dispose();
  }

  Future<void> _submit(String yearId) async {
    if (_title.text.trim().isEmpty) {
      setState(() => _error = 'Escribe un título breve del incidente.');
      return;
    }
    if (_description.text.trim().length < 10) {
      setState(() => _error = 'Describe los hechos con al menos 10 caracteres.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref.read(teacherRequestsRepositoryProvider).reportIncident(
            studentId: widget.studentId,
            academicYearId: yearId,
            faultType: _fault,
            title: _title.text,
            description: _description.text,
            location: _location.text,
          );
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      Navigator.of(context).pop(true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Incidente reportado. Regencia lo revisará.')),
      );
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, 'No se pudo registrar el incidente.'));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final year = ref.watch(teacherYearProvider);

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        decoration: const BoxDecoration(
          color: AppTheme.pureWhite,
          borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
        ),
        padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
        child: SafeArea(
          top: false,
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
                Text('REPORTAR INCIDENTE', style: textTheme.labelSmall),
                const SizedBox(height: 4),
                Text(widget.studentName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  children: [
                    for (final e in _faults.entries)
                      ChoiceChip(
                        label: Text(e.value),
                        selected: _fault == e.key,
                        onSelected: (_) => setState(() => _fault = e.key),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(controller: _title, maxLength: 120, decoration: const InputDecoration(labelText: 'Título')),
                TextField(
                  controller: _description,
                  minLines: 3,
                  maxLines: 5,
                  decoration: const InputDecoration(labelText: 'Qué ocurrió'),
                ),
                const SizedBox(height: 8),
                TextField(controller: _location, decoration: const InputDecoration(labelText: 'Lugar (opcional)')),
                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(_error!, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.danger)),
                ],
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _sending || year.value == null ? null : () => _submit(year.value!.id),
                    child: _sending
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Text('REPORTAR'),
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
