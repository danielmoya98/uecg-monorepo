import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../domain/departure_plan.dart';

/// Preferencias locales de "Ir al colegio" (solo en el teléfono, nada sale de él).
/// No guarda la ubicación: solo cuánto tarda el viaje y el estilo del mapa.
class SchoolRoutePrefs {
  static const _etaKey = 'uecg_school_eta';
  static const _satelliteKey = 'uecg_map_satellite';

  Future<TravelEstimate?> lastEstimate() async {
    try {
      final raw = (await SharedPreferences.getInstance()).getString(_etaKey);
      if (raw == null) return null;
      return TravelEstimate.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<void> saveEstimate(TravelEstimate e) async {
    try {
      await (await SharedPreferences.getInstance()).setString(_etaKey, jsonEncode(e.toJson()));
    } catch (_) {}
  }

  Future<bool> satellite() async {
    try {
      return (await SharedPreferences.getInstance()).getBool(_satelliteKey) ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<void> setSatellite(bool v) async {
    try {
      await (await SharedPreferences.getInstance()).setBool(_satelliteKey, v);
    } catch (_) {}
  }
}
