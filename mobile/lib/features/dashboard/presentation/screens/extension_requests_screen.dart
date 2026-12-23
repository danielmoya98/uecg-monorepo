import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/grade_extension_request_model.dart';
import '../providers/teacher_courses_provider.dart';
import '../providers/teacher_grades_provider.dart';
import '../providers/teacher_requests_provider.dart';
import '../widgets/attendance_widgets.dart';

/// Prórrogas de notas del docente: pide más plazo a Dirección y ve la respuesta.
class ExtensionRequestsScreen extends ConsumerWidget {
  const ExtensionRequestsScreen({super.key});

  Future<void> _newRequest(BuildContext context, WidgetRef ref) async {
    final sent = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const NewExtensionRequestSheet(),
    );
    if (sent == true) ref.invalidate(myExtensionRequestsProvider);
  }

  Future<void> _cancel(BuildContext context, WidgetRef ref, GradeExtensionRequestModel item) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: const Text('¿Cancelar solicitud?'),
        content: const Text('Dirección ya no la verá como pendiente.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('VOLVER')),
          TextButton(
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('CANCELAR SOLICITUD'),
          ),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(teacherRequestsRepositoryProvider).cancel(item.id);
      ref.invalidate(myExtensionRequestsProvider);
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e))));
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(myExtensionRequestsProvider);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text('PRÓRROGA DE NOTAS', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: AppTheme.swissBlue,
        foregroundColor: AppTheme.onBlue,
        onPressed: () => _newRequest(context, ref),
        icon: const Icon(Icons.add_rounded),
        label: const Text('NUEVA SOLICITUD'),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(myExtensionRequestsProvider.future),
        child: state.when(
          loading: () => const Padding(
            padding: EdgeInsets.all(24),
            child: Column(children: [SkeletonCard(lines: 3), SizedBox(height: 16), SkeletonCard(lines: 3)]),
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(24),
            children: [
              AppErrorState(
                message: apiErrorMessage(error, 'No se pudieron cargar tus solicitudes.'),
                onRetry: () => ref.invalidate(myExtensionRequestsProvider),
              ),
            ],
          ),
          data: (items) => items.isEmpty
              ? ListView(
                  padding: const EdgeInsets.all(24),
                  children: const [
                    AppEmptyState(
                      pose: KunturPose.rest,
                      title: 'SIN SOLICITUDES',
                      message:
                          'Si el trimestre cerró y necesitas más plazo para cargar notas, pide una prórroga a Dirección.',
                    ),
                  ],
                )
              : ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(24, 16, 24, 96),
                  children: [for (final item in items) _RequestCard(item: item, onCancel: () => _cancel(context, ref, item))],
                ),
        ),
      ),
    );
  }
}

class _RequestCard extends StatelessWidget {
  const _RequestCard({required this.item, required this.onCancel});

  final GradeExtensionRequestModel item;
  final VoidCallback onCancel;

  static String _date(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (color, soft) = switch (item.status) {
      'APPROVED' => (AppTheme.success, AppTheme.successSoft),
      'REJECTED' => (AppTheme.danger, AppTheme.dangerSoft),
      'CANCELLED' => (AppTheme.slateGray, AppTheme.surfaceTint),
      _ => (AppTheme.warning, AppTheme.warningSoft),
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  item.courseLabel ?? 'TODAS MIS MATERIAS',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              const SizedBox(width: 8),
              StatusPill(text: item.statusLabel, color: color, soft: soft),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${item.trimesterName} · enviada el ${_date(item.createdAt)}'
            '${item.requestedUntil != null ? ' · hasta ${_date(item.requestedUntil!)}' : ''}',
            style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray),
          ),
          const SizedBox(height: 10),
          Text(item.reason, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
          if (item.resolutionNote != null && item.resolutionNote!.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              child: Text(
                '${item.resolvedByName != null ? '${item.resolvedByName}: ' : ''}${item.resolutionNote}',
                style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: color),
              ),
            ),
          ],
          if (item.isPending)
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
                onPressed: onCancel,
                child: const Text('CANCELAR'),
              ),
            ),
        ],
      ),
    );
  }
}

