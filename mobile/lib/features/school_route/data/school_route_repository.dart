import 'package:dio/dio.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

import '../domain/school_route_models.dart';
import 'mapbox_config.dart';

/// Pide el camino a la Directions API de Mapbox.
/// Usa su propio Dio: el de la API del colegio agrega el token de sesión,
/// que no debe salir hacia Mapbox.
class SchoolRouteRepository {
  SchoolRouteRepository({Dio? dio, String? token})
      : _dio = dio ?? Dio(BaseOptions(baseUrl: 'https://api.mapbox.com', connectTimeout: const Duration(seconds: 15))),
        _token = token ?? MapboxConfig.token;

  final Dio _dio;
  final String _token;

  Future<SchoolRoute> routeTo(LatLng from, TravelMode mode, {LatLng to = SchoolLocation.point}) async {
    try {
      final res = await _dio.get(
        '/directions/v5/mapbox/${mode.mapboxProfile}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}',
        queryParameters: {
          'geometries': 'geojson',
          'overview': 'full',
          'steps': 'true',
          'language': 'es',
          'access_token': _token,
        },
      );
      return SchoolRoute.fromDirectionsJson(res.data as Map<String, dynamic>);
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      if (status == 401 || status == 403) {
        throw const SchoolRouteException('El token de Mapbox no es válido o no tiene permiso para rutas.');
      }
      if (status == 422) {
        throw const SchoolRouteException('Estás demasiado lejos para calcular este camino.');
      }
      throw const SchoolRouteException('No se pudo calcular el camino. Revisa tu conexión a internet.');
    }
  }
}

/// Ubicación del teléfono, pidiendo permiso solo cuando hace falta.
class LocationService {
  const LocationService();

  Future<LatLng> current() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw const SchoolRouteException('Activa la ubicación (GPS) del teléfono para ver tu camino.');
    }
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.deniedForever) {
      throw const SchoolRouteException(
        'El permiso de ubicación está bloqueado. Actívalo en Ajustes para ver tu camino.',
        canOpenSettings: true,
      );
    }
    if (permission == LocationPermission.denied) {
      throw const SchoolRouteException('Sin permiso de ubicación no podemos trazar tu camino.');
    }
    try {
      final p = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
      );
      return LatLng(p.latitude, p.longitude);
    } catch (_) {
      final last = await Geolocator.getLastKnownPosition();
      if (last != null) return LatLng(last.latitude, last.longitude);
      throw const SchoolRouteException('No se pudo obtener tu ubicación. Intenta al aire libre o cerca de una ventana.');
    }
  }

  Future<void> openSettings() => Geolocator.openAppSettings();
}
