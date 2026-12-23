import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/features/dashboard/data/models/guardian_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/child_gate.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/temporary_pass_dialog.dart';
import 'package:uecg_app/core/widgets/read_only_banner.dart';
import '../../../../../core/widgets/kuntur.dart';

/// Salidas: pases temporales de retiro y retiro autónomo (secundaria).
class ParentDeparturesView extends ConsumerWidget {
  const ParentDeparturesView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ChildGate(
      builder: (context, ref, child) {
        final passes = ref.watch(childPassesProvider(child.id));
        final textTheme = Theme.of(context).textTheme;
        final children = (ref.watch(guardianProfileProvider).value?.children ?? const <GuardianChildModel>[])
            .where((c) => c.enrolled)
            .toList();

        return RefreshIndicator(
          color: AppTheme.swissBlue,
          onRefresh: () async => ref.invalidate(childPassesProvider(child.id)),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
            children: [
              if (!child.enrolled)
                ReadOnlyBanner(
                  message:
                      tr('{nombre} no está inscrito en la gestión vigente: ya no se generan pases de retiro. '
                          'Puedes ver su historial.', {'nombre': child.firstName}),
                )
              else
                SwissCard(
                  index: 0,
                  label: tr('RETIRO SEGURO'),
                  content: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        tr('¿Alguien más recogerá a {nombre}? Genera un pase digital con QR que portería validará con su carnet y C.I.', {'nombre': child.firstName}),
                        style: textTheme.bodyLarge?.copyWith(fontSize: 13),
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          icon: const Icon(Icons.qr_code_2_rounded, size: 18),
                          label: Text(tr('GENERAR PASE TEMPORAL')),
                          onPressed: () => showDialog<void>(
                            context: context,
                            builder: (_) => TemporaryPassDialog(
                              students: [
                                for (final c in children)
                                  {'id': c.id, 'firstName': c.firstName, 'lastName': c.lastName},
                              ],
                              onPassCreated: () => ref.invalidate(childPassesProvider(child.id)),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              if (child.canToggleAutonomousDeparture)
                SwissCard(
                  index: 1,
                  label: tr('RETIRO AUTÓNOMO'),
                  content: _AutonomousToggle(child: child),
                ),
              const SizedBox(height: 8),
              Text(tr('PASES DE {nombre}', {'nombre': child.firstName.toUpperCase()}), style: textTheme.labelSmall),
              const SizedBox(height: 12),
              passes.when(
                loading: () => const SkeletonCard(lines: 2),
                error: (error, _) => AppErrorState(
                  message: apiErrorMessage(error, tr('No se pudieron cargar los pases.')),
                  onRetry: () => ref.invalidate(childPassesProvider(child.id)),
                ),
                data: (items) => items.isEmpty
                    ? AppEmptyState(
                        pose: KunturPose.point,
                        title: tr('SIN PASES'),
                        message: tr('No has generado pases temporales para este estudiante.'),
                      )
                    : Column(
                        children: [
                          for (var i = 0; i < items.length; i++)
                            Reveal(
                              index: i.clamp(0, 8).toInt(),
                              child: _PassTile(
                                pass: Map<String, dynamic>.from(items[i] as Map),
                                childId: child.id,
                              ),
                            ),
                        ],
                      ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _AutonomousToggle extends ConsumerStatefulWidget {
  const _AutonomousToggle({required this.child});

  final GuardianChildModel child;

  @override
  ConsumerState<_AutonomousToggle> createState() => _AutonomousToggleState();
}

class _AutonomousToggleState extends ConsumerState<_AutonomousToggle> {
  bool _saving = false;

  Future<void> _change(bool value) async {
    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(guardianRepositoryProvider).setAutonomousDeparture(widget.child.id, value);
      ref.invalidate(guardianProfileProvider);
      HapticFeedback.mediumImpact();
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, tr('No se pudo actualizar.')))));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(tr('Puede retirarse solo'), style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 3),
              Text(
                widget.child.allowsAutonomousDeparture
                    ? tr('{nombre} puede salir del colegio sin acompañante.', {'nombre': widget.child.firstName})
                    : tr('Solo podrá salir con una persona autorizada.'),
                style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
              ),
            ],
          ),
        ),
        _saving
            ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2))
            : Switch(
                value: widget.child.allowsAutonomousDeparture,
                activeThumbColor: AppTheme.swissBlue,
                onChanged: _change,
              ),
      ],
    );
  }
}

class _PassTile extends ConsumerWidget {
  const _PassTile({required this.pass, required this.childId});

  final Map<String, dynamic> pass;
  final String childId;

  Future<void> _cancel(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: Text(tr('¿Cancelar este pase?')),
        content: Text(tr('La persona autorizada ya no podrá retirar al estudiante con este QR.')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: Text(tr('VOLVER'))),
          TextButton(
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(tr('CANCELAR PASE')),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await ref.read(departuresRepositoryProvider).cancelTemporaryPass(pass['id'].toString());
      ref.invalidate(childPassesProvider(childId));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, tr('No se pudo cancelar el pase.')))));
    }
  }

  void _showQr(BuildContext context) {
    final token = pass['qrToken']?.toString() ?? '';
    if (token.isEmpty) return;
    showDialog<void>(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: Text(pass['authorizedPersonName']?.toString() ?? tr('Pase de retiro')),
        content: SizedBox(
          width: 220,
          height: 220,
          child: QrImageView(data: token, padding: EdgeInsets.zero, errorCorrectionLevel: QrErrorCorrectLevel.H),
        ),
        actions: [TextButton(onPressed: () => Navigator.pop(context), child: Text(tr('CERRAR')))],
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final status = pass['status']?.toString() ?? 'ACTIVE';
    final isActive = status == 'ACTIVE';
    final valid = DateTime.tryParse(pass['validDate']?.toString() ?? '')?.toLocal();
    final dateText = valid == null ? '' : '${valid.day} ${TimeUtils.shortMonth(valid.month)} ${valid.year}';
    final (label, color, soft) = switch (status) {
      'ACTIVE' => (tr('ACTIVO'), AppTheme.success, AppTheme.successSoft),
      'USED' => (tr('USADO'), AppTheme.swissBlue, AppTheme.surfaceTint),
      'CANCELLED' => (tr('CANCELADO'), AppTheme.danger, AppTheme.dangerSoft),
      _ => (tr('VENCIDO'), AppTheme.warning, AppTheme.warningSoft),
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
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
                  pass['authorizedPersonName']?.toString() ?? tr('Persona autorizada'),
                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              StatusPill(text: label, color: color, soft: soft),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${pass['relationship'] ?? ''} · $dateText',
            style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
          ),
          if (isActive) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                TextButton.icon(
                  onPressed: () => _showQr(context),
                  icon: const Icon(Icons.qr_code_2_rounded, size: 18),
                  label: Text(tr('VER QR')),
                ),
                const SizedBox(width: 8),
                TextButton.icon(
                  style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
                  onPressed: () => _cancel(context, ref),
                  icon: const Icon(Icons.block_rounded, size: 18),
                  label: Text(tr('CANCELAR')),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
