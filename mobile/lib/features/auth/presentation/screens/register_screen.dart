import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/person_avatar.dart';
import '../../../../core/widgets/poster.dart';
import '../providers/auth_provider.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  int _selectedRoleIndex = 0;
  final _ciCtrl = TextEditingController();
  final _birthDateCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _isLoading = false;
  bool _obscure = true;

  @override
  void initState() {
    super.initState();
    _passwordCtrl.addListener(() {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _ciCtrl.dispose();
    _birthDateCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleRegister() async {
    setState(() => _isLoading = true);
    bool success = _selectedRoleIndex == 0
        ? await ref
            .read(authProvider.notifier)
            .registerStudent(_ciCtrl.text.trim(), _birthDateCtrl.text.trim(), _passwordCtrl.text)
        : await ref.read(authProvider.notifier).registerGuardian(_ciCtrl.text.trim(), _passwordCtrl.text);

    setState(() => _isLoading = false);

    if (success && mounted) {
      _showSuccessDialog();
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(ref.read(authProvider).errorMessage),
        backgroundColor: Colors.red.shade800,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      ));
    }
  }

  void _showSuccessDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusLg)),
        backgroundColor: AppTheme.pureWhite,
        title: Text(tr('CUENTA CREADA'), style: Theme.of(context).textTheme.displayLarge),
        content: Text(tr('Validamos tus datos con la inscripción del colegio. Ya puedes usar la app.'),
            style: Theme.of(context).textTheme.bodyLarge),
        actions: [
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.swissBlue, foregroundColor: AppTheme.onBlue),
            onPressed: () {
              Navigator.pop(context);
              context.go(_selectedRoleIndex == 0 ? '/dashboard/student' : '/dashboard/parent');
            },
            child: Text(tr('IR A MI PANEL')),
          ),
        ],
      ),
    );
  }

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final current = DateTime.tryParse(_birthDateCtrl.text);
    final picked = await showDatePicker(
      context: context,
      initialDate: current ?? DateTime(now.year - 12),
      firstDate: DateTime(now.year - 30),
      lastDate: DateTime(now.year - 3),
      helpText: tr('FECHA DE NACIMIENTO'),
    );
    if (picked == null) return;
    String two(int n) => n.toString().padLeft(2, '0');
    // La API espera AAAA-MM-DD.
    _birthDateCtrl.text = '${picked.year}-${two(picked.month)}-${two(picked.day)}';
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isStudent = _selectedRoleIndex == 0;
    final width = MediaQuery.sizeOf(context).width;

    return AuthPosterScaffold(
      tag: tr('Nueva cuenta'),
      lines: trLines(['CREA TU', 'CUENTA.']),
      people: isStudent ? const [PersonKind.boy, PersonKind.girl] : const [PersonKind.woman, PersonKind.man],
      headSize: width * 0.2,
      sheet: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Tipo de cuenta: píldora con dos opciones.
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(color: AppTheme.surfaceTint, borderRadius: BorderRadius.circular(40)),
            child: Row(
              children: [
                _buildRoleTab(tr('Soy estudiante'), 0, textTheme),
                _buildRoleTab(tr('Soy padre o tutor'), 1, textTheme),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(
            isStudent
                ? tr('Usa tu C.I. y tu fecha de nacimiento tal como figuran en tu inscripción.')
                : tr('Usa el C.I. que registraste al inscribir a tu hijo o hija.'),
            style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray),
          ),
          const SizedBox(height: 20),
          PosterField(
            fieldKey: const Key('register-ci'),
            label: tr('CARNET DE IDENTIDAD (C.I.)'),
            controller: _ciCtrl,
            icon: Icons.badge_outlined,
            keyboardType: TextInputType.number,
            textInputAction: TextInputAction.next,
          ),
          if (isStudent) ...[
            const SizedBox(height: 16),
            PosterField(
              fieldKey: const Key('register-birthdate'),
              label: tr('FECHA DE NACIMIENTO'),
              controller: _birthDateCtrl,
              hint: tr('Toca para elegir'),
              icon: Icons.cake_outlined,
              readOnly: true,
              onTap: _pickBirthDate,
            ),
          ],
          const SizedBox(height: 16),
          PosterField(
            fieldKey: const Key('register-password'),
            label: tr('CREA UNA CONTRASEÑA'),
            controller: _passwordCtrl,
            icon: Icons.lock_outline_rounded,
            obscure: _obscure,
            suffix: IconButton(
              tooltip: _obscure ? tr('Mostrar contraseña') : tr('Ocultar contraseña'),
              icon:
                  Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined, color: AppTheme.slateGray),
              onPressed: () => setState(() => _obscure = !_obscure),
            ),
          ),
          if (_passwordCtrl.text.isNotEmpty) ...[
            const SizedBox(height: 12),
            _buildPasswordStrengthBar(),
          ],
          const SizedBox(height: 24),
          PosterPill(
            key: const Key('register-submit'),
            label: tr('Crear mi cuenta'),
            icon: Icons.person_add_alt_1_rounded,
            style: PosterPillStyle.dark,
            loading: _isLoading,
            onPressed: _handleRegister,
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: AppTheme.infoSoft, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.info_outline_rounded, size: 18, color: AppTheme.info),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    tr('Docentes y personal del colegio no se registran aquí: su cuenta la crea Dirección.'),
                    style: textTheme.bodySmall?.copyWith(color: AppTheme.inkBlack),
                  ),
                ),
              ],
            ),
          ),
          const Spacer(),
          const SizedBox(height: 8),
          Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(tr('¿Ya tienes cuenta?'), style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray)),
              TextButton(
                onPressed: () => context.pushReplacement('/login'),
                child: Text(
                  tr('Inicia sesión'),
                  style: textTheme.bodyMedium?.copyWith(color: AppTheme.swissBlue, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildRoleTab(String label, int index, TextTheme textTheme) {
    final isSelected = _selectedRoleIndex == index;
    return Expanded(
      child: Semantics(
        selected: isSelected,
        button: true,
        child: GestureDetector(
          onTap: () => setState(() => _selectedRoleIndex = index),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            padding: const EdgeInsets.symmetric(vertical: 12),
            decoration: BoxDecoration(
              color: isSelected ? AppTheme.brandBlue : Colors.transparent,
              borderRadius: BorderRadius.circular(40),
            ),
            alignment: Alignment.center,
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: textTheme.bodyMedium?.copyWith(
                fontWeight: FontWeight.w800,
                color: isSelected ? AppTheme.onBlue : AppTheme.slateGray,
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPasswordStrengthBar() {
    final password = _passwordCtrl.text;
    int score = 0;
    if (password.length >= 8) score++;
    if (RegExp(r'[A-Z]').hasMatch(password)) score++;
    if (RegExp(r'[0-9]').hasMatch(password)) score++;
    if (RegExp(r'[^A-Za-z0-9]').hasMatch(password)) score++;

    Color color;
    String label;
    switch (score) {
      case 1:
        color = Colors.red.shade600;
        label = tr('DÉBIL');
        break;
      case 2:
        color = Colors.amber.shade700;
        label = tr('ACEPTABLE');
        break;
      case 3:
        color = Colors.blue.shade600;
        label = tr('BUENA');
        break;
      case 4:
        color = Colors.green.shade600;
        label = tr('EXCELENTE');
        break;
      default:
        color = Colors.grey.shade400;
        label = tr('INSEGURA');
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(tr('SEGURIDAD: {texto}', {'texto': label}),
                style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, letterSpacing: 1.2, color: color)),
            Text('$score/4', style: TextStyle(fontSize: 9, fontWeight: FontWeight.bold, color: AppTheme.slateGray)),
          ],
        ),
        const SizedBox(height: 6),
        Row(
          children: List.generate(4, (index) {
            return Expanded(
              child: Container(
                height: 3,
                margin: EdgeInsets.only(right: index < 3 ? 4 : 0),
                color: index < score ? color : AppTheme.lineGray,
              ),
            );
          }),
        ),
      ],
    );
  }
}
