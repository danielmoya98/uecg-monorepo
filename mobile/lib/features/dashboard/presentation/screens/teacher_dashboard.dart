import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/motion/app_motion.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/swiss_bottom_nav_bar.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../notifications/presentation/widgets/notification_bell.dart';
import '../providers/teacher_courses_provider.dart';
import '../providers/teacher_grades_provider.dart';
import '../widgets/pending_grades_sheet.dart';
// Vistas del rol docente
import '../views/teacher/teacher_home_view.dart';
import '../views/teacher/teacher_courses_view.dart';
import '../views/teacher/teacher_attendance_view.dart';
import '../views/teacher/teacher_profile_view.dart';

class TeacherDashboard extends ConsumerStatefulWidget {
  const TeacherDashboard({super.key});

  @override
  ConsumerState<TeacherDashboard> createState() => _TeacherDashboardState();
}

class _TeacherDashboardState extends ConsumerState<TeacherDashboard> {
  int _currentIndex = 0;

  static const List<String> _titles = ['PANEL DOCENTE', 'MIS CURSOS', 'ASISTENCIA', 'MI PERFIL'];

  void _goTo(int index) {
    // La lista pudo tomarse en la otra pestaña.
    if (index == 0 && _currentIndex != 0) ref.invalidate(teacherDayProvider);
    setState(() => _currentIndex = index);
  }

  Future<void> _sync() async {
    final messenger = ScaffoldMessenger.of(context);
    final result = await ref.read(pendingGradesProvider.notifier).syncAll();
    if (!mounted) return;
    final text = result.offline
        ? 'Sigues sin conexión. Se reintentará automáticamente.'
        : result.rejected > 0
            ? '${result.synced} sincronizada(s), ${result.rejected} rechazada(s). Toca el aviso para revisarlas.'
            : result.synced > 0
                ? 'Notas sincronizadas correctamente.'
                : 'No hay nada por sincronizar.';
    messenger.showSnackBar(SnackBar(content: Text(text)));
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isOffline = ref.watch(authProvider.select((s) => s.isOffline));
    final pending = ref.watch(pendingGradesProvider);

    final views = <Widget>[
      TeacherHomeView(onNavigate: _goTo),
      const TeacherCoursesView(),
      const TeacherAttendanceView(),
      const TeacherProfileView(),
    ];

    Widget banner({
      required IconData icon,
      required String text,
      required Color color,
      required Color soft,
      VoidCallback? onTap,
      String? action,
    }) {
      return InkWell(
        onTap: onTap,
        child: Container(
          width: double.infinity,
          color: soft,
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
          child: Row(
            children: [
              Icon(icon, size: 16, color: color),
              const SizedBox(width: 8),
              Expanded(child: Text(text, style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: color))),
              if (action != null)
                Text(action, style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.swissBlue)),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        title: AnimatedSwitcher(
          duration: AppMotion.scaled(context, AppMotion.base),
          switchInCurve: AppMotion.enter,
          transitionBuilder: (child, animation) => FadeTransition(
            opacity: animation,
            child: SlideTransition(
              position: Tween<Offset>(begin: const Offset(0, 0.25), end: Offset.zero).animate(animation),
              child: child,
            ),
          ),
          child: Text(_titles[_currentIndex], key: ValueKey(_currentIndex), style: textTheme.labelSmall),
        ),
        actions: const [NotificationBell(), SizedBox(width: 8)],
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: Column(
        children: [
          AnimatedSize(
            duration: AppMotion.scaled(context, AppMotion.base),
            curve: AppMotion.enter,
            child: Column(
              children: [
                if (isOffline)
                  banner(
                    icon: Icons.cloud_off_rounded,
                    text: 'Sin conexión · tus cambios se guardan en el dispositivo',
                    color: AppTheme.warning,
                    soft: AppTheme.warningSoft,
                  ),
                if (pending.count > 0)
                  banner(
                    icon: pending.syncing ? Icons.sync_rounded : Icons.sync_problem_rounded,
                    text: pending.rejected > 0
                        ? '${pending.count} planilla(s) de notas sin sincronizar · ${pending.rejected} rechazada(s)'
                        : '${pending.count} planilla(s) de notas sin sincronizar',
                    color: pending.rejected > 0 ? AppTheme.danger : AppTheme.warning,
                    soft: pending.rejected > 0 ? AppTheme.dangerSoft : AppTheme.warningSoft,
                    action: pending.syncing ? 'ENVIANDO…' : 'REVISAR',
                    onTap: pending.syncing
                        ? null
                        : () => showPendingGradesSheet(context, onSync: _sync),
                  ),
                if (!isOffline && pending.count == 0) const SizedBox(width: double.infinity),
              ],
            ),
          ),
          Expanded(
            child: IndexedStack(
              index: _currentIndex,
              children: [
                for (var i = 0; i < views.length; i++)
                  AnimatedOpacity(
                    opacity: i == _currentIndex ? 1 : 0,
                    duration: AppMotion.scaled(context, AppMotion.base),
                    curve: AppMotion.enter,
                    child: views[i],
                  ),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SwissBottomNavBar(
        currentIndex: _currentIndex,
        onTap: _goTo,
        items: [
          SwissNavBarItem(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'INICIO'),
          SwissNavBarItem(icon: Icons.book_outlined, activeIcon: Icons.menu_book_rounded, label: 'CURSOS'),
          SwissNavBarItem(icon: Icons.fact_check_outlined, activeIcon: Icons.fact_check_rounded, label: 'ASISTENCIA'),
          SwissNavBarItem(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'PERFIL'),
        ],
      ),
    );
  }
}
