import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../../../../core/routes/role_routes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/swiss_background.dart';
import '../providers/auth_provider.dart';

/// Primer ingreso (o clave restablecida por Dirección): el usuario define su contraseña definitiva.
class SetupPasswordScreen extends ConsumerStatefulWidget {
  final String setupToken;
  const SetupPasswordScreen({super.key, required this.setupToken});

  @override
  ConsumerState<SetupPasswordScreen> createState() =>
      _SetupPasswordScreenState();
}

class _SetupPasswordScreenState extends ConsumerState<SetupPasswordScreen> {
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  bool _isLoading = false;
  bool _obscure = true;

  @override
  void dispose() {
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  void _snack(String msg, {bool error = true}) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg, style: const TextStyle(color: AppTheme.pureWhite)),
      backgroundColor: error ? Colors.red.shade800 : AppTheme.inkBlack,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
    ));
  }

  Future<void> _submit() async {
    final pass = _newCtrl.text;
    if (widget.setupToken.isEmpty) {
      _snack('La sesión de configuración expiró. Ingrese nuevamente.');
      context.go('/login');
      return;
    }
    if (pass.length < 6) {
      _snack('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (pass != _confirmCtrl.text) {
      _snack('Las contraseñas no coinciden');
      return;
    }

    setState(() => _isLoading = true);
    final ok = await ref
        .read(authProvider.notifier)
        .setupPassword(widget.setupToken, pass);
    if (!mounted) return;
    setState(() => _isLoading = false);

    if (!ok) {
      _snack(ref.read(authProvider).errorMessage);
      return;
    }

    context.go(dashboardPathForRole(ref.read(authProvider).user?['role']));
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppTheme.inkBlack),
        bottom: const PreferredSize(
            preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: SwissBackground(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(32.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('PRIMER INGRESO', style: textTheme.labelSmall)
                  .animate()
                  .fade()
                  .slideY(begin: 0.2),
              const SizedBox(height: 8),
              Text('NUEVA\nCONTRASEÑA', style: textTheme.displayLarge)
                  .animate()
                  .fade(delay: 100.ms)
                  .slideY(begin: 0.2),
              const SizedBox(height: 24),
              Container(width: 64, height: 4, color: AppTheme.swissBlue)
                  .animate()
                  .fade(delay: 150.ms),
              const SizedBox(height: 32),
              Text(
                'Ingresaste con una contraseña temporal. Define una contraseña personal para continuar.',
                style: textTheme.bodyLarge,
              ).animate().fade(delay: 200.ms),
              const SizedBox(height: 32),
              _field('NUEVA CONTRASEÑA', _newCtrl),
              const SizedBox(height: 24),
              _field('CONFIRMAR CONTRASEÑA', _confirmCtrl),
              const SizedBox(height: 40),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.swissBlue,
                      foregroundColor: AppTheme.pureWhite,
                      padding: const EdgeInsets.symmetric(vertical: 20)),
                  onPressed: _isLoading ? null : _submit,
                  child: _isLoading
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(
                              color: AppTheme.pureWhite, strokeWidth: 2))
                      : const Text('GUARDAR Y CONTINUAR',
                          style: TextStyle(
                              letterSpacing: 1.5, fontWeight: FontWeight.bold)),
                ),
              ).animate().fade(delay: 300.ms).scaleXY(begin: 0.95),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.center,
                child: TextButton(
                  onPressed: () => context.go('/login'),
                  child: Text('CANCELAR',
                      style: textTheme.labelSmall
                          ?.copyWith(color: AppTheme.swissBlue)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _field(String label, TextEditingController controller) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: Theme.of(context).textTheme.labelSmall),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          obscureText: _obscure,
          decoration: InputDecoration(
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            enabledBorder: const OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: AppTheme.lineGray, width: 1)),
            focusedBorder: const OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: AppTheme.swissBlue, width: 2)),
            suffixIcon: IconButton(
              icon: Icon(_obscure ? Icons.visibility_off : Icons.visibility,
                  size: 20),
              onPressed: () => setState(() => _obscure = !_obscure),
            ),
          ),
        ),
      ],
    );
  }
}
