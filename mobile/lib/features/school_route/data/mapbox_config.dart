/// Token público de Mapbox (`pk.…`), leído al compilar desde `env/local.json`:
/// `flutter run --dart-define-from-file=env/local.json`.
/// Nunca se escribe en el código ni se sube a git.
class MapboxConfig {
  static const token = String.fromEnvironment('MAPBOX_TOKEN');

  /// Solo se aceptan tokens públicos: un token secreto (`sk.`) no debe ir en la app.
  static bool get isConfigured => isPublicToken(token);

  static bool isPublicToken(String t) => t.startsWith('pk.') && t.length > 20;

  static String tilesUrl({required bool dark, bool satellite = false}) =>
      'https://api.mapbox.com/styles/v1/mapbox/'
      '${satellite ? 'satellite-streets-v12' : (dark ? 'dark-v11' : 'streets-v12')}'
      '/tiles/256/{z}/{x}/{y}@2x?access_token={accessToken}';
}
