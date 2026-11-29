import 'package:dio/dio.dart';

/// Configuración de las pruebas de integración reales (sin mocks).
///
/// Se pasa con `--dart-define-from-file=integration_test/it_env.json`, archivo que
/// genera `api/scripts/seed-it-users.ts` (ignorado por git):
///   API_URL      URL base de la API, p. ej. http://127.0.0.1:4000/api/v1
///   IT_PASSWORD  contraseña de las cuentas `it.<rol>@uecg.test`
class ItEnv {
  ItEnv._();

  static const apiUrl = String.fromEnvironment('API_URL');
  static const password = String.fromEnvironment('IT_PASSWORD');
  static const domain = String.fromEnvironment('IT_DOMAIN', defaultValue: '@uecg.test');

  static bool get configured => apiUrl.isNotEmpty && password.isNotEmpty;

  static String email(String role) => 'it.$role$domain';

  /// Marca de los datos creados por las pruebas (los borra `seed-it-users.ts --clean`).
  static const mark = '[IT]';

  static void ensureConfigured() {
    if (!configured) {
      throw StateError(
        'Faltan API_URL / IT_PASSWORD. Ejecuta `npx tsx scripts/seed-it-users.ts` en /api y luego '
        '`flutter test integration_test -d windows --dart-define-from-file=integration_test/it_env.json`.',
      );
    }
  }
}

/// Sesión real de un rol: un `Dio` propio con su Bearer token.
class ItSession {
  ItSession._(this.role, this.dio, this.user);

  final String role;
  final Dio dio;
  final Map<String, dynamic> user;

  String get userId => (user['id'] ?? '').toString();

  static final Map<String, ItSession> _cache = {};

  static Dio _baseDio() => Dio(BaseOptions(
        baseUrl: ItEnv.apiUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 30),
        responseType: ResponseType.json,
      ));

  /// Inicia sesión una vez por rol. La API limita /auth/login a 5 intentos por
  /// minuto: ante un 429 espera el tiempo indicado y reintenta.
  static Future<ItSession> of(String role) async {
    final cached = _cache[role];
    if (cached != null) return cached;
    ItEnv.ensureConfigured();
    final body = await loginRaw(ItEnv.email(role), ItEnv.password);
    final data = (body['data'] ?? body) as Map;
    final token = data['accessToken'] as String;
    final dio = _baseDio();
    dio.options.headers['Authorization'] = 'Bearer $token';
    final session = ItSession._(role, dio, Map<String, dynamic>.from(data['user'] as Map));
    _cache[role] = session;
    return session;
  }

  static Future<Map<String, dynamic>> loginRaw(String email, String password) async {
    await paceLogin();
    final dio = _baseDio();
    for (var attempt = 0; attempt < 4; attempt++) {
      try {
        final r = await dio.post('/auth/login', data: {'email': email, 'password': password});
        return Map<String, dynamic>.from(r.data as Map);
      } on DioException catch (e) {
        if (e.response?.statusCode != 429) rethrow;
        final reset = int.tryParse(e.response?.headers.value('x-ratelimit-reset') ?? e.response?.headers.value('retry-after') ?? '') ?? 60;
        await Future<void>.delayed(Duration(seconds: reset + 2));
      }
    }
    throw StateError('Login bloqueado por límite de intentos para $email');
  }

  static DateTime? _lastLogin;

  /// La API limita /auth/login a 5 por minuto: todos los ingresos de las pruebas
  /// (directos y por la pantalla de login) se espacian para no superarlo.
  static Future<void> paceLogin() async {
    const gap = Duration(seconds: 16);
    final last = _lastLogin;
    if (last != null) {
      final wait = gap - DateTime.now().difference(last);
      if (wait > Duration.zero) await Future<void>.delayed(wait);
    }
    _lastLogin = DateTime.now();
  }
}

/// Desenvuelve `{ success, data }`.
dynamic unwrap(dynamic body) => body is Map && body.containsKey('data') ? body['data'] : body;
