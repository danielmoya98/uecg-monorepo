import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../../core/services/biometric_service.dart';
import '../../../../core/services/secure_storage_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';

class PinSetupModal extends ConsumerStatefulWidget {
  const PinSetupModal({super.key});

  @override
  ConsumerState<PinSetupModal> createState() => _PinSetupModalState();
}

class _PinSetupModalState extends ConsumerState<PinSetupModal> {
  final _pinCtrl = TextEditingController();
  final _confirmPinCtrl = TextEditingController();
  bool _hasExistingPin = false;
  bool _isLoading = true;

  /// El celular tiene sensor y al menos una huella (o rostro) registrada.
  bool _canUseBiometric = false;
  bool _biometric = false;
  String? _errorMsg;

  @override
  void initState() {
    super.initState();
    _checkExistingPin();
  }

  Future<void> _checkExistingPin() async {
    final hasPin = await ref.read(authProvider.notifier).hasQuickPin();
    final service = ref.read(biometricServiceProvider);
    final canUse = await service.isAvailable();
    final enabled = canUse && await SecureStorageService.isBiometricUnlockEnabled() && !await service.enrollmentChanged();
    if (mounted) {
      setState(() {
        _hasExistingPin = hasPin;
        _canUseBiometric = canUse;
        _biometric = enabled;
        _isLoading = false;
      });
    }
  }

  /// Con PIN ya guardado se aplica al instante; si no, al guardar el PIN.
  Future<void> _toggleBiometric(bool on) async {
    setState(() => _errorMsg = null);
    final service = ref.read(biometricServiceProvider);
    if (on && !await service.authenticate(tr('Confirma tu huella para activarla'), cancelLabel: tr('Cancelar'))) {
      if (mounted) setState(() => _errorMsg = tr('No se pudo confirmar tu huella. No se activó.'));
      return;
    }
    try {
      if (on) await service.bindEnrollment();
      if (_hasExistingPin) await SecureStorageService.setBiometricUnlock(on);
      if (mounted) setState(() => _biometric = on);
    } catch (_) {
      if (mounted) setState(() => _errorMsg = tr('Este equipo no permitió activar la huella.'));
    }
  }

  Future<void> _savePin() async {
    final pin = _pinCtrl.text.trim();
    final confirmPin = _confirmPinCtrl.text.trim();

    if (pin.length != 4 || !RegExp(r'^[0-9]{4}$').hasMatch(pin)) {
      setState(() => _errorMsg = tr('El PIN debe ser exactamente de 4 dígitos'));
      return;
    }

    if (pin != confirmPin) {
      setState(() => _errorMsg = tr('Los PINs ingresados no coinciden'));
      return;
    }

    try {
      await ref.read(authProvider.notifier).setQuickPin(pin);
      if (_biometric) await SecureStorageService.setBiometricUnlock(true);
    } catch (_) {
      setState(() => _errorMsg = tr('Este equipo no permitió guardar el PIN de forma segura.'));
      return;
    }

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(tr('✅ PIN de acceso rápido configurado correctamente')),
          backgroundColor: AppTheme.swissBlue,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        ),
      );
      Navigator.of(context).pop();
    }
  }

  Future<void> _removePin() async {
    await ref.read(authProvider.notifier).removeQuickPin();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(tr('PIN de acceso rápido desactivado')),
          backgroundColor: AppTheme.slateGray,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        ),
      );
      Navigator.of(context).pop();
    }
  }

  @override
  void dispose() {
    _pinCtrl.dispose();
    _confirmPinCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 24,
        bottom: MediaQuery.viewInsetsOf(context).bottom + 24,
      ),
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.zero,
      ),
      child: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      tr('PIN DE ACCESO RÁPIDO'),
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.2,
                        color: AppTheme.inkBlack,
                      ),
                    ),
                    if (_hasExistingPin)
                      TextButton(
                        onPressed: _removePin,
                        child: Text(
                          tr('DESACTIVAR'),
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: Colors.red,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  tr('Al abrir la app, o al volver después de 2 minutos, se pedirá este código en lugar de tu contraseña. Funciona sin internet. Tras 5 intentos fallidos se cierra la sesión.'),
                  style: TextStyle(fontSize: 11, color: AppTheme.slateGray),
                ),
                Divider(color: AppTheme.lineGray, height: 24),
                if (_errorMsg != null) ...[
                  Container(
                    padding: const EdgeInsets.all(8),
                    color: AppTheme.dangerSoft,
                    child: Text(
                      _errorMsg!,
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.danger),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                TextField(
                  controller: _pinCtrl,
                  keyboardType: TextInputType.number,
                  maxLength: 4,
                  obscureText: true,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 8,
                  ),
                  decoration: InputDecoration(
                    labelText: tr('NUEVO PIN (4 DÍGITOS)'),
                    counterText: '',
                    contentPadding:
                        EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.zero,
                      borderSide:
                          BorderSide(color: AppTheme.lineGray, width: 1),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.zero,
                      borderSide:
                          BorderSide(color: AppTheme.swissBlue, width: 2),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _confirmPinCtrl,
                  keyboardType: TextInputType.number,
                  maxLength: 4,
                  obscureText: true,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 8,
                  ),
                  decoration: InputDecoration(
                    labelText: tr('CONFIRMAR PIN'),
                    counterText: '',
                    contentPadding:
                        EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.zero,
                      borderSide:
                          BorderSide(color: AppTheme.lineGray, width: 1),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.zero,
                      borderSide:
                          BorderSide(color: AppTheme.swissBlue, width: 2),
                    ),
                  ),
                ),
                if (_canUseBiometric) ...[
                  const SizedBox(height: 12),
                  Material(
                    color: Colors.transparent,
                    child: SwitchListTile(
                      key: const Key('pin-biometric-switch'),
                      contentPadding: EdgeInsets.zero,
                      secondary: Icon(Icons.fingerprint_rounded, color: AppTheme.swissBlue),
                      title: Text(tr('Abrir también con mi huella'),
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                      subtitle: Text(
                        tr('Funciona con cualquier huella registrada en este celular. Si lo compartes, usa solo el PIN.'),
                        style: TextStyle(fontSize: 12, color: AppTheme.slateGray),
                      ),
                      value: _biometric,
                      onChanged: _toggleBiometric,
                    ),
                  ),
                ],
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.night,
                      foregroundColor: AppTheme.onBlue,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: const RoundedRectangleBorder(
                          borderRadius: BorderRadius.zero),
                    ),
                    onPressed: _savePin,
                    child: Text(
                      _hasExistingPin ? tr('ACTUALIZAR PIN') : tr('GUARDAR PIN'),
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.5,
                      ),
                    ),
                  ),
                ),
              ],
            )),
    );
  }
}
