import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../../../../core/routes/role_routes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/poster.dart';
import '../../data/remembered_accounts.dart';
import '../providers/auth_provider.dart';
import '../widgets/remembered_accounts_picker.dart';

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

  late List<RememberedAccount> _accounts = RememberedAccounts.list();

  /// Con una sola cuenta ya viene elegida; con varias, se toca una.
  late RememberedAccount? _selected = _accounts.length == 1 ? _accounts.single : null;
  bool _pickedByHand = false;
  late bool _otherAccount = _accounts.isEmpty;

  bool get _showPassword => _otherAccount || _selected != null;

  void _useOtherAccount(bool other) => setState(() {
        _otherAccount = other;
        _passwordCtrl.clear();
      });

  Future<void> _forget(RememberedAccount account) async {
    await RememberedAccounts.forget(account.identifier);
    if (!mounted) return;
    setState(() {
      _accounts = RememberedAccounts.list();
      _selected = _accounts.length == 1 ? _accounts.single : null;
      _pickedByHand = false;
      _otherAccount = _accounts.isEmpty;
      _passwordCtrl.clear();
    });
  }

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    final identifier = _otherAccount ? _identifierCtrl.text.trim() : _selected?.identifier ?? '';
    if (identifier.isEmpty || _passwordCtrl.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(tr('Por favor, complete todos los campos'), style: TextStyle(color: AppTheme.onBlue)),
        backgroundColor: AppTheme.night,
      ));
      return;
    }
    setState(() => _isLoading = true);
    final success = await ref.read(authProvider.notifier).login(identifier, _passwordCtrl.text);
    if (!mounted) return;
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
      tag: tr('Acceso'),
      lines: trLines(['HOLA', 'DE NUEVO.']),
      headSize: width * 0.2,
      sheet: AutofillGroup(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const LanguageSelector(padding: EdgeInsets.only(bottom: 20)),
            Text(_otherAccount ? tr('Ingresa con tu cuenta del colegio') : tr('Continuar como'),
                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text(
              _otherAccount
                  ? tr('Docentes y personal: tu correo institucional. Familias y estudiantes: tu C.I.')
                  : tr('Toca tu cuenta y escribe solo tu contraseña.'),
              style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray),
            ),
            const SizedBox(height: 24),
            if (!_otherAccount)
              RememberedAccountsPicker(
                accounts: _accounts,
                selected: _selected,
                enabled: !_isLoading,
                onSelect: (a) => setState(() {
                  if (a.identifier != _selected?.identifier) _passwordCtrl.clear();
                  _selected = a;
                  _pickedByHand = true;
                }),
                onForget: _forget,
              )
            else
              PosterField(
                fieldKey: const Key('login-identifier'),
                label: tr('CORREO INSTITUCIONAL O C.I.'),
                controller: _identifierCtrl,
                icon: Icons.person_outline_rounded,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.username],
              ).animate().fade(delay: 100.ms).slideY(begin: 0.1),
            if (_showPassword) ...[
              const SizedBox(height: 16),
              PosterField(
                // Otra cuenta, otro campo: así vuelve a tomar el foco.
                key: ValueKey(_otherAccount ? 'other' : _selected?.identifier),
                autofocus: !_otherAccount && _pickedByHand,
                fieldKey: const Key('login-password'),
                label: tr('CONTRASEÑA'),
                controller: _passwordCtrl,
                icon: Icons.lock_outline_rounded,
                obscure: _obscure,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _isLoading ? null : _handleLogin(),
                autofillHints: const [AutofillHints.password],
                suffix: IconButton(
                  tooltip: _obscure ? tr('Mostrar contraseña') : tr('Ocultar contraseña'),
                  icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                      color: AppTheme.slateGray),
                  onPressed: () => setState(() => _obscure = !_obscure),
                ),
              ).animate().fade(delay: 160.ms).slideY(begin: 0.1),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => context.push('/forgot-password'),
                  child: Text(tr('¿Olvidaste tu contraseña?'),
                      style: textTheme.bodyMedium?.copyWith(color: AppTheme.swissBlue, fontWeight: FontWeight.w700)),
                ),
              ),
              const SizedBox(height: 8),
              PosterPill(
                key: const Key('login-submit'),
                label: tr('Ingresar'),
                icon: Icons.login_rounded,
                style: PosterPillStyle.dark,
                loading: _isLoading,
                onPressed: _handleLogin,
              ).animate().fade(delay: 220.ms).slideY(begin: 0.2),
            ],
            if (_accounts.isNotEmpty)
              TextButton(
                key: const Key('login-switch'),
                onPressed: _isLoading ? null : () => _useOtherAccount(!_otherAccount),
                child: Text(_otherAccount ? tr('Ver mis cuentas guardadas') : tr('Usar otra cuenta'),
                    style: textTheme.bodyMedium?.copyWith(color: AppTheme.swissBlue, fontWeight: FontWeight.w700)),
              ),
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
              label: Text(tr('Soy estudiante: entrar con mi carnet QR'),
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
              onPressed: () => context.push('/student-qr-login'),
            ).animate().fade(delay: 280.ms),
            const Spacer(),
            const SizedBox(height: 16),
            Wrap(
              alignment: WrapAlignment.center,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(tr('¿Aún no tienes cuenta?'), style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray)),
                TextButton(
                  onPressed: () => context.pushReplacement('/register'),
                  child: Text(tr('Créala aquí'),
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
