import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../../data/models/director_models.dart';
import '../providers/director_provider.dart';
import '../utils/date_labels.dart';

/// Confirma la respuesta a una solicitud. Devuelve `true` si quedó resuelta.
Future<bool> showResolveRequestSheet(BuildContext context, PendingRequest request, {required bool approve}) async {
  final done = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _ResolveRequestSheet(request: request, approve: approve),
  );
  return done == true;
}

class _ResolveRequestSheet extends ConsumerStatefulWidget {
  const _ResolveRequestSheet({required this.request, required this.approve});

  final PendingRequest request;
  final bool approve;

  @override
  ConsumerState<_ResolveRequestSheet> createState() => _ResolveRequestSheetState();
}

class _ResolveRequestSheetState extends ConsumerState<_ResolveRequestSheet> {
  final _note = TextEditingController();
  late DateTime _until;
  bool _sending = false;
  String? _error;

  PendingRequest get _r => widget.request;
  bool get _needsNote => !widget.approve && _r.kind != RequestKind.justification;
  bool get _needsDate => widget.approve && _r.kind == RequestKind.extension;

  static DateTime _endOfDay(DateTime d) => DateTime(d.year, d.month, d.day, 23, 59);

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    final asked = _r.until;
    // La fecha que pidió el docente; si no indicó o ya pasó, tres días más.
    _until = asked != null && asked.isAfter(now) ? asked : _endOfDay(now.add(const Duration(days: 3)));
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final limit = now.add(const Duration(days: 90));
    final picked = await showDatePicker(
      context: context,
      initialDate: _until,
      firstDate: now,
      lastDate: _until.isAfter(limit) ? _until : limit,
    );
    if (picked != null && mounted) setState(() => _until = _endOfDay(picked));
  }

  Future<void> _send() async {
    if (_needsNote && _note.text.trim().length < 5) {
      setState(() => _error = 'Escribe el motivo: el docente lo recibe en su aviso.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    final list = pendingRequestsProvider(_r.kind);
    try {
      await ref.read(directorRepositoryProvider).resolve(_r, approve: widget.approve, note: _note.text, until: _until);
      HapticFeedback.mediumImpact();
      if (!mounted) return;
      ref.invalidate(list);
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      // Si otra persona ya la resolvió, así sale de la lista.
      ref.invalidate(list);
      setState(() {
        _sending = false;
        _error = apiErrorMessage(e, 'No se pudo resolver la solicitud.');
      });
    }
  }

  String get _consequence => switch ((_r.kind, widget.approve)) {
        (RequestKind.gradeChange, true) =>
          'La nota cambia y queda publicada. El docente recibe un aviso. No se puede deshacer.',
        (RequestKind.gradeChange, false) => 'La nota queda como está. El docente recibe un aviso con el motivo.',
        (RequestKind.extension, true) => 'El docente podrá cargar notas hasta esa fecha. Recibe un aviso.',
        (RequestKind.extension, false) => 'El plazo no cambia. El docente recibe un aviso con el motivo.',
        (RequestKind.justification, true) =>
          'Las faltas y atrasos de esos días pasan a «con licencia». El tutor recibe un aviso. No se puede deshacer.',
        (RequestKind.justification, false) =>
          'Las faltas y atrasos de esos días quedan como están. El tutor recibe un aviso. No se puede deshacer.',
      };

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final approve = widget.approve;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.slateGray);

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: Material(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
        child: SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  approve ? '¿Aprobar la solicitud?' : '¿Rechazar la solicitud?',
                  style: textTheme.headlineMedium?.copyWith(fontSize: 20),
                ),
                const SizedBox(height: 8),
                Text(_r.title, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                if (_r.subtitle.isNotEmpty) Text(_r.subtitle, style: small),
                const SizedBox(height: 12),
                Text(_consequence, style: textTheme.bodyLarge?.copyWith(fontSize: 14, color: AppTheme.inkBlack)),
                if (_needsDate) ...[
                  const SizedBox(height: 16),
                  Text('PLAZO NUEVO', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
                  const SizedBox(height: 6),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: _sending ? null : _pickDate,
                      icon: const Icon(Icons.event_outlined, size: 18),
                      label: Text('Hasta el ${momentLabel(_until)}'),
                    ),
                  ),
                ],
                if (_needsNote) ...[
                  const SizedBox(height: 16),
                  TextField(
                    controller: _note,
                    minLines: 2,
                    maxLines: 4,
                    maxLength: 300,
                    decoration: const InputDecoration(labelText: 'Motivo del rechazo'),
                  ),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(_error!, style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.danger)),
                ],
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    key: const Key('resolve-confirm'),
                    style: approve
                        ? null
                        : FilledButton.styleFrom(backgroundColor: AppTheme.danger, foregroundColor: AppTheme.pureWhite),
                    onPressed: _sending ? null : _send,
                    child: _sending
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : Text(approve ? 'SÍ, APROBAR' : 'SÍ, RECHAZAR'),
                  ),
                ),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: TextButton(
                    onPressed: _sending ? null : () => Navigator.of(context).pop(false),
                    child: const Text('CANCELAR'),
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
