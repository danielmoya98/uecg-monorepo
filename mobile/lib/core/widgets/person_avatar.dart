import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Tipo de persona para elegir icono y color del avatar.
enum PersonKind {
  boy(Icons.boy_rounded, AppAccent.sky, AppAccent.indigo),
  girl(Icons.girl_rounded, AppAccent.rose, AppAccent.fuchsia),
  student(Icons.face_rounded, AppAccent.indigo, AppAccent.violet),
  man(Icons.man_rounded, AppAccent.indigo, AppAccent.sky),
  woman(Icons.woman_rounded, AppAccent.fuchsia, AppAccent.rose),
  guardian(Icons.family_restroom_rounded, AppAccent.violet, AppAccent.indigo),
  teacher(Icons.co_present_rounded, AppAccent.teal, AppAccent.emerald),
  porter(Icons.shield_rounded, AppAccent.amber, AppAccent.orange),
  staff(Icons.badge_rounded, AppAccent.indigo, AppAccent.teal);

  const PersonKind(this.icon, this.accent, this.accent2);
  final IconData icon;
  final AppAccent accent;
  final AppAccent accent2;

  static bool _female(String? g) => g?.toUpperCase().startsWith('F') ?? false;
  static bool _male(String? g) => g?.toUpperCase().startsWith('M') ?? false;

  /// Estudiante según su género (`MASCULINO` / `FEMENINO`).
  static PersonKind ofStudent(String? gender) =>
      _female(gender) ? girl : (_male(gender) ? boy : student);

  /// Tutor según el parentesco (`PADRE` / `MADRE` / `TUTOR`) o el género.
  static PersonKind ofGuardian({String? relationship, String? gender}) {
    final r = relationship?.toUpperCase();
    if (r == 'MADRE' || _female(gender)) return woman;
    if (r == 'PADRE' || _male(gender)) return man;
    return guardian;
  }

  /// Usuario en sesión según su rol.
  static PersonKind forRole(String? role, {String? gender}) {
    final r = role?.toUpperCase() ?? '';
    if (r.contains('ESTUDIANTE')) return ofStudent(gender);
    if (r.contains('PADRE') || r.contains('TUTOR')) return ofGuardian(gender: gender);
    if (r.contains('DOCENTE')) return teacher;
    if (r.contains('PORTER')) return porter;
    return staff;
  }
}

/// Avatar redondo con icono de persona.
/// - [PersonAvatar]: fondo suave y icono de color (listas).
/// - [PersonAvatar.hero]: degradado de color e icono blanco (cabecera de perfil).
class PersonAvatar extends StatelessWidget {
  const PersonAvatar({super.key, required this.kind, this.size = 40, this.onColor = false}) : hero = false;

  const PersonAvatar.hero({super.key, required this.kind, this.size = 88})
      : hero = true,
        onColor = false;

  final PersonKind kind;
  final double size;
  final bool hero;

  /// Sobre un fondo de color (p. ej. tarjeta azul): blanco translúcido.
  final bool onColor;

  @override
  Widget build(BuildContext context) {
    final iconSize = size * (hero ? 0.6 : 0.62);
    if (hero) {
      return Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [kind.accent._strong, kind.accent2._strong],
          ),
          boxShadow: [
            BoxShadow(color: kind.accent._strong.withValues(alpha: 0.32), blurRadius: 20, offset: const Offset(0, 8)),
          ],
        ),
        child: Icon(kind.icon, size: iconSize, color: AppTheme.onBlue),
      );
    }
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: onColor ? AppTheme.onBlue.withValues(alpha: 0.18) : kind.accent.soft,
      ),
      child: Icon(kind.icon, size: iconSize, color: onColor ? AppTheme.onBlue : kind.accent.color),
    );
  }
}

extension on AppAccent {
  /// Tono intenso para degradados con icono blanco (contraste en ambos temas).
  Color get _strong => switch (this) {
        AppAccent.indigo => const Color(0xFF4F46E5),
        AppAccent.sky => const Color(0xFF0284C7),
        AppAccent.teal => const Color(0xFF0D9488),
        AppAccent.emerald => const Color(0xFF059669),
        AppAccent.amber => const Color(0xFFD97706),
        AppAccent.orange => const Color(0xFFEA580C),
        AppAccent.rose => const Color(0xFFE11D48),
        AppAccent.fuchsia => const Color(0xFFC026D3),
        AppAccent.violet => const Color(0xFF7C3AED),
      };
}

/// Icono dentro de un cuadro redondeado de color suave (accesos y secciones).
class IconBadge extends StatelessWidget {
  const IconBadge({super.key, required this.icon, required this.accent, this.size = 40});

  final IconData icon;
  final AppAccent accent;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: accent.soft, borderRadius: BorderRadius.circular(size * 0.3)),
        child: Icon(icon, size: size * 0.55, color: accent.color),
      );
}
