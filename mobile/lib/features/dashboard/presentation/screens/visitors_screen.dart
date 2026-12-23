import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/dashboard/data/models/visitor_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/portero_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/departure_sheets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/portero_widgets.dart';

/// Visitantes de hoy: registrar el ingreso y marcar la salida.
class VisitorsScreen extends ConsumerWidget {
  const VisitorsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final async = ref.watch(visitorsProvider);
    void reload() => ref.invalidate(visitorsProvider);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text('VISITANTES DE HOY', style: textTheme.labelSmall),
      ),
      body: SafeArea(
        child: RefreshIndicator(
          color: AppTheme.swissBlue,
          onRefresh: () async => reload(),
          child: async.when(
            loading: () => ListView(padding: const EdgeInsets.all(24), children: const [SkeletonCard(lines: 3)]),
            error: (e, _) => ListView(padding: const EdgeInsets.all(24), children: [
              AppErrorState(message: apiErrorMessage(e, 'No se pudieron cargar los visitantes'), onRetry: reload),
            ]),
            data: (items) {
              // Quienes siguen adentro van primero: son los que falta despedir.
              final sorted = [...items.where((v) => v.isInside), ...items.where((v) => !v.isInside)];
              return items.isEmpty
                  ? ListView(padding: const EdgeInsets.all(24), children: const [
                      AppEmptyState(
                        pose: KunturPose.point,
                        title: 'Sin visitantes',
                        message: 'Registra a cada persona que entre y marca su salida cuando se vaya.',
                      ),
                    ])
                  : ListView.separated(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
                      itemCount: sorted.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (_, i) => _VisitorCard(key: ValueKey(sorted[i].id), visitor: sorted[i]),
                    );
            },
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
          child: ElevatedButton.icon(
            key: const Key('visitor-add'),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.swissBlue,
              foregroundColor: AppTheme.onBlue,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            onPressed: () => showPorteroSheet<void>(context, const VisitorSheet()),
            icon: const Icon(Icons.person_add_alt_1_rounded, size: 20),
            label: const Text('REGISTRAR VISITANTE'),
          ),
        ),
      ),
    );
  }
}

class _VisitorCard extends ConsumerStatefulWidget {
  const _VisitorCard({super.key, required this.visitor});

  final VisitorModel visitor;

  @override
  ConsumerState<_VisitorCard> createState() => _VisitorCardState();
}

class _VisitorCardState extends ConsumerState<_VisitorCard> {
  bool _saving = false;

  Future<void> _exit() async {
    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(porteroRepositoryProvider).visitorExit(widget.visitor.id);
      messenger.showSnackBar(SnackBar(content: Text('Salida registrada: ${widget.visitor.fullName}.')));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(apiErrorMessage(e, 'No se pudo registrar la salida'))));
    }
    if (!mounted) return;
    ref.invalidate(visitorsProvider);
    setState(() => _saving = false);
  }

  @override
  Widget build(BuildContext context) {
    final v = widget.visitor;
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12.5);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: v.isInside ? AppTheme.swissBlue : AppTheme.lineGray),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(v.fullName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 10),
              StatusPill(
                text: v.isInside ? 'ADENTRO' : 'SALIÓ',
                color: v.isInside ? AppTheme.warning : AppTheme.success,
                soft: v.isInside ? AppTheme.warningSoft : AppTheme.successSoft,
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text('Visita a: ${v.visiting}', style: small),
          if (v.reason != null) Text(v.reason!, style: small),
          if (v.ci != null) Text('C.I. ${v.ci}', style: small),
          const SizedBox(height: 4),
          Text(
            [
              'Entró ${PorteroFormat.time(v.enteredAt)}',
              if (v.exitedAt != null) 'salió ${PorteroFormat.time(v.exitedAt)}',
            ].join(' · '),
            style: small,
          ),
          if (v.isInside) ...[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _saving ? null : _exit,
                icon: const Icon(Icons.logout_rounded, size: 18),
                label: Text(_saving ? 'GUARDANDO…' : 'MARCAR SALIDA'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Formulario de ingreso. Sin fotos: ni de la persona ni de su carnet.
class VisitorSheet extends ConsumerStatefulWidget {
  const VisitorSheet({super.key});

  @override
  ConsumerState<VisitorSheet> createState() => _VisitorSheetState();
}

class _VisitorSheetState extends ConsumerState<VisitorSheet> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _ci = TextEditingController();
  final _visiting = TextEditingController();
  final _reason = TextEditingController();
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    for (final c in [_name, _ci, _visiting, _reason]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    final messenger = ScaffoldMessenger.of(context);
    try {
      await ref.read(porteroRepositoryProvider).registerVisitor(
            fullName: _name.text,
            visiting: _visiting.text,
            ci: _ci.text,
            reason: _reason.text,
          );
      if (!mounted) return;
      ref.invalidate(visitorsProvider);
      Navigator.of(context).pop();
      messenger.showSnackBar(const SnackBar(content: Text('Ingreso registrado.')));
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = apiErrorMessage(e, 'No se pudo registrar al visitante');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    Widget field(
      String key,
      TextEditingController controller,
      String label, {
      int min = 0,
      required int max,
      String? hint,
      TextCapitalization capitalization = TextCapitalization.sentences,
      bool last = false,
    }) =>
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: TextFormField(
            key: Key('visitor-$key'),
            controller: controller,
            maxLength: max,
            textCapitalization: capitalization,
            textInputAction: last ? TextInputAction.done : TextInputAction.next,
            onFieldSubmitted: last ? (_) => _saving ? null : _save() : null,
            decoration: InputDecoration(labelText: label, hintText: hint, counterText: ''),
            validator: (v) => (v ?? '').trim().length < min ? 'Completa este dato.' : null,
          ),
        );

    return PorteroSheetFrame(
      child: Form(
        key: _form,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SheetHandle(),
            Text('REGISTRAR VISITANTE', style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
            const SizedBox(height: 14),
            field('name', _name, 'Nombre completo', min: 3, max: 100, capitalization: TextCapitalization.words),
            field('ci', _ci, 'C.I. (opcional)', max: 20, capitalization: TextCapitalization.characters),
            field('visiting', _visiting, 'A quién visita', min: 2, max: 100, hint: 'Ej. Dirección, Prof. Quispe'),
            field('reason', _reason, 'Motivo (opcional)', max: 200, last: true),
            if (_error != null) ...[
              Text(_error!, style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
              const SizedBox(height: 12),
            ],
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                key: const Key('visitor-save'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.swissBlue,
                  foregroundColor: AppTheme.onBlue,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                onPressed: _saving ? null : _save,
                child: Text(_saving ? 'GUARDANDO…' : 'REGISTRAR INGRESO'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
