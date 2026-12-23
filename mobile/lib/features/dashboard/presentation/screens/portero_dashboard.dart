import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/motion/app_motion.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/swiss_bottom_nav_bar.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../notifications/presentation/widgets/notification_bell.dart';
import '../providers/portero_provider.dart';
import '../views/portero/portero_history_view.dart';
import '../views/portero/portero_home_view.dart';
import '../views/portero/portero_profile_view.dart';
import '../views/portero/portero_scan_view.dart';

/// Panel móvil del PORTERO: inicio, escáner (salida / pasillo), historial y perfil.
class PorteroDashboard extends ConsumerStatefulWidget {
  const PorteroDashboard({super.key});

  @override
  ConsumerState<PorteroDashboard> createState() => _PorteroDashboardState();
}

class _PorteroDashboardState extends ConsumerState<PorteroDashboard> {
  int _currentIndex = 0;

  static const List<String> _titles = ['PORTERÍA', 'ESCANEAR', 'HISTORIAL', 'MI PERFIL'];

  void _goTo(int index) {
    setState(() => _currentIndex = index);
    ref.invalidate(offlineCardsProvider);
    if (index == 0) {
      ref.invalidate(porteroSummaryProvider);
      ref.invalidate(porteroRecentProvider);
      ref.invalidate(visitorsProvider);
    } else if (index == 2) {
      ref.invalidate(porteroHistoryProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isOffline = ref.watch(authProvider.select((s) => s.isOffline));
    // Mantiene la lista al día aunque no se abra el escáner.
    ref.watch(offlineCardsProvider);

    final views = <Widget>[
      PorteroHomeView(onNavigate: _goTo),
      PorteroScanView(active: _currentIndex == 1),
      const PorteroHistoryView(),
      const PorteroProfileView(),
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
                            'Sin conexión · se reconocen carnets, pero no se registran salidas',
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
          SwissNavBarItem(icon: Icons.qr_code_scanner_outlined, activeIcon: Icons.qr_code_scanner_rounded, label: 'ESCANEAR'),
          SwissNavBarItem(icon: Icons.history_outlined, activeIcon: Icons.history_rounded, label: 'HISTORIAL'),
          SwissNavBarItem(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'PERFIL'),
        ],
      ),
    );
  }
}
