import 'dart:async';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../network/offline_cache.dart';
import 'next_class_widget.dart';

/// Sesión, perfil, PIN y cuentas recordadas: solo en el almacenamiento cifrado del
/// sistema (Keystore / Keychain), con una copia en memoria para leerlos al instante.
/// En las preferencias (sin cifrar) solo queda si ya se vio la bienvenida.
class SecureStorageService {
  static const _secureStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(
      resetOnError: true,
    ),
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock,
    ),
  );

  static SharedPreferences? _prefs;
  static final Map<String, String> _memCache = {};

  static const _tokenKey = 'uecg_jwt_token';
  static const _refreshTokenKey = 'uecg_refresh_token';
  static const _quickPinKey = 'uecg_quick_pin_hash';
  static const _pinAttemptsKey = 'uecg_quick_pin_attempts';
  static const _cachedUserKey = 'uecg_cached_user_profile';
  static const _offlineKey = 'uecg_offline_copies';
  static const _biometricKey = 'uecg_biometric_unlock';
  static const _accountsKey = 'uecg_remembered_accounts';
  static const _onboardingSeenKey = 'uecg_onboarding_seen';

  // ==========================================
  // INICIALIZACIÓN PREVIA EN MAIN()
  // ==========================================

  static Future<void> init() async {
    try {
      _prefs = await SharedPreferences.getInstance();

      // Versiones anteriores dejaban una copia sin cifrar: se mueve y se borra.
      for (final key in [_tokenKey, _refreshTokenKey, _cachedUserKey, _quickPinKey]) {
        final legacy = _prefs?.getString(key);
        if (legacy == null) continue;
        if (legacy.isNotEmpty) {
          if (key != _quickPinKey) _memCache[key] = legacy;
          try {
            await _secureStorage.write(key: key, value: legacy);
          } catch (_) {}
        }
        await _prefs?.remove(key);
      }

      final onboarding = _prefs?.getString(_onboardingSeenKey);
      if (onboarding != null) _memCache[_onboardingSeenKey] = onboarding;
    } catch (_) {}

    // En paralelo: el arranque espera una sola lectura, no cuatro.
    await Future.wait([_tokenKey, _refreshTokenKey, _cachedUserKey, _accountsKey].map(_read));
  }

  // ==========================================
  // TOKENS (ACCESS TOKEN & REFRESH TOKEN)
  // ==========================================

  static Future<void> saveToken(String token) => _write(_tokenKey, token);

  /// Token en memoria, sin esperar al almacenamiento (null si aún no se leyó).
  static String? get currentToken => _memCache[_tokenKey];

  static Future<String?> getToken() => _read(_tokenKey);

  static Future<void> saveRefreshToken(String token) => _write(_refreshTokenKey, token);

  static Future<String?> getRefreshToken() => _read(_refreshTokenKey);

  static Future<void> deleteToken() async {
    _memCache.remove(_tokenKey);
    _memCache.remove(_refreshTokenKey);
    _memCache.remove(_cachedUserKey);
    OfflineCache.forget();
    unawaited(NextClassWidget.clear());
    try {
      await _secureStorage.delete(key: _offlineKey);
      await _secureStorage.delete(key: _tokenKey);
      await _secureStorage.delete(key: _refreshTokenKey);
      await _secureStorage.delete(key: _cachedUserKey);
    } catch (_) {}
    // El PIN pertenece a la sesión: quien entre después no hereda el PIN anterior.
    await removeQuickPin();
  }

  // ==========================================
  // ONBOARDING FIRST-TIME TRACKER
  // ==========================================

  static Future<void> setOnboardingSeen(bool seen) async {
    _memCache[_onboardingSeenKey] = seen ? 'true' : 'false';
    _prefs?.setString(_onboardingSeenKey, seen ? 'true' : 'false');
    try {
      await _secureStorage.write(key: _onboardingSeenKey, value: seen ? 'true' : 'false');
    } catch (_) {}
  }

  static Future<bool> hasSeenOnboarding() async {
    if (_memCache.containsKey(_onboardingSeenKey)) {
      return _memCache[_onboardingSeenKey] == 'true';
    }
    final fromPrefs = _prefs?.getString(_onboardingSeenKey);
    if (fromPrefs != null) {
      _memCache[_onboardingSeenKey] = fromPrefs;
      return fromPrefs == 'true';
    }
    try {
      final val = await _secureStorage.read(key: _onboardingSeenKey);
      if (val != null) {
        _memCache[_onboardingSeenKey] = val;
        return val == 'true';
      }
    } catch (_) {}
    return false;
  }

  // ==========================================
  // PIN RÁPIDO DE 4 DÍGITOS / OFFLINE
  // ==========================================

  /// Solo en el almacenamiento cifrado del sistema (Keystore / Keychain), nunca
  /// en las preferencias en texto plano. Si no se puede guardar, lanza.
  static Future<void> saveQuickPin(String pin) async {
    await _secureStorage.write(key: _quickPinKey, value: pin);
    await _secureStorage.delete(key: _pinAttemptsKey);
  }

  static Future<bool> verifyQuickPin(String pin) async {
    final storedPin = await _getQuickPin();
    return storedPin != null && storedPin.isNotEmpty && storedPin == pin;
  }

  static Future<bool> hasQuickPin() async {
    final storedPin = await _getQuickPin();
    return storedPin != null && storedPin.isNotEmpty;
  }

  static Future<String?> _getQuickPin() async {
    try {
      return await _secureStorage.read(key: _quickPinKey);
    } catch (_) {
      return null;
    }
  }

  /// Intentos fallidos seguidos (persisten si se cierra la app a mitad).
  static Future<int> pinFailedAttempts() async {
    try {
      return int.tryParse(await _secureStorage.read(key: _pinAttemptsKey) ?? '') ?? 0;
    } catch (_) {
      return 0;
    }
  }

  static Future<void> setPinFailedAttempts(int count) async {
    try {
      if (count <= 0) {
        await _secureStorage.delete(key: _pinAttemptsKey);
      } else {
        await _secureStorage.write(key: _pinAttemptsKey, value: '$count');
      }
    } catch (_) {}
  }

  static Future<bool> isBiometricUnlockEnabled() async {
    try {
      return await _secureStorage.read(key: _biometricKey) == 'true';
    } catch (_) {
      return false;
    }
  }

  static Future<void> setBiometricUnlock(bool enabled) => enabled
      ? _secureStorage.write(key: _biometricKey, value: 'true')
      : _secureStorage.delete(key: _biometricKey);

  /// También apaga la huella: sin PIN no habría con qué entrar si el sensor falla.
  static Future<void> removeQuickPin() async {
    try {
      await _secureStorage.delete(key: _biometricKey);
      await _secureStorage.delete(key: _quickPinKey);
      await _secureStorage.delete(key: _pinAttemptsKey);
    } catch (_) {}
  }

  // ==========================================
  // USER PROFILE CACHE (OFFLINE RESILIENCE)
  // ==========================================

  static Future<void> saveCachedUser(String userJson) => _write(_cachedUserKey, userJson);

  static Future<String?> getCachedUser() => _read(_cachedUserKey);

  // ==========================================
  // COPIAS PARA CONSULTAR SIN CONEXIÓN (ver OfflineCache)
  // ==========================================

  static Future<void> saveOfflineCopies(String packed) async {
    try {
      await _secureStorage.write(key: _offlineKey, value: packed);
    } catch (_) {}
  }

  static Future<String?> getOfflineCopies() async {
    try {
      return await _secureStorage.read(key: _offlineKey);
    } catch (_) {
      return null;
    }
  }

  // ==========================================
  // CUENTAS RECORDADAS (sobreviven al cierre de sesión)
  // ==========================================

  /// Precargadas en [init]: el login las muestra sin parpadear.
  static String? get rememberedAccounts => _memCache[_accountsKey];

  static Future<void> saveRememberedAccounts(String json) => _write(_accountsKey, json);

  // ==========================================
  // LECTURA Y ESCRITURA CIFRADA
  // ==========================================

  /// Si el equipo no deja guardar, el valor vale solo mientras la app esté abierta.
  static Future<void> _write(String key, String value) async {
    _memCache[key] = value;
    try {
      await _secureStorage.write(key: key, value: value);
    } catch (_) {}
  }

  static Future<String?> _read(String key) async {
    final cached = _memCache[key];
    if (cached != null && cached.isNotEmpty) return cached;
    try {
      final value = await _secureStorage.read(key: key);
      if (value != null && value.isNotEmpty) return _memCache[key] = value;
    } catch (_) {}
    return null;
  }

  static Future<void> clearAll() async {
    _memCache.clear();
    OfflineCache.forget();
    unawaited(NextClassWidget.clear());
    _prefs?.clear();
    try {
      await _secureStorage.deleteAll();
    } catch (_) {}
  }
}