/// Formulario de nueva solicitud (trimestre, materia opcional, motivo, fecha).
class NewExtensionRequestSheet extends ConsumerStatefulWidget {
  const NewExtensionRequestSheet({super.key});

  @override
  ConsumerState<NewExtensionRequestSheet> createState() => _NewExtensionRequestSheetState();
}

class _NewExtensionRequestSheetState extends ConsumerState<NewExtensionRequestSheet> {
  final _reason = TextEditingController();
  String? _trimesterId;
  String? _assignmentId; // null = todas mis materias
  DateTime? _until;
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _until ?? now.add(const Duration(days: 3)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );
    if (picked != null) setState(() => _until = picked);
  }

  Future<void> _submit(String defaultTrimesterId) async {
    final reason = _reason.text.trim();
    if (reason.length < 10) {
      setState(() => _error = 'Explica el motivo con al menos 10 caracteres.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ref.read(teacherRequestsRepositoryProvider).createExtensionRequest(
            trimesterId: _trimesterId ?? defaultTrimesterId,
            teacherAssignmentId: _assignmentId,
            reason: reason,
            // Hasta el final del día elegido.
            requestedUntil: _until == null ? null : DateTime(_until!.year, _until!.month, _until!.day, 23, 59),
          );
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      Navigator.of(context).pop(true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Solicitud enviada. Dirección fue notificada.')),
      );
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, 'No se pudo enviar la solicitud.'));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final year = ref.watch(teacherYearProvider).value;
    final courses = (ref.watch(teacherCoursesProvider).value ?? const []).where((c) => c.subjectName != null).toList();
    final trimesters = year?.trimesters ?? const [];
    final defaultTrimester = year?.defaultTrimester;
    final selectedTrimester = _trimesterId ?? defaultTrimester?.id;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: Container(
        decoration: BoxDecoration(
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
                Text('SOLICITAR PRÓRROGA', style: textTheme.labelSmall),
                const SizedBox(height: 14),
                if (trimesters.isEmpty)
                  Text('No hay una gestión vigente cargada.', style: textTheme.bodyLarge)
                else ...[
                  Text('TRIMESTRE', style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      for (final t in trimesters)
                        ChoiceChip(
                          label: Text(t.label),
                          selected: selectedTrimester == t.id,
                          onSelected: (_) => setState(() => _trimesterId = t.id),
                        ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Text('MATERIA', style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
                  const SizedBox(height: 6),
                  DropdownButtonFormField<String?>(
                    initialValue: _assignmentId,
                    isExpanded: true,
                    items: [
                      const DropdownMenuItem<String?>(value: null, child: Text('Todas mis materias')),
                      for (final c in courses)
                        DropdownMenuItem<String?>(value: c.id, child: Text(c.displayName, overflow: TextOverflow.ellipsis)),
                    ],
                    onChanged: (v) => setState(() => _assignmentId = v),
                  ),
                  const SizedBox(height: 14),
                  Text('MOTIVO', style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _reason,
                    minLines: 3,
                    maxLines: 5,
                    maxLength: 1000,
                    decoration: const InputDecoration(hintText: 'Ej. Licencia médica del 10 al 17 de noviembre.'),
                  ),
                  const SizedBox(height: 6),
                  OutlinedButton.icon(
                    onPressed: _pickDate,
                    icon: const Icon(Icons.event_rounded, size: 18),
                    label: Text(_until == null
                        ? 'FECHA LÍMITE QUE NECESITO (OPCIONAL)'
                        : 'HASTA EL ${_until!.day.toString().padLeft(2, '0')}/${_until!.month.toString().padLeft(2, '0')}/${_until!.year}'),
                  ),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(_error!, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.danger)),
                ],
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: _sending || selectedTrimester == null ? null : () => _submit(selectedTrimester),
                    child: _sending
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Text('ENVIAR A DIRECCIÓN'),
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
