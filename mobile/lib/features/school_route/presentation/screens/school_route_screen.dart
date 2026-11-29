import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/person_avatar.dart';
import '../../../dashboard/data/models/schedule_slot_model.dart';
import '../../data/mapbox_config.dart';
import '../../domain/departure_plan.dart';
import '../../domain/school_route_models.dart';
import '../providers/school_route_provider.dart';

/// "Ir al colegio": tu ubicación, el colegio y el camino entre ambos.
class SchoolRouteScreen extends ConsumerStatefulWidget {
  const SchoolRouteScreen({super.key, this.tokenOverride, this.todaySlots = const []});

  /// Horario de hoy del usuario (o del hijo) para sugerir la hora de salida.
  final List<ScheduleSlotModel> todaySlots;

  /// Solo para pruebas; en la app se usa [MapboxConfig.token].
  final String? tokenOverride;

  @override
  ConsumerState<SchoolRouteScreen> createState() => _SchoolRouteScreenState();
}

class _SchoolRouteScreenState extends ConsumerState<SchoolRouteScreen> {
  final _map = MapController();
  bool _mapReady = false;

  String get _token => widget.tokenOverride ?? MapboxConfig.token;
  bool get _configured => MapboxConfig.isPublicToken(_token);

  @override
  void initState() {
    super.initState();
    if (_configured) {
      Future.microtask(() => ref.read(schoolRouteProvider.notifier).locateAndRoute());
    }
  }

  void _fit(SchoolRouteState s) {
    if (!_mapReady) return;
    final pts = <LatLng>[SchoolLocation.point, if (s.origin != null) s.origin!, ...?s.route?.points];
    if (pts.length < 2) {
      _map.move(SchoolLocation.point, 16);
      return;
    }
    _map.fitCamera(CameraFit.bounds(
      bounds: LatLngBounds.fromPoints(pts),
      padding: const EdgeInsets.fromLTRB(48, 96, 48, 300),
      maxZoom: 17,
    ));
  }

  Future<void> _openNavigation(TravelMode mode) async {
    HapticFeedback.selectionClick();
    final p = SchoolLocation.point;
    final uri = Uri.parse(
      'https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}&travelmode=${mode.googleMode}',
    );
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No se pudo abrir la navegación en este teléfono.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(schoolRouteProvider);
    final satellite = ref.watch(satelliteProvider);
    final route = state.route;
    final plan = route == null
        ? null
        : DeparturePlan.compute(slots: widget.todaySlots, travelSeconds: route.durationSeconds.round(), now: DateTime.now());
    ref.listen(schoolRouteProvider, (prev, next) {
      if (prev?.route != next.route || prev?.origin != next.origin) _fit(next);
    });

    return Scaffold(
      backgroundColor: AppTheme.background,
      body: Stack(
        children: [
          Positioned.fill(child: _configured ? _buildMap(state, satellite) : _NotConfigured()),
          Positioned(
            top: 0,
            left: 0,
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: _RoundButton(
                  icon: Icons.arrow_back_rounded,
                  tooltip: 'Volver',
                  onTap: () => Navigator.of(context).maybePop(),
                ),
              ),
            ),
          ),
          if (_configured)
            Positioned(
              top: 0,
              right: 0,
              child: SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    children: [
                      _RoundButton(
                        icon: Icons.my_location_rounded,
                        tooltip: 'Actualizar mi ubicación',
                        onTap: state.loading ? null : () => ref.read(schoolRouteProvider.notifier).locateAndRoute(),
                      ),
                      const SizedBox(height: 10),
                      _RoundButton(
                        key: const Key('map-satellite'),
                        icon: satellite ? Icons.map_rounded : Icons.satellite_alt_rounded,
                        tooltip: satellite ? 'Ver mapa de calles' : 'Ver satélite',
                        onTap: () {
                          HapticFeedback.selectionClick();
                          ref.read(satelliteProvider.notifier).toggle();
                        },
                      ),
                    ],
                  ),
                ),
              ),
            ),
          Align(
            alignment: Alignment.bottomCenter,
            child: _RoutePanel(
              state: state,
              plan: plan,
              configured: _configured,
              onMode: (m) => ref.read(schoolRouteProvider.notifier).setMode(m),
              onRetry: () => ref.read(schoolRouteProvider.notifier).locateAndRoute(),
              onSettings: () => ref.read(locationServiceProvider).openSettings(),
              onNavigate: () => _openNavigation(state.mode),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMap(SchoolRouteState state, bool satellite) {
    // Sobre satélite y modo oscuro la línea va en celeste para que resalte.
    final routeColor = (AppTheme.isDark || satellite) ? const Color(0xFF38BDF8) : AppTheme.swissBlue;
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        initialCenter: SchoolLocation.point,
        initialZoom: 15,
        minZoom: 4,
        maxZoom: 19,
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
        onMapReady: () {
          _mapReady = true;
          _fit(ref.read(schoolRouteProvider));
        },
      ),
      children: [
        TileLayer(
          urlTemplate: MapboxConfig.tilesUrl(dark: AppTheme.isDark, satellite: satellite),
          additionalOptions: {'accessToken': _token},
          userAgentPackageName: 'com.example.uecg_app',
        ),
        if (state.route != null && state.route!.points.length > 1)
          PolylineLayer(
            polylines: [
              Polyline(
                points: state.route!.points,
                strokeWidth: 6,
                color: routeColor,
                borderStrokeWidth: 2,
                borderColor: AppTheme.onBlue.withValues(alpha: 0.85),
                pattern: state.mode == TravelMode.walking
                    ? StrokePattern.dotted(spacingFactor: 1.6)
                    : const StrokePattern.solid(),
              ),
            ],
          ),
        MarkerLayer(
          markers: [
            Marker(
              point: SchoolLocation.point,
              width: 52,
              height: 52,
              child: const _SchoolPin(),
            ),
            if (state.origin != null)
              Marker(point: state.origin!, width: 28, height: 28, child: const _MePin()),
          ],
        ),
        const RichAttributionWidget(
          alignment: AttributionAlignment.bottomLeft,
          showFlutterMapAttribution: false,
          attributions: [
            TextSourceAttribution('© Mapbox'),
            TextSourceAttribution('© OpenStreetMap'),
          ],
        ),
      ],
    );
  }
}

