import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/swiss_background.dart';

/// Recuperación de acceso sin correo: la plataforma no envía códigos por e-mail.
/// La contraseña la restablece Dirección y se cambia en el primer ingreso.
class ForgotPasswordScreen extends StatelessWidget {
  const ForgotPasswordScreen({super.key});

  @translatable
  static const steps = [
    'Acércate a Dirección (o Secretaría) del colegio con tu carnet de identidad.',
    'Restablecen tu contraseña y te entregan una clave temporal.',
    'Ingresa con la clave temporal: la app te pedirá crear una nueva.',
  ];

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: SwissBackground(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(32.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(tr('SEGURIDAD'), style: textTheme.labelSmall).animate().fade().slideY(begin: 0.2),
              const SizedBox(height: 8),
              Text(tr('RECUPERAR\nACCESO'), style: textTheme.displayLarge).animate().fade(delay: 100.ms).slideY(begin: 0.2),
              const SizedBox(height: 24),
              Container(width: 64, height: 4, color: AppTheme.swissBlue)
                  .animate()
                  .fade(delay: 150.ms)
                  .scaleX(alignment: Alignment.centerLeft, duration: 600.ms, curve: Curves.easeOutExpo),
              const SizedBox(height: 40),
              Text(
                tr('Por seguridad, la contraseña la restablece Dirección del colegio. No se envían códigos por correo.'),
                style: textTheme.bodyLarge,
              ).animate().fade(delay: 200.ms),
              const SizedBox(height: 24),
              for (var i = 0; i < steps.length; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 28,
                        height: 28,
                        alignment: Alignment.center,
                        color: AppTheme.inkBlack,
                        child: Text(
                          '${i + 1}',
                          style: TextStyle(color: AppTheme.pureWhite, fontWeight: FontWeight.w800),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(child: Text(tr(steps[i]), style: textTheme.bodyMedium)),
                    ],
                  ),
                ).animate().fade(delay: (250 + i * 80).ms).slideX(begin: 0.05),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  key: const Key('forgot-back-to-login'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.onBlue,
                    padding: const EdgeInsets.symmetric(vertical: 20),
                  ),
                  onPressed: () => context.canPop() ? context.pop() : context.go('/login'),
                  child: Text(tr('VOLVER AL INICIO DE SESIÓN')),
                ),
              ).animate().fade(delay: 500.ms),
            ],
          ),
        ),
      ),
    );
  }
}
