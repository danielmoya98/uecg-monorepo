import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

import '../../../../core/routes/app_router.dart';
import '../../../../core/services/biometric_service.dart';
import '../../../../core/services/secure_storage_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';

/// Tras este tiempo en segundo plano, la app vuelve a pedir el PIN.
const pinRelockAfter = Duration(minutes: 2);

/// Intentos fallidos antes de cerrar la sesión y borrar el PIN.
const pinMaxAttempts = 5;

/// Decide si hay que pedir el PIN: solo con una sesión guardada en el equipo y
/// un PIN configurado. Separado del widget para poder probarlo.
Future<bool> shouldLockWithPin() async {
  final token = await SecureStorageService.getToken();
  if (token == null || token.isEmpty) return false;
  return SecureStorageService.hasQuickPin();
}

/// Si la pantalla del PIN está tapando la app: nada debe mostrarse ni animarse debajo.
class AppLocked extends Notifier<bool> {
  @override
  bool build() => false;

  void set(bool locked) => state = locked;
}

final appLockedProvider = NotifierProvider<AppLocked, bool>(AppLocked.new);

/// Bloqueo con el PIN de acceso rápido. Envuelve toda la app: al abrirla con
/// sesión guardada, o al volver tras [pinRelockAfter] en segundo plano, tapa la
/// pantalla hasta ingresar el PIN. Desbloquea sin internet porque solo valida
/// contra el equipo; la sesión es la misma que ya estaba guardada.
class PinLockGate extends ConsumerStatefulWidget {
  const PinLockGate({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<PinLockGate> createState() => _PinLockGateState();
}

class _PinLockGateState extends ConsumerState<PinLockGate> with WidgetsBindingObserver {
  bool _locked = false;
  DateTime? _backgroundSince;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _checkLock();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> _checkLock() async {
    final lock = await shouldLockWithPin();
    if (mounted && lock != _locked) _setLocked(lock);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) {
      _backgroundSince ??= DateTime.now();
    } else if (state == AppLifecycleState.resumed) {
      final since = _backgroundSince;
      _backgroundSince = null;
      if (since != null && DateTime.now().difference(since) >= pinRelockAfter) {
        _checkLock();
      }
    }
  }

  void _setLocked(bool locked) {
    setState(() => _locked = locked);
    ref.read(appLockedProvider.notifier).set(locked);
  }

  void _unlocked() => _setLocked(false);

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        // La app sigue montada debajo (no se pierde lo que se estaba haciendo),
        // pero no recibe toques mientras está bloqueada.
        ExcludeSemantics(
          excluding: _locked,
          // Sin foco: al terminar el splash, el panel le quitaría el teclado al PIN.
          child: ExcludeFocus(
            excluding: _locked,
            child: AbsorbPointer(absorbing: _locked, child: widget.child),
          ),
        ),
        // Va por encima del Navigator: necesita su propio Overlay para el campo de texto.
        if (_locked)
          Positioned.fill(
            child: Overlay(
              initialEntries: [OverlayEntry(builder: (_) => _PinLockScreen(onUnlocked: _unlocked))],
            ),
          ),
      ],
    );
  }
}

class _PinLockScreen extends ConsumerStatefulWidget {
  const _PinLockScreen({required this.onUnlocked});

  final VoidCallback onUnlocked;

  @override
  ConsumerState<_PinLockScreen> createState() => _PinLockScreenState();
}

class _PinLockScreenState extends ConsumerState<_PinLockScreen> {
  final _ctrl = TextEditingController();
  final _focus = FocusNode();
  String? _error;
  bool _checking = false;
  bool _biometric = false;

  @override
  void initState() {
    super.initState();
    _startBiometric();
  }

  /// Con la huella activada la pide primero; el PIN queda como respaldo.
  Future<void> _startBiometric() async {
    final enabled = await SecureStorageService.isBiometricUnlockEnabled();
    final service = ref.read(biometricServiceProvider);
    if (enabled && await service.enrollmentChanged()) {
      // Alguien registró otra huella en el celular: no se le abre la app sin el PIN.
      await SecureStorageService.setBiometricUnlock(false);
      if (mounted) {
        setState(() => _error = tr('Cambiaron las huellas de este celular. Usa tu PIN y vuelve a activarla en tu perfil.'));
      }
    } else if (enabled && await service.isAvailable()) {
      if (!mounted) return;
      setState(() => _biometric = true);
      return _askBiometric();
    }
    if (mounted) _focusPin();
  }