class _RoutePanel extends StatelessWidget {
  const _RoutePanel({
    required this.state,
    required this.plan,
    required this.configured,
    required this.onMode,
    required this.onRetry,
    required this.onSettings,
    required this.onNavigate,
  });

  final SchoolRouteState state;
  final DeparturePlan? plan;
  final bool configured;
  final ValueChanged<TravelMode> onMode;
  final VoidCallback onRetry;
  final VoidCallback onSettings;
  final VoidCallback onNavigate;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final route = state.route;
    final error = state.error;

    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.18), blurRadius: 24, offset: const Offset(0, -4))],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 36,
                  height: 4,
                  decoration: BoxDecoration(color: AppTheme.lineGray, borderRadius: BorderRadius.circular(2)),
                ),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  const IconBadge(icon: Icons.school_rounded, accent: AppAccent.indigo, size: 40),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('IR AL COLEGIO', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray)),
                        const SizedBox(height: 2),
                        Text(
                          SchoolLocation.name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: SegmentedButton<TravelMode>(
                  key: const Key('travel-mode'),
                  showSelectedIcon: false,
                  style: SegmentedButton.styleFrom(
                    selectedBackgroundColor: AppTheme.swissBlue,
                    selectedForegroundColor: AppTheme.onBlue,
                    foregroundColor: AppTheme.inkBlack,
                    side: BorderSide(color: AppTheme.lineGray),
                    visualDensity: VisualDensity.compact,
                  ),
                  segments: [
                    for (final m in TravelMode.values)
                      ButtonSegment(value: m, icon: Icon(m.icon, size: 18), label: Text(m.label)),
                  ],
                  selected: {state.mode},
                  onSelectionChanged: (v) {
                    HapticFeedback.selectionClick();
                    onMode(v.first);
                  },
                ),
              ),
              const SizedBox(height: 14),
              if (!configured)
                _Notice(
                  icon: Icons.map_outlined,
                  accent: AppAccent.amber,
                  text: 'El mapa aún no está configurado. Puedes abrir la navegación igualmente.',
                )
              else if (state.loading)
                Row(
                  children: [
                    SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: AppTheme.swissBlue)),
                    const SizedBox(width: 12),
                    Expanded(child: Text('Buscando el mejor camino…', style: textTheme.bodyMedium)),
                  ],
                )
              else if (error != null)
                _Notice(
                  icon: Icons.location_off_outlined,
                  accent: AppAccent.rose,
                  text: error.message,
                  actionLabel: error.canOpenSettings ? 'AJUSTES' : 'REINTENTAR',
                  onAction: error.canOpenSettings ? onSettings : onRetry,
                )
              else if (state.arrived)
                _Notice(icon: Icons.celebration_outlined, accent: AppAccent.emerald, text: '¡Ya estás en el colegio!')
              else if (route != null)
                Row(
                  children: [
                    Expanded(child: _Stat(icon: Icons.schedule_rounded, accent: AppAccent.sky, value: route.durationLabel, label: 'TIEMPO')),
                    const SizedBox(width: 10),
                    Expanded(child: _Stat(icon: Icons.straighten_rounded, accent: AppAccent.violet, value: route.distanceLabel, label: 'DISTANCIA')),
                    if (route.steps.isNotEmpty) ...[
                      const SizedBox(width: 10),
                      IconButton.filledTonal(
                        tooltip: 'Ver indicaciones',
                        onPressed: () => _showSteps(context, route),
                        icon: const Icon(Icons.format_list_numbered_rounded),
                      ),
                    ],
                  ],
                ),
              if (plan != null && route != null && !state.loading && error == null) ...[
                const SizedBox(height: 10),
                _DepartureBanner(plan: plan!),
              ],
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: onNavigate,
                  icon: const Icon(Icons.navigation_rounded),
                  label: const Text('ABRIR NAVEGACIÓN'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showSteps(BuildContext context, SchoolRoute route) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.6,
        maxChildSize: 0.9,
        builder: (context, controller) => ListView.separated(
          controller: controller,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          itemCount: route.steps.length,
          separatorBuilder: (_, __) => Divider(height: 1, color: AppTheme.lineGray),
          itemBuilder: (context, i) {
            final s = route.steps[i];
            return ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(
                radius: 14,
                backgroundColor: AppAccent.indigo.soft,
                child: Text('${i + 1}', style: TextStyle(fontSize: 12, color: AppAccent.indigo.color, fontWeight: FontWeight.w700)),
              ),
              title: Text(s.instruction),
              trailing: s.distanceMeters > 0
                  ? Text(formatDistance(s.distanceMeters), style: TextStyle(color: AppTheme.slateGray, fontSize: 12))
                  : null,
            );
          },
        ),
      ),
    );
  }
}

