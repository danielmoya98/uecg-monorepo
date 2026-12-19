import 'dart:convert';
import 'package:riverpod_annotation/riverpod_annotation.dart';
import '../../../../core/services/secure_storage_service.dart';
import '../../data/auth_repository.dart';
import '../../data/remembered_accounts.dart';

part 'auth_provider.g.dart';

enum AuthStatus { checking, unauthenticated, authenticated }

class AuthState {
  final AuthStatus status;
  final Map<String, dynamic>? user;
  final String errorMessage;
  final bool isOffline;

  AuthState({
    this.status = AuthStatus.checking,
    this.user,
    this.errorMessage = '',
    this.isOffline = false,
  });

  AuthState copyWith({
    AuthStatus? status,
    Map<String, dynamic>? user,
    String? errorMessage,
    bool? isOffline,
  }) {
    return AuthState(
      status: status ?? this.status,
      user: user ?? this.user,
      errorMessage: errorMessage ?? this.errorMessage,
      isOffline: isOffline ?? this.isOffline,
    );
  }
}

@Riverpod(keepAlive: true)
class Auth extends _$Auth {
  late final AuthRepository _repository;

  @override
  AuthState build() {
    _repository = AuthRepository();
    Future.microtask(() => checkAuthStatus());
    return AuthState();
  }

  // PANTALLA 1: SPLASH SCREEN CHECKER
  Future<void> checkAuthStatus() async {
    final token = await SecureStorageService.getToken();
    if (token == null || token.isEmpty) {
      state = state.copyWith(status: AuthStatus.unauthenticated, user: null);
      return;
    }

    // Si tenemos perfil en caché, lo asignamos de inmediato para arrancar sin delay
    final cachedJson = await SecureStorageService.getCachedUser();
    if (cachedJson != null && cachedJson.isNotEmpty) {
      try {
        final cachedUser = jsonDecode(cachedJson) as Map<String, dynamic>;
        state = state.copyWith(
          status: AuthStatus.authenticated,
          user: cachedUser,
          isOffline: false,
        );
      } catch (_) {}
    }

    await refreshProfile();
  }

  /// Guarda celular, dirección y especialidad y recarga el perfil.
  Future<void> updateMyProfile({String? phone, String? address, String? specialty}) async {
    await _repository.updateMyProfile(phone: phone, address: address, specialty: specialty);
    await refreshProfile();
  }

