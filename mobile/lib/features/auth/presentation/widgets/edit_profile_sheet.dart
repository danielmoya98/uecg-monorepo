import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';

/// Celular con código de país opcional, igual que valida la API.
final _phonePattern = RegExp(r'^(\+\d{1,4}\s?)?\d{6,12}$');

/// Edita los datos de contacto propios (celular, dirección, especialidad).
/// El nombre y el C.I. salen en planillas y en el SIE: los corrige Secretaría.
class EditProfileSheet extends ConsumerStatefulWidget {
  const EditProfileSheet({super.key, this.showSpecialty = true});

  /// Solo el personal docente/administrativo tiene especialidad.
  final bool showSpecialty;

  @override
  ConsumerState<EditProfileSheet> createState() => _EditProfileSheetState();
}

class _EditProfileSheetState extends ConsumerState<EditProfileSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _phone;
  late final TextEditingController _address;
  late final TextEditingController _specialty;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final user = ref.read(authProvider).user ?? const {};
    String v(String k) => (user[k] ?? '').toString().trim();
    _phone = TextEditingController(text: v('phone'));
    _address = TextEditingController(text: v('address'));
    _specialty = TextEditingController(text: v('specialty'));
  }

  @override
  void dispose() {
    _phone.dispose();
    _address.dispose();
    _specialty.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref.read(authProvider.notifier).updateMyProfile(
            phone: _phone.text.trim(),
            address: _address.text.trim(),
            specialty: widget.showSpecialty ? _specialty.text.trim() : null,
          );
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tus datos se actualizaron.')),
      );
    } catch (e) {
      if (mounted) setState(() => _error = apiErrorMessage(e, 'No se pudieron guardar tus datos.'));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: EdgeInsets.fromLTRB(20, 24, 20, MediaQuery.viewInsetsOf(context).bottom + 24),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(AppTheme.radiusMd)),
      ),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('MIS DATOS DE CONTACTO', style: textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w900, letterSpacing: 1.2)),
              const SizedBox(height: 4),
              Text(
                'Tu nombre y tu C.I. los corrige Secretaría.',
                style: textTheme.bodySmall?.copyWith(color: AppTheme.slateGray),
              ),
              const SizedBox(height: 16),
              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: AppTheme.dangerSoft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
                  child: Text(_error!, style: TextStyle(color: AppTheme.danger, fontSize: 12.5)),
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                key: const Key('profile-phone'),
                controller: _phone,
                keyboardType: TextInputType.phone,
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9+ ]'))],
                decoration: const InputDecoration(labelText: 'Celular', hintText: '+591 70012345'),
                validator: (v) {
                  final t = (v ?? '').trim();
                  if (t.isEmpty || _phonePattern.hasMatch(t)) return null;
                  return 'Solo números, con código de país opcional (+591).';
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                key: const Key('profile-address'),
                controller: _address,
                maxLength: 200,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(labelText: 'Dirección de domicilio', counterText: ''),
              ),
              if (widget.showSpecialty) ...[
                const SizedBox(height: 12),
                TextFormField(
                  key: const Key('profile-specialty'),
                  controller: _specialty,
                  maxLength: 100,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: const InputDecoration(labelText: 'Especialidad', counterText: ''),
                ),
              ],
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: _saving
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Text('GUARDAR'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