class _DepartureBanner extends StatelessWidget {
  const _DepartureBanner({required this.plan});

  final DeparturePlan plan;

  @override
  Widget build(BuildContext context) {
    final late = plan.status == DepartureStatus.leaveNow;
    final mins = plan.firstClass.difference(DateTime.now()).inMinutes;
    return _Notice(
      icon: late ? Icons.directions_run_rounded : Icons.alarm_rounded,
      accent: late ? AppAccent.rose : AppAccent.amber,
      text: late
          ? '¡Sal ya! La primera clase (${plan.subject}) empieza en $mins min, a las ${hhmm(plan.firstClass)}.'
          : 'Sal a las ${hhmm(plan.leaveAt)} para llegar a ${plan.subject} de las ${hhmm(plan.firstClass)}.',
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.icon, required this.accent, required this.value, required this.label});

  final IconData icon;
  final AppAccent accent;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: accent.soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Row(
        children: [
          Icon(icon, size: 20, color: accent.color),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9, color: AppTheme.slateGray)),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(value, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, color: accent.color)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({required this.icon, required this.accent, required this.text, this.actionLabel, this.onAction});

  final IconData icon;
  final AppAccent accent;
  final String text;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: accent.soft, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
      child: Row(
        children: [
          Icon(icon, color: accent.color, size: 22),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: TextStyle(color: AppTheme.inkBlack, fontSize: 13))),
          if (actionLabel != null && onAction != null)
            TextButton(onPressed: onAction, child: Text(actionLabel!, style: TextStyle(color: accent.color, fontWeight: FontWeight.w700))),
        ],
      ),
    );
  }
}

class _NotConfigured extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppTheme.surfaceTint,
      alignment: const Alignment(0, -0.35),
      padding: const EdgeInsets.symmetric(horizontal: 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const IconBadge(icon: Icons.map_outlined, accent: AppAccent.sky, size: 72),
          const SizedBox(height: 16),
          Text(
            'Falta el token de Mapbox',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text(
            'Compila la app con MAPBOX_TOKEN en env/local.json para ver el mapa y el camino.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppTheme.slateGray),
          ),
        ],
      ),
    );
  }
}

class _RoundButton extends StatelessWidget {
  const _RoundButton({super.key, required this.icon, required this.tooltip, required this.onTap});

  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppTheme.pureWhite,
      shape: const CircleBorder(),
      elevation: 3,
      child: IconButton(tooltip: tooltip, onPressed: onTap, icon: Icon(icon, color: AppTheme.inkBlack)),
    );
  }
}

class _SchoolPin extends StatelessWidget {
  const _SchoolPin();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: const LinearGradient(colors: [Color(0xFF4F46E5), Color(0xFF7C3AED)]),
        border: Border.all(color: Colors.white, width: 3),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 4))],
      ),
      child: const Icon(Icons.school_rounded, color: Colors.white, size: 24),
    );
  }
}

class _MePin extends StatelessWidget {
  const _MePin();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: const Color(0xFF0284C7),
        border: Border.all(color: Colors.white, width: 3),
        boxShadow: [BoxShadow(color: const Color(0xFF0284C7).withValues(alpha: 0.4), blurRadius: 12, spreadRadius: 4)],
      ),
    );
  }
}
