import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/motion/app_motion.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/swiss_bottom_nav_bar.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../notifications/presentation/widgets/notification_bell.dart';
// Vistas del rol estudiante
import '../views/student/student_home_view.dart';
import '../views/student/student_grades_view.dart';
import '../views/student/student_schedule_view.dart';
import '../views/student/student_profile_view.dart';

class StudentDashboard extends ConsumerStatefulWidget {
  const StudentDashboard({super.key});

  @override
  ConsumerState<StudentDashboard> createState() => _StudentDashboardState();
}

class _StudentDashboardState extends ConsumerState<StudentDashboard> {
  int _currentIndex = 0;

  static const List<String> _titles = [
    'PANEL ESTUDIANTIL',
    'MIS NOTAS',
    'MI HORARIO',
    'MI PERFIL',
  ];

  void _goTo(int index) => setState(() => _currentIndex = index);

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isOffline = ref.watch(authProvider.select((s) => s.isOffline));

    final views = <Widget>[
      StudentHomeView(onNavigate: _goTo),
      const StudentGradesView(),
      const StudentScheduleView(),
      const StudentProfileView(),
    ];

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
              position: Tween<Offset>(
                begin: const Offset(0, 0.25),
                end: Offset.zero,
              ).animate(animation),
              child: child,
            ),
          ),
          child: Text(
            _titles[_currentIndex],
            key: ValueKey(_currentIndex),
            style: textTheme.labelSmall,
          ),
        ),
        actions: const [NotificationBell(), SizedBox(width: 8)],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: Column(
        children: [
          // Aviso de conexión: aparece solo cuando se usan datos en caché.
          AnimatedSize(
            duration: AppMotion.scaled(context, AppMotion.base),
            curve: AppMotion.enter,
            child: isOffline
                ? Container(
                    width: double.infinity,
                    color: AppTheme.warningSoft,
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                    child: Row(
                      children: [
                        const Icon(Icons.cloud_off_rounded, size: 16, color: AppTheme.warning),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Sin conexión · mostrando datos guardados',
                            style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.warning),
                          ),
                        ),
                      ],
                    ),
                  )
                : const SizedBox(width: double.infinity),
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
          SwissNavBarItem(icon: Icons.analytics_outlined, activeIcon: Icons.analytics_rounded, label: 'NOTAS'),
          SwissNavBarItem(icon: Icons.calendar_today_outlined, activeIcon: Icons.calendar_month_rounded, label: 'HORARIO'),
          SwissNavBarItem(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'PERFIL'),
        ],
      ),
    );
  }
}
