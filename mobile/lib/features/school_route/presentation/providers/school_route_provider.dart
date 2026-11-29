import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';

import '../../data/school_route_prefs.dart';
import '../../data/school_route_repository.dart';
import '../../domain/departure_plan.dart';
import '../../domain/school_route_models.dart';

final schoolRouteRepositoryProvider = Provider<SchoolRouteRepository>((ref) => SchoolRouteRepository());
final locationServiceProvider = Provider<LocationService>((ref) => const LocationService());
final schoolRoutePrefsProvider = Provider<SchoolRoutePrefs>((ref) => SchoolRoutePrefs());

/// Último tiempo de viaje guardado (para "Sal a las…" en el inicio).
final lastTravelEstimateProvider = FutureProvider<TravelEstimate?>(
  (ref) => ref.watch(schoolRoutePrefsProvider).lastEstimate(),
);

/// Mapa satelital o de calles (se recuerda en el teléfono).
class SatelliteNotifier extends Notifier<bool> {
  @override
  bool build() {
    ref.read(schoolRoutePrefsProvider).satellite().then((v) {
      if (ref.mounted && v != state) state = v;
    });
    return false;
  }

  void toggle() {
    state = !state;
    ref.read(schoolRoutePrefsProvider).setSatellite(state);
  }
}

final satelliteProvider = NotifierProvider<SatelliteNotifier, bool>(SatelliteNotifier.new);

class SchoolRouteState {
  const SchoolRouteState({
    this.mode = TravelMode.walking,
    this.loading = false,
    this.origin,
    this.route,
    this.error,
  });

  final TravelMode mode;
  final bool loading;
  final LatLng? origin;
  final SchoolRoute? route;
  final SchoolRouteException? error;

  /// A menos de 80 m de la puerta.
  bool get arrived =>
      origin != null && const Distance().as(LengthUnit.Meter, origin!, SchoolLocation.point) < 80;

  SchoolRouteState copyWith({
    TravelMode? mode,
    bool? loading,
    LatLng? origin,
    SchoolRoute? route,
    SchoolRouteException? error,
    bool clearRoute = false,
    bool clearError = false,
  }) =>
      SchoolRouteState(
        mode: mode ?? this.mode,
        loading: loading ?? this.loading,
        origin: origin ?? this.origin,
        route: clearRoute ? null : (route ?? this.route),
        error: clearError ? null : (error ?? this.error),
      );
}

class SchoolRouteNotifier extends Notifier<SchoolRouteState> {
  @override
  SchoolRouteState build() => const SchoolRouteState();

  /// Ubica al usuario y traza el camino con el medio elegido.
  Future<void> locateAndRoute() async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final origin = await ref.read(locationServiceProvider).current();
      state = state.copyWith(origin: origin);
      await _route();
    } on SchoolRouteException catch (e) {
      state = state.copyWith(loading: false, error: e);
    }
  }

  Future<void> setMode(TravelMode mode) async {
    if (mode == state.mode) return;
    state = state.copyWith(mode: mode, clearRoute: true);
    if (state.origin != null) {
      state = state.copyWith(loading: true, clearError: true);
      await _route();
    }
  }

  Future<void> _route() async {
    final origin = state.origin;
    if (origin == null) return;
    if (state.arrived) {
      state = state.copyWith(loading: false, clearRoute: true);
      return;
    }
    try {
      final route = await ref.read(schoolRouteRepositoryProvider).routeTo(origin, state.mode);
      state = state.copyWith(loading: false, route: route);
      await ref.read(schoolRoutePrefsProvider).saveEstimate(
            TravelEstimate(mode: state.mode, seconds: route.durationSeconds.round(), savedAt: DateTime.now()),
          );
      if (ref.mounted) ref.invalidate(lastTravelEstimateProvider);
    } on SchoolRouteException catch (e) {
      state = state.copyWith(loading: false, error: e, clearRoute: true);
    }
  }
}

final schoolRouteProvider =
    NotifierProvider.autoDispose<SchoolRouteNotifier, SchoolRouteState>(SchoolRouteNotifier.new);
