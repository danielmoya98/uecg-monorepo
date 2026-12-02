import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_animate/flutter_animate.dart';
import '../../../../core/routes/role_routes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/person_avatar.dart';
import '../../../../core/widgets/poster.dart';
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
  bool _obscure = true;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    if (_identifierCtrl.text.trim().isEmpty || _passwordCtrl.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Por favor, complete todos los campos', style: TextStyle(color: AppTheme.onBlue)),
        backgroundColor: AppTheme.night,
      ));
      return;
    }
    setState(() => _isLoading = true);
    final success = await ref.read(authProvider.notifier).login(_identifierCtrl.text.trim(), _passwordCtrl.text);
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
    final width = MediaQuery.sizeOf(context).width;

    return AuthPosterScaffold(
      tag: 'Acceso',
      lines: const ['HOLA', 'DE NUEVO.'],
      people: const [PersonKind.teacher, PersonKind.girl],
      headSize: width * 0.2,
      sheet: AutofillGroup(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Ingresa con tu cuenta del colegio',
                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text(
              'Docentes y personal: tu correo institucional. Familias y estudiantes: tu C.I.',
              style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray),
            ),
            const SizedBox(height: 24),
            PosterField(
              fieldKey: const Key('login-identifier'),
              label: 'CORREO INSTITUCIONAL O C.I.',
              controller: _identifierCtrl,
              icon: Icons.person_outline_rounded,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.username],
            ).animate().fade(delay: 100.ms).slideY(begin: 0.1),
            const SizedBox(height: 16),
            PosterField(
              fieldKey: const Key('login-password'),
              label: 'CONTRASEÑA',
              controller: _passwordCtrl,
              icon: Icons.lock_outline_rounded,
              obscure: _obscure,
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => _isLoading ? null : _handleLogin(),
              autofillHints: const [AutofillHints.password],
              suffix: IconButton(
                tooltip: _obscure ? 'Mostrar contraseña' : 'Ocultar contraseña',
                icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                    color: AppTheme.slateGray),
                onPressed: () => setState(() => _obscure = !_obscure),
              ),
            ).animate().fade(delay: 160.ms).slideY(begin: 0.1),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: () => context.push('/forgot-password'),
                child: Text('¿Olvidaste tu contraseña?',
                    style: textTheme.bodyMedium?.copyWith(color: AppTheme.swissBlue, fontWeight: FontWeight.w700)),
              ),
            ),
            const SizedBox(height: 8),
            PosterPill(
              key: const Key('login-submit'),
              label: 'Ingresar',
              icon: Icons.login_rounded,
              style: PosterPillStyle.dark,
              loading: _isLoading,
              onPressed: _handleLogin,
            ).animate().fade(delay: 220.ms).slideY(begin: 0.2),
            const SizedBox(height: 12),
            // Estudiantes: entran escaneando el QR de su carnet.
            OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: AppTheme.inkBlack,
                side: BorderSide(color: AppTheme.lineGray, width: 1.5),
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: const StadiumBorder(),
              ),
              icon: Icon(Icons.qr_code_scanner_rounded, size: 20, color: AppTheme.swissBlue),
              label: const Text('Soy estudiante: entrar con mi carnet QR',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
              onPressed: () => context.push('/student-qr-login'),
            ).animate().fade(delay: 280.ms),
            const Spacer(),
            const SizedBox(height: 16),
            Wrap(
              alignment: WrapAlignment.center,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text('¿Aún no tienes cuenta?', style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray)),
                TextButton(
                  onPressed: () => context.pushReplacement('/register'),
                  child: Text('Créala aquí',
                      style: textTheme.bodyMedium?.copyWith(color: AppTheme.swissBlue, fontWeight: FontWeight.w800)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