  // REFRESCAR PERFIL O USAR CACHÉ OFFLINE
  Future<void> refreshProfile() async {
    try {
      final freshUserData = await _repository.getUserProfile();
      await SecureStorageService.saveCachedUser(jsonEncode(freshUserData));
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: freshUserData,
        errorMessage: '',
        isOffline: false,
      );
    } catch (e) {
      final cachedJson = await SecureStorageService.getCachedUser();
      if (cachedJson != null && cachedJson.isNotEmpty) {
        try {
          final cachedUser = jsonDecode(cachedJson) as Map<String, dynamic>;
          state = state.copyWith(
            status: AuthStatus.authenticated,
            user: cachedUser,
            isOffline: true,
          );
          return;
        } catch (_) {}
      }

      final token = await SecureStorageService.getToken();
      if (token == null || token.isEmpty) {
        state = state.copyWith(status: AuthStatus.unauthenticated, user: null);
      } else {
        state = state.copyWith(isOffline: true);
      }
    }
  }

  /// Token de configuración pendiente cuando el login exige cambiar la contraseña.
  String? _pendingSetupToken;
  String? _pendingIdentifier;

  String? takePendingSetupToken() {
    final t = _pendingSetupToken;
    _pendingSetupToken = null;
    return t;
  }

  // DEFINIR CONTRASEÑA DEFINITIVA
  Future<bool> setupPassword(String setupToken, String newPassword) async {
    try {
      final user = await _repository.setupPassword(setupToken, newPassword);
      if (_pendingIdentifier case final identifier?) await RememberedAccounts.remember(identifier, user);
      _pendingIdentifier = null;
      await SecureStorageService.setOnboardingSeen(true);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: user,
        errorMessage: '',
        isOffline: false,
      );
      await refreshProfile();
      return true;
    } catch (e) {
      state = state.copyWith(
          errorMessage: e.toString().replaceAll('Exception: ', ''));
      return false;
    }
  }

  // LOGIN
  Future<bool> login(String identifier, String password) async {
    _pendingSetupToken = null;
    try {
      final user = await _repository.login(identifier, password);
      await RememberedAccounts.remember(identifier, user);
      await SecureStorageService.setOnboardingSeen(true);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: user,
        errorMessage: '',
        isOffline: false,
      );

      await refreshProfile();
      return true;
    } on PasswordSetupRequired catch (e) {
      _pendingSetupToken = e.setupToken;
      _pendingIdentifier = identifier;
      return false;
    } catch (e) {
      final errorMsg = e.toString().replaceAll('Exception: ', '');
      state = state.copyWith(errorMessage: errorMsg);
      return false;
    }
  }

  // LOGIN ESTUDIANTE CON CARNET QR
  Future<bool> loginStudentQr(String qrToken) async {
    try {
      final user = await _repository.loginStudentQr(qrToken);
      await SecureStorageService.setOnboardingSeen(true);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: user,
        errorMessage: '',
        isOffline: false,
      );

      await refreshProfile();
      return true;
    } catch (e) {
      final errorMsg = e.toString().replaceAll('Exception: ', '');
      state = state.copyWith(errorMessage: errorMsg);
      return false;
    }
  }

  // PIN RÁPIDO DE 4 DÍGITOS Y DESBLOQUEO
  Future<void> setQuickPin(String pin) async {
    await SecureStorageService.saveQuickPin(pin);
  }

  Future<bool> unlockWithPin(String pin) async {
    final isValid = await SecureStorageService.verifyQuickPin(pin);
    if (isValid) {
      await refreshProfile();
      return true;
    }
    return false;
  }

  Future<bool> hasQuickPin() async {
    return await SecureStorageService.hasQuickPin();
  }

  Future<void> removeQuickPin() async {
    await SecureStorageService.removeQuickPin();
  }

  // AUTORIZAR LOGIN POR QR EN WEB (Docente)
  Future<bool> authorizeWebQr(String challengeId) async {
    try {
      return await _repository.authorizeWebQr(challengeId);
    } catch (e) {
      final errorMsg = e.toString().replaceAll('Exception: ', '');
      state = state.copyWith(errorMessage: errorMsg);
      return false;
    }
  }

  // SESIONES MULTIDISPOSITIVO
  Future<List<Map<String, dynamic>>> getUserSessions() async {
    return await _repository.getUserSessions();
  }

  Future<bool> revokeSession(String sessionId) async {
    return await _repository.revokeSession(sessionId);
  }

  Future<bool> revokeOtherSessions() async {
    return await _repository.revokeOtherSessions();
  }

  // REGISTRO PADRE / TUTOR
  Future<bool> registerGuardian(String ci, String password) async {
    try {
      final user = await _repository.registerGuardian(ci, password);
      await RememberedAccounts.remember(ci, user);
      await SecureStorageService.setOnboardingSeen(true);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: user,
        errorMessage: '',
      );
      return true;
    } catch (e) {
      final errorMsg = e.toString().replaceAll('Exception: ', '');
      state = state.copyWith(errorMessage: errorMsg);
      return false;
    }
  }

  // REGISTRO ESTUDIANTE
  Future<bool> registerStudent(String ci, String birthDate, String password) async {
    try {
      final user = await _repository.registerStudent(ci, birthDate, password);
      await RememberedAccounts.remember(ci, user);
      await SecureStorageService.setOnboardingSeen(true);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: user,
        errorMessage: '',
      );
      return true;
    } catch (e) {
      final errorMsg = e.toString().replaceAll('Exception: ', '');
      state = state.copyWith(errorMessage: errorMsg);
      return false;
    }
  }

  // CERRAR SESIÓN
  Future<void> logout() async {
    // Revoca la sesión en el servidor (best-effort) antes de borrar los tokens.
    await _repository.logout();
    await SecureStorageService.deleteToken();
    state = state.copyWith(
      status: AuthStatus.unauthenticated,
      user: null,
      isOffline: false,
    );
  }
}
