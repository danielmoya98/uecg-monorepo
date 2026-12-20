/// Ruta del panel que corresponde a cada rol.
///
/// Fuente única para splash, login y configuración de contraseña. Los roles de
/// gestión (y cualquier rol personalizado creado en RBAC) van a la pantalla
/// «usa el panel web»: nunca deben caer en el panel de estudiante.
String dashboardPathForRole(Object? rawRole) {
  final role = (rawRole ?? '').toString().trim().toUpperCase();
  switch (role) {
    case 'DOCENTE':
      return '/dashboard/teacher';
    case 'PADRE':
    case 'TUTOR':
      return '/dashboard/parent';
    case 'PORTERO':
      return '/dashboard/portero';
    case 'DIRECTOR':
      return '/dashboard/director';
    case 'ESTUDIANTE':
      return '/dashboard/student';
    default:
      return '/dashboard/web-only';
  }
}
