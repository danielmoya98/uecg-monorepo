import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/motion/app_motion.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/swiss_bottom_nav_bar.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../notifications/presentation/widgets/notification_bell.dart';
import '../providers/director_provider.dart';
import '../views/director/director_alerts_view.dart';
import '../views/director/director_home_view.dart';
import '../views/director/director_profile_view.dart';
import '../views/director/director_requests_view.dart';

/// Panel móvil de Dirección: resumen del día, solicitudes, alertas y perfil.
class DirectorDashboard extends ConsumerStatefulWidget {
  const DirectorDashboard({super.key});

  @override
  ConsumerState<DirectorDashboard> createState() => _DirectorDashboardState();
}

class _DirectorDashboardState extends ConsumerState<DirectorDashboard> {
  int _currentIndex = 0;

  static const List<String> _titles = ['DIRECCIÓN', 'SOLICITUDES', 'ALERTAS', 'MI PERFIL'];

  void _goTo(int index) {
    setState(() => _currentIndex = index);
    // Cada pestaña se abre con datos al día.
    if (index == 0) ref.invalidate(directorSummaryProvider);
    if (index <= 1) ref.invalidate(pendingRequestsProvider);
    if (index == 0 || index == 2) ref.invalidate(directorAlertsProvider);
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isOffline = ref.watch(authProvider.select((s) => s.isOffline));

    final views = <Widget>[
      DirectorHomeView(onNavigate: _goTo),
      const DirectorRequestsView(),
      const DirectorAlertsView(),
      const DirectorProfileView(),
    ];

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        automaticallyImplyLeading: false,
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
            child: isOffline
                ? Container(
                    width: double.infinity,
                    color: AppTheme.warningSoft,
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                    child: Row(
                      children: [
                        Icon(Icons.cloud_off_rounded, size: 16, color: AppTheme.warning),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Sin conexión · no se pueden responder solicitudes',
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
          SwissNavBarItem(icon: Icons.inbox_outlined, activeIcon: Icons.inbox_rounded, label: 'SOLICITUDES'),
          SwissNavBarItem(icon: Icons.notifications_active_outlined, activeIcon: Icons.notifications_active_rounded, label: 'ALERTAS'),
          SwissNavBarItem(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'PERFIL'),
        ],
      ),
    );
  }
}