  Future<void> _askBiometric() async {
    if (_checking) return;
    setState(() => _checking = true);
    final ok = await ref.read(biometricServiceProvider).authenticate(tr('Confirma que eres tú para abrir la app'));
    if (!mounted) return;
    if (ok) return _finish();
    setState(() => _checking = false);
    _focusPin();
  }

  /// Tras dibujar: mientras se comprueba, el campo está deshabilitado y no admite foco.
  void _focusPin() => WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _focus.requestFocus();
      });

  Future<void> _finish() async {
    await SecureStorageService.setPinFailedAttempts(0);
    // Refresca el perfil si hay red; sin red usa el que está guardado.
    ref.read(authProvider.notifier).refreshProfile();
    widget.onUnlocked();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _submit(String pin) async {
    if (_checking || pin.length != 4) return;
    setState(() => _checking = true);
    final ok = await SecureStorageService.verifyQuickPin(pin);
    if (!mounted) return;
    if (ok) return _finish();
    final attempts = await SecureStorageService.pinFailedAttempts() + 1;
    if (attempts >= pinMaxAttempts) {
      await _signOut();
      return;
    }
    await SecureStorageService.setPinFailedAttempts(attempts);
    HapticFeedback.mediumImpact();
    _ctrl.clear();
    setState(() {
      _checking = false;
      final left = pinMaxAttempts - attempts;
      _error = left == 1
          ? tr('PIN incorrecto. Te queda 1 intento.')
          : tr('PIN incorrecto. Te quedan {cantidad} intentos.', {'cantidad': left});
    });
    _focusPin();
  }

  /// Cierra la sesión (y con ella el PIN) para ingresar con la contraseña.
  Future<void> _signOut() async {
    await ref.read(authProvider.notifier).logout();
    if (!mounted) return;
    widget.onUnlocked();
    AppRouter.router.go('/login');
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final user = ref.watch(authProvider).user;
    final name = (user?['fullName'] ?? '').toString().trim().split(RegExp(r'\s+')).first;
    final filled = _ctrl.text.length;

    return Material(
      color: Theme.of(context).colorScheme.surface,
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 360),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.lock_outline_rounded, size: 40, color: AppTheme.swissBlue),
                  const SizedBox(height: 16),
                  Text(
                    name.isEmpty ? tr('Ingresa tu PIN') : tr('Hola, {nombre}', {'nombre': name}),
                    textAlign: TextAlign.center,
                    style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _biometric ? tr('Usa tu huella o escribe tu PIN de 4 dígitos.') : tr('Escribe tu PIN de 4 dígitos para continuar.'),
                    textAlign: TextAlign.center,
                    style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray),
                  ),
                  const SizedBox(height: 28),
                  // Campo real oculto tras los puntos: abre el teclado numérico del sistema.
                  GestureDetector(
                    onTap: () => _focus.requestFocus(),
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        Opacity(
                          opacity: 0,
                          child: TextField(
                            key: const Key('pin-lock-field'),
                            controller: _ctrl,
                            focusNode: _focus,
                            keyboardType: TextInputType.number,
                            maxLength: 4,
                            obscureText: true,
                            enabled: !_checking,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            onChanged: (v) {
                              setState(() => _error = null);
                              if (v.length == 4) _submit(v);
                            },
                          ),
                        ),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            for (var i = 0; i < 4; i++)
                              Container(
                                margin: const EdgeInsets.symmetric(horizontal: 10),
                                width: 16,
                                height: 16,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: i < filled ? AppTheme.swissBlue : Colors.transparent,
                                  border: Border.all(color: AppTheme.swissBlue, width: 2),
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    height: 52,
                    child: _error == null
                        ? null
                        : Text(_error!, textAlign: TextAlign.center, style: TextStyle(color: AppTheme.danger, fontSize: 13)),
                  ),
                  const SizedBox(height: 12),
                  if (_biometric)
                    OutlinedButton.icon(
                      key: const Key('pin-lock-biometric'),
                      onPressed: _checking ? null : _askBiometric,
                      icon: const Icon(Icons.fingerprint_rounded),
                      label: Text(tr('USAR MI HUELLA')),
                    ),
                  TextButton(
                    onPressed: _checking ? null : _signOut,
                    child: Text(tr('USAR MI CONTRASEÑA')),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
