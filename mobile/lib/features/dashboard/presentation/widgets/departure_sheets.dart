import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/departure_models.dart';
import '../../data/repositories/portero_repository.dart';
import '../providers/portero_provider.dart';
import 'offline_card_sheet.dart';
import 'portero_widgets.dart';

/// Abre una hoja inferior con el marco del portero.
Future<T?> showPorteroSheet<T>(BuildContext context, Widget child) => showModalBottomSheet<T>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (_) => PorteroSheetFrame(child: child),
    );

/// Pide el código QR a mano (cámara dañada, carnet impreso borroso, escritorio).
Future<String?> askManualCode(BuildContext context, {required String title}) {
  final controller = TextEditingController();
  return showDialog<String>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      title: Text(title),
      content: TextField(
        key: const Key('portero-manual-code'),
        controller: controller,
        autofocus: true,
        minLines: 1,
        maxLines: 3,
        decoration: const InputDecoration(
          labelText: 'Código del carnet o pase',
          helperText: 'El texto que contiene el QR',
        ),
        onSubmitted: (v) => Navigator.of(dialogContext).pop(v.trim()),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('CANCELAR')),
        TextButton(
          key: const Key('portero-manual-submit'),
          onPressed: () => Navigator.of(dialogContext).pop(controller.text.trim()),
          child: const Text('VERIFICAR'),
        ),
      ],
    ),
  ).then((value) => (value == null || value.isEmpty) ? null : value);
}

// ─────────────────────────────────────────────────────────────────────────
// Registro de salida
// ─────────────────────────────────────────────────────────────────────────

/// Hoja de salida: quién retira, confirmación y comprobante.
class DepartureSheet extends ConsumerStatefulWidget {
  const DepartureSheet({super.key, required this.result});

  final DepartureScanResult result;

  @override
  ConsumerState<DepartureSheet> createState() => _DepartureSheetState();
}

class _DepartureSheetState extends ConsumerState<DepartureSheet> {
  final _ciCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  int? _selected; // índice en _choices
  bool _saving = false;
  String? _error;
  DepartureReceipt? _receipt;

  late final List<PickupOption> _choices = [
    ...widget.result.options,
    if (widget.result.canLeaveAlone)
      PickupOption(
        type: DepartureType.autonomous,
        name: widget.result.student.fullName,
        relationship: 'ESTUDIANTE',
        allowed: true,
      ),
  ];

  @override
  void initState() {
    super.initState();
    // Si solo hay una opción habilitada se preselecciona (caso típico: pase temporal).
    final allowed = [for (var i = 0; i < _choices.length; i++) if (_choices[i].allowed) i];
    if (allowed.length == 1) _select(allowed.first);
  }

