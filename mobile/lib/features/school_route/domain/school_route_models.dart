import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';

/// Destino fijo: la puerta del colegio.
class SchoolLocation {
  static const name = 'Unidad Educativa Colegio Che Guevara';
  static const point = LatLng(-19.000718602706336, -65.26844564837909);
}

/// Medio de transporte. Mapbox no planifica rutas de micro ni de trufi.
enum TravelMode {
  walking('walking', 'walking', 'A pie', Icons.directions_walk_rounded),
  driving('driving', 'driving', 'Auto', Icons.directions_car_rounded),
  cycling('cycling', 'bicycling', 'Bici', Icons.directions_bike_rounded);

  const TravelMode(this.mapboxProfile, this.googleMode, this.label, this.icon);

  /// Perfil de la Directions API de Mapbox.
  final String mapboxProfile;

  /// `travelmode` de Google Maps para abrir la navegación paso a paso.
  final String googleMode;
  final String label;
  final IconData icon;
}

class RouteStep {
  const RouteStep({required this.instruction, required this.distanceMeters});

  final String instruction;
  final double distanceMeters;
}

class SchoolRoute {
  const SchoolRoute({
    required this.points,
    required this.distanceMeters,
    required this.durationSeconds,
    this.steps = const [],
  });

  final List<LatLng> points;
  final double distanceMeters;
  final double durationSeconds;
  final List<RouteStep> steps;

  factory SchoolRoute.fromDirectionsJson(Map<String, dynamic> json) {
    final routes = json['routes'];
    if (routes is! List || routes.isEmpty) {
      throw const SchoolRouteException('No se encontró un camino hasta el colegio desde tu ubicación.');
    }
    final r = routes.first as Map<String, dynamic>;
    final coords = (r['geometry']?['coordinates'] as List?) ?? const [];
    final steps = <RouteStep>[];
    for (final leg in (r['legs'] as List?) ?? const []) {
      for (final s in ((leg as Map)['steps'] as List?) ?? const []) {
        final text = (s as Map)['maneuver']?['instruction']?.toString();
        if (text != null && text.isNotEmpty) {
          steps.add(RouteStep(instruction: text, distanceMeters: (s['distance'] as num?)?.toDouble() ?? 0));
        }
      }
    }
    return SchoolRoute(
      // GeoJSON viene como [longitud, latitud].
      points: [
        for (final c in coords)
          if (c is List && c.length >= 2) LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble()),
      ],
      distanceMeters: (r['distance'] as num?)?.toDouble() ?? 0,
      durationSeconds: (r['duration'] as num?)?.toDouble() ?? 0,
      steps: steps,
    );
  }

  String get distanceLabel => formatDistance(distanceMeters);

  String get durationLabel {
    final min = (durationSeconds / 60).round();
    if (min < 1) return 'menos de 1 min';
    if (min < 60) return '$min min';
    final h = min ~/ 60, m = min % 60;
    return m == 0 ? '$h h' : '$h h $m min';
  }
}

String formatDistance(double meters) {
  if (meters < 1000) return '${(meters / 10).round() * 10} m';
  return '${(meters / 1000).toStringAsFixed(meters < 10000 ? 1 : 0)} km';
}

class SchoolRouteException implements Exception {
  const SchoolRouteException(this.message, {this.canOpenSettings = false});

  final String message;

  /// El permiso se negó para siempre: solo se puede activar desde Ajustes.
  final bool canOpenSettings;

  @override
  String toString() => message;
}
