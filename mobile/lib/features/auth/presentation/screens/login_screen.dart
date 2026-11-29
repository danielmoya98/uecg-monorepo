import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../../../../core/routes/role_routes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/swiss_background.dart';
import '../providers/auth_provider.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final TextEditingController _identifierCtrl = TextEditingController();
  final TextEditingController _passwordCtrl = TextEditingController();
  bool _isLoading = false;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    if (_identifierCtrl.text.trim().isEmpty || _passwordCtrl.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Por favor, complete todos los campos',
            style: TextStyle(color: AppTheme.pureWhite)),
        backgroundColor: AppTheme.inkBlack,
      ));
      return;
    }
    setState(() => _isLoading = true);
    final success = await ref
        .read(authProvider.notifier)
        .login(_identifierCtrl.text.trim(), _passwordCtrl.text);
    setState(() => _isLoading = false);

    if (success && mounted) {
      context.go(dashboardPathForRole(ref.read(authProvider).user?['role']));
    } else if (mounted) {
      // Contraseña temporal: pedir una nueva antes de abrir sesión
      final setupToken = ref.read(authProvider.notifier).takePendingSetupToken();
      if (setupToken != null) {
        context.push('/setup-password', extra: setupToken);
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(ref.read(authProvider).errorMessage),
        backgroundColor: Colors.red.shade800,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      ));
    }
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
              Text('AUTENTICACIÓN', style: textTheme.labelSmall)
                  .animate()
                  .fade()
                  .slideY(begin: 0.2),
              const SizedBox(height: 8),
              Text('INICIAR\nSESIÓN', style: textTheme.displayLarge)
                  .animate()
                  .fade(delay: 100.ms)
                  .slideY(begin: 0.2),
              const SizedBox(height: 24),

              // 🔥 Acento Suizo
              Container(width: 64, height: 4, color: AppTheme.swissBlue)
                  .animate()
                  .fade(delay: 150.ms)
                  .scaleX(
                      alignment: Alignment.centerLeft,
                      duration: 600.ms,
                      curve: Curves.easeOutExpo),

              const SizedBox(height: 48),

              _buildSwissTextField('CORREO INSTITUCIONAL O CI', _identifierCtrl,
                      false, textTheme)
                  .animate()
                  .fade(delay: 200.ms)
                  .slideX(begin: 0.05),
              const SizedBox(height: 24),
              _buildSwissTextField('CONTRASEÑA', _passwordCtrl, true, textTheme)
                  .animate()
                  .fade(delay: 300.ms)
                  .slideX(begin: 0.05),
              const SizedBox(height: 16),

              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => context.push('/forgot-password'),
                  child: Text('¿OLVIDÓ SU CONTRASEÑA?',
                      style: textTheme.labelSmall
                          ?.copyWith(color: AppTheme.swissBlue)),
                ),
              ).animate().fade(delay: 400.ms),

              const SizedBox(height: 48),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.pureWhite,
                    padding: const EdgeInsets.symmetric(vertical: 20),
                  ),
                  onPressed: _isLoading ? null : _handleLogin,
                  child: _isLoading
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(
                              color: AppTheme.pureWhite, strokeWidth: 2))
                      : const Text('INGRESAR AL SISTEMA',
                          style: TextStyle(
                              letterSpacing: 1.5, fontWeight: FontWeight.bold)),
                ),
              ).animate().fade(delay: 500.ms).scaleXY(begin: 0.95),

              const SizedBox(height: 16),

              // Botón de Acceso Rápido con Carnet QR para Estudiantes
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppTheme.inkBlack,
                    side: const BorderSide(color: AppTheme.inkBlack, width: 1.5),
                    padding: const EdgeInsets.symmetric(vertical: 18),
                    shape: const RoundedRectangleBorder(
                        borderRadius: BorderRadius.zero),
                  ),
                  icon: const Icon(Icons.qr_code_scanner, size: 20),
                  label: const Text(
                    'ACCEDER CON CARNET QR (ALUMNOS)',
                    style: TextStyle(
                      letterSpacing: 1.2,
                      fontWeight: FontWeight.bold,
                      fontSize: 12,
                    ),
                  ),
                  onPressed: () => context.push('/student-qr-login'),
                ),
              ).animate().fade(delay: 550.ms).slideY(begin: 0.1),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSwissTextField(String label, TextEditingController controller,
      bool isPassword, TextTheme textTheme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelSmall),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          obscureText: isPassword,
          style: textTheme.bodyLarge?.copyWith(color: AppTheme.inkBlack),
          decoration: const InputDecoration(
            contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: AppTheme.lineGray, width: 1)),
            focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: AppTheme.swissBlue, width: 2)),
          ),
        ),
      ],
    );
  }
}