  @override
  void dispose() {
    _ciCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  void _select(int index) {
    _selected = index;
    _ciCtrl.text = _choices[index].ci ?? '';
    _error = null;
  }

  Future<void> _confirm() async {
    final index = _selected;
    if (index == null) return;
    final option = _choices[index];
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final receipt = await ref.read(porteroRepositoryProvider).recordDeparture(
            studentId: widget.result.student.id,
            type: option.type,
            pickedUpByName: option.name,
            relationship: option.relationship,
            pickedUpByCi: _ciCtrl.text,
            temporaryPassId: option.passId,
            notes: _notesCtrl.text,
          );
      if (!mounted) return;
      refreshPorteroData(ref);
      setState(() {
        _saving = false;
        _receipt = receipt;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = apiErrorMessage(e, 'No se pudo registrar la salida');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final receipt = _receipt;
    if (receipt != null) return _ReceiptView(receipt: receipt);

    final textTheme = Theme.of(context).textTheme;
    final r = widget.result;
    final student = r.student;

    return Column(
      key: const Key('departure-sheet'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        const SheetHandle(),
        ScannedStudentHeader(student: student),
        const SizedBox(height: 16),
        if (r.isTemporaryPass) ...[
          _passBanner(r),
          const SizedBox(height: 12),
        ] else if (student.isPrimaria)
          PorteroBanner(
            icon: Icons.child_care_rounded,
            text: 'Primaria: solo puede salir acompañado por un tutor autorizado o con pase temporal.',
            color: AppTheme.warning,
            soft: AppTheme.warningSoft,
          )
        else if (r.canLeaveAlone)
          PorteroBanner(
            icon: Icons.verified_user_outlined,
            text: 'Los tutores autorizaron que salga solo (retiro autónomo).',
            color: AppTheme.success,
            soft: AppTheme.successSoft,
          )
        else if (r.blockedReason != null)
          PorteroBanner(
            icon: Icons.info_outline_rounded,
            text: r.blockedReason!,
            color: AppTheme.slateGray,
            soft: AppTheme.surfaceTint,
          ),
        const SizedBox(height: 20),
        Text('¿QUIÉN RETIRA?', style: textTheme.labelSmall?.copyWith(fontSize: 10.5, color: AppTheme.slateGray)),
        const SizedBox(height: 10),
        if (_choices.isEmpty)
          PorteroBanner(
            icon: Icons.block_rounded,
            text: 'No hay personas habilitadas para retirar a este estudiante. Comunícate con Dirección.',
            color: AppTheme.danger,
            soft: AppTheme.dangerSoft,
          )
        else
          for (var i = 0; i < _choices.length; i++)
            _OptionCard(
              key: Key('departure-option-$i'),
              option: _choices[i],
              selected: _selected == i,
              onTap: _choices[i].allowed && !_saving ? () => setState(() => _select(i)) : null,
            ),
        if (_selected != null) ...[
          const SizedBox(height: 8),
          TextField(
            key: const Key('departure-ci'),
            controller: _ciCtrl,
            enabled: !_saving,
            decoration: const InputDecoration(labelText: 'C.I. de quien retira (opcional)'),
          ),
          const SizedBox(height: 8),
          TextField(
            key: const Key('departure-notes'),
            controller: _notesCtrl,
            enabled: !_saving,
            maxLength: 300,
            decoration: const InputDecoration(labelText: 'Observaciones (opcional)', counterText: ''),
          ),
        ],
        if (_error != null) ...[
          const SizedBox(height: 12),
          PorteroBanner(icon: Icons.error_outline_rounded, text: _error!, color: AppTheme.danger, soft: AppTheme.dangerSoft),
        ],
        const SizedBox(height: 20),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            key: const Key('departure-confirm'),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.swissBlue,
              foregroundColor: AppTheme.onBlue,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            ),
            onPressed: _selected == null || _saving ? null : _confirm,
            icon: _saving
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: AppTheme.onBlue))
                : const Icon(Icons.logout_rounded, size: 18),
            label: Text(_saving ? 'REGISTRANDO…' : 'REGISTRAR SALIDA',
                style: const TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.2)),
          ),
        ),
      ],
    );
  }

  Widget _passBanner(DepartureScanResult r) {
    final requested = r.requestedBy == null ? '' : ' Solicitado por ${PorteroFormat.titleCase(r.requestedBy!)}.';
    return switch (r.passStatus) {
      'ACTIVE' => PorteroBanner(
          icon: Icons.verified_rounded,
          text: 'Pase temporal vigente.$requested',
          color: AppTheme.success,
          soft: AppTheme.successSoft,
        ),
      'USED' => PorteroBanner(
          icon: Icons.block_rounded,
          text: 'Este pase ya fue utilizado. No permite otra salida.',
          color: AppTheme.danger,
          soft: AppTheme.dangerSoft,
        ),
      'CANCELLED' => PorteroBanner(
          icon: Icons.cancel_outlined,
          text: 'El tutor canceló este pase.',
          color: AppTheme.danger,
          soft: AppTheme.dangerSoft,
        ),
      _ => PorteroBanner(
          icon: Icons.timer_off_outlined,
          text: 'El pase venció. Pide al tutor que genere uno nuevo.',
          color: AppTheme.danger,
          soft: AppTheme.dangerSoft,
        ),
    };
  }
}

