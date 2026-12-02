import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../theme/app_theme.dart';

/// Tipo de persona: elige el avatar 3D (`assets/avatars/<nombre>.svg`).
enum PersonKind {
  boy,
  girl,
  student,
  man,
  woman,
  guardian,
  teacher,
  porter,
  staff;

  /// Ilustración por capas, sin rostro, con volumen de "plastilina".
  String get asset => 'assets/avatars/$name.svg';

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

/// Avatar redondo con la ilustración 3D de la persona.
/// - [PersonAvatar]: tamaño de lista.
/// - [PersonAvatar.hero]: cabecera de perfil, con aro y sombra.
class PersonAvatar extends StatelessWidget {
  const PersonAvatar({super.key, required this.kind, this.size = 40, this.onColor = false}) : hero = false;

  const PersonAvatar.hero({super.key, required this.kind, this.size = 88})
      : hero = true,
        onColor = false;

  final PersonKind kind;
  final double size;
  final bool hero;

  /// Sobre un fondo de color (p. ej. tarjeta azul): aro blanco para que se despegue.
  final bool onColor;

  @override
  Widget build(BuildContext context) {
    final ring = hero ? size * 0.05 : (onColor ? 2.0 : 0.0);
    return Container(
      width: size,
      height: size,
      padding: EdgeInsets.all(ring),
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: ring > 0 ? AppTheme.onBlue : null,
        boxShadow: hero
            ? [BoxShadow(color: AppTheme.swissBlue.withValues(alpha: 0.28), blurRadius: 22, offset: const Offset(0, 10))]
            : null,
      ),
      // Rasterizado al tamaño final y cacheado por flutter_svg: liviano en listas largas.
      child: ExcludeSemantics(child: SvgPicture.asset(kind.asset, width: size - ring * 2, height: size - ring * 2)),
    );
  }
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
