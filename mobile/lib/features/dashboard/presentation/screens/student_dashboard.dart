import 'package:uecg_app/features/dashboard/presentation/widgets/offline_strip.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/motion/app_motion.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/swiss_bottom_nav_bar.dart';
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
          const OfflineStrip(),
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