class ScannedStudentHeader extends StatelessWidget {
  const ScannedStudentHeader({super.key, required this.student});

  final ScannedStudent student;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final name = PorteroFormat.titleCase(student.fullName);
    return Row(
      children: [
        Container(
          width: 52,
          height: 52,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: AppTheme.swissBlue),
          child: Text(
            PorteroFormat.initials(name),
            style: textTheme.titleMedium?.copyWith(color: AppTheme.onBlue, fontWeight: FontWeight.w800),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(name, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: AppTheme.inkBlack, fontSize: 17)),
              const SizedBox(height: 2),
              Text(student.classroom, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
              if (student.rudeCode != null)
                Text('RUDE ${student.rudeCode}', style: textTheme.bodyLarge?.copyWith(fontSize: 11.5)),
            ],
          ),
        ),
      ],
    );
  }
}

class _OptionCard extends StatelessWidget {
  const _OptionCard({super.key, required this.option, required this.selected, this.onTap});

  final PickupOption option;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final disabled = !option.allowed;
    final type = option.type;
    final details = <String>[
      PorteroFormat.titleCase(option.relationship),
      if (option.ci != null) 'C.I. ${option.ci}',
      if (option.phone != null) option.phone!,
      if (option.validUntil != null) 'Vence ${PorteroFormat.time(option.validUntil)}',
    ];

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: selected ? AppTheme.surfaceTint : AppTheme.pureWhite,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppTheme.radiusSm),
          side: BorderSide(color: selected ? AppTheme.swissBlue : AppTheme.lineGray, width: selected ? 1.5 : 1),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(AppTheme.radiusSm),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: disabled ? AppTheme.dangerSoft : type.soft,
                    borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                  ),
                  child: Icon(disabled ? Icons.block_rounded : type.icon, size: 20, color: disabled ? AppTheme.danger : type.color),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        PorteroFormat.titleCase(option.name),
                        style: textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: disabled ? AppTheme.slateGray : AppTheme.inkBlack,
                          fontSize: 14,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(details.join(' · '), style: textTheme.bodyLarge?.copyWith(fontSize: 11.5)),
                      if (disabled)
                        Text(
                          type == DepartureType.temporaryPass ? 'Pase no utilizable' : 'Sin permiso de retiro',
                          style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, color: AppTheme.danger, fontWeight: FontWeight.w600),
                        )
                      else if (option.note != null)
                        Text(option.note!, style: textTheme.bodyLarge?.copyWith(fontSize: 11.5, fontStyle: FontStyle.italic)),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                if (!disabled)
                  Icon(
                    selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                    color: selected ? AppTheme.swissBlue : AppTheme.slateGray,
                    size: 20,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ReceiptView extends StatelessWidget {
  const _ReceiptView({required this.receipt});

  final DepartureReceipt receipt;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final push = receipt.notifiedCount;
    final inApp = receipt.guardiansNotified;
    final notifyText = inApp == 0 && push == 0
        ? 'Ningún tutor tiene cuenta en la app: avísales por teléfono si es necesario.'
        : '${[
            if (inApp > 0) 'Aviso en la app para $inApp tutor(es)',
            if (push > 0) 'push a $push dispositivo(s)',
          ].join(' y ')}.';
    return Column(
      key: const Key('departure-receipt'),
      mainAxisSize: MainAxisSize.min,
      children: [
        const SheetHandle(),
        const SizedBox(height: 8),
        Container(
          width: 72,
          height: 72,
          decoration: BoxDecoration(color: AppTheme.successSoft, shape: BoxShape.circle),
          child: Icon(Icons.check_rounded, size: 40, color: AppTheme.success),
        ),
        const SizedBox(height: 16),
        Text('SALIDA REGISTRADA', style: textTheme.labelSmall?.copyWith(color: AppTheme.success, fontSize: 12)),
        const SizedBox(height: 8),
        Text(
          PorteroFormat.titleCase(receipt.studentName),
          textAlign: TextAlign.center,
          style: textTheme.headlineMedium?.copyWith(fontSize: 20),
        ),
        const SizedBox(height: 4),
        Text(
          'Retira ${receipt.pickedUpBy} · ${PorteroFormat.time(receipt.timestamp)}',
          textAlign: TextAlign.center,
          style: textTheme.bodyLarge?.copyWith(fontSize: 13),
        ),
        const SizedBox(height: 16),
        PorteroBanner(
          icon: inApp + push > 0 ? Icons.notifications_active_outlined : Icons.phone_in_talk_outlined,
          text: notifyText,
          color: inApp + push > 0 ? AppTheme.success : AppTheme.warning,
          soft: inApp + push > 0 ? AppTheme.successSoft : AppTheme.warningSoft,
        ),
        const SizedBox(height: 20),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton(
            key: const Key('departure-done'),
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            ),
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('LISTO', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.2)),
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Control de pasillo
// ─────────────────────────────────────────────────────────────────────────

class HallwayCheckSheet extends ConsumerStatefulWidget {
  const HallwayCheckSheet({super.key, required this.qrToken});

  final String qrToken;

  @override
  ConsumerState<HallwayCheckSheet> createState() => _HallwayCheckSheetState();
}

class _HallwayCheckSheetState extends ConsumerState<HallwayCheckSheet> {
  final _reasonCtrl = TextEditingController();
  bool _hasPass = false;
  bool _checking = false;
  String? _error;
  HallwayCheckResult? _result;

  /// Sin internet: al menos se reconoce el carnet.
  OfflineScanResult? _offline;

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    setState(() {
      _checking = true;
      _error = null;
    });
    try {
      final result = await ref
          .read(porteroRepositoryProvider)
          .hallwayCheck(widget.qrToken, hasHallwayPass: _hasPass, reason: _reasonCtrl.text);
      if (!mounted) return;
      ref.invalidate(porteroSummaryProvider);
      ref.invalidate(porteroHallwayProvider);
      setState(() {
        _checking = false;
        _result = result;
      });
    } on NoConnection {
      final offline = await ref.read(porteroRepositoryProvider).checkOffline(widget.qrToken);
      if (!mounted) return;
      setState(() {
        _checking = false;
        _offline = offline;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _checking = false;
        _error = apiErrorMessage(e, 'No se pudo verificar al estudiante');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final result = _result;
    final offline = _offline;

    if (offline != null) {
      return OfflineCardSheet(result: offline, footer: 'Sin internet no se sabe qué clase tiene ahora ni se registra el control.');
    }
    if (result != null) {
      final noClass = result.expectedSubject.toLowerCase().startsWith('sin asignatura');
      return Column(
        key: const Key('hallway-result'),
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          const SheetHandle(),
          ScannedStudentHeader(student: result.student),
          const SizedBox(height: 16),
          if (result.hasHallwayPass)
            PorteroBanner(
              icon: Icons.verified_rounded,
              text: 'Tiene pase de pasillo. Control registrado.',
              color: AppTheme.success,
              soft: AppTheme.successSoft,
            )
          else if (noClass)
            PorteroBanner(
              icon: Icons.free_breakfast_outlined,
              text: 'No tiene clase en este momento (recreo o fuera de horario).',
              color: AppTheme.slateGray,
              soft: AppTheme.surfaceTint,
            )
          else
            PorteroBanner(
              icon: Icons.warning_amber_rounded,
              text: 'Está fuera de clase sin pase. Indícale que vuelva al aula.',
              color: AppTheme.danger,
              soft: AppTheme.dangerSoft,
            ),
          const SizedBox(height: 16),
          Text('DEBERÍA ESTAR EN', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
          const SizedBox(height: 6),
          Text(result.expectedSubject, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: AppTheme.inkBlack)),
          Text(result.expectedTeacher, style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
          const SizedBox(height: 6),
          Text('Verificado a las ${PorteroFormat.time(result.timestamp)}', style: textTheme.bodyLarge?.copyWith(fontSize: 11.5)),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton(
              key: const Key('hallway-done'),
              style: OutlinedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              ),
              onPressed: () => Navigator.of(context).pop(true),
              child: const Text('LISTO', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.2)),
            ),
          ),
        ],
      );
    }

    return Column(
      key: const Key('hallway-sheet'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        const SheetHandle(),
        Text('CONTROL DE PASILLO', style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
        const SizedBox(height: 8),
        Text('Consulta en qué clase debería estar el estudiante. El control queda registrado.',
            style: textTheme.bodyLarge?.copyWith(fontSize: 13)),
        const SizedBox(height: 12),
        SwitchListTile.adaptive(
          key: const Key('hallway-pass-switch'),
          contentPadding: EdgeInsets.zero,
          value: _hasPass,
          activeThumbColor: AppTheme.swissBlue,
          onChanged: _checking ? null : (v) => setState(() => _hasPass = v),
          title: const Text('Muestra pase de pasillo', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
          subtitle: const Text('Autorización del docente para estar fuera del aula', style: TextStyle(fontSize: 12)),
        ),
        TextField(
          key: const Key('hallway-reason'),
          controller: _reasonCtrl,
          enabled: !_checking,
          decoration: const InputDecoration(labelText: 'Motivo (opcional)', hintText: 'Baño, enfermería, dirección…'),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          PorteroBanner(icon: Icons.error_outline_rounded, text: _error!, color: AppTheme.danger, soft: AppTheme.dangerSoft),
        ],
        const SizedBox(height: 20),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            key: const Key('hallway-confirm'),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.swissBlue,
              foregroundColor: AppTheme.onBlue,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            ),
            onPressed: _checking ? null : _check,
            icon: _checking
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: AppTheme.onBlue))
                : const Icon(Icons.manage_search_rounded, size: 18),
            label: Text(_checking ? 'VERIFICANDO…' : 'VERIFICAR', style: const TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.2)),
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────
// Detalle de una salida del historial
// ─────────────────────────────────────────────────────────────────────────

class DepartureDetailSheet extends StatelessWidget {
  const DepartureDetailSheet({super.key, required this.record});

  final DepartureRecord record;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final rows = <(String, String)>[
      ('CURSO', record.classroom),
      if (record.rudeCode != null) ('RUDE', record.rudeCode!),
      ('TIPO DE SALIDA', record.type.label),
      ('RETIRADO POR', '${PorteroFormat.titleCase(record.pickedUpByName)} (${PorteroFormat.titleCase(record.relationship)})'),
      if (record.pickedUpByCi != null) ('C.I.', record.pickedUpByCi!),
      ('HORA', PorteroFormat.time(record.timestamp)),
      ('VERIFICÓ', record.verifiedBy.isEmpty ? '—' : PorteroFormat.titleCase(record.verifiedBy)),
      ('PUSH A TUTORES', record.notifiedCount > 0 ? '${record.notifiedCount} dispositivo(s)' : 'Sin dispositivos con push'),
      if (record.notes != null) ('OBSERVACIONES', record.notes!),
    ];
    return Column(
      key: const Key('departure-detail'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        const SheetHandle(),
        Row(
          children: [
            Expanded(
              child: Text(PorteroFormat.titleCase(record.studentName),
                  style: textTheme.headlineMedium?.copyWith(fontSize: 20)),
            ),
            DepartureTypePill(type: record.type),
          ],
        ),
        const SizedBox(height: 16),
        for (final (label, value) in rows) ...[
          Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
          const SizedBox(height: 3),
          Text(value, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600, color: AppTheme.inkBlack, fontSize: 14)),
          const SizedBox(height: 12),
        ],
      ],
    );
  }
}
