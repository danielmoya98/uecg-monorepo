import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;
import '../../../../core/network/offline_cache.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../calendar/presentation/providers/calendar_provider.dart';
import '../../../timetables/presentation/providers/timetables_provider.dart';
import 'agenda_provider.dart';
import 'attendance_provider.dart' show connectivityStreamProvider;
import 'discipline_provider.dart';
import 'grades_provider.dart';
import 'guardian_providers.dart';
import 'parent_meetings_provider.dart';
import 'surveys_provider.dart';
import 'student_attendance_provider.dart';

/// Fecha de la copia que se está mostrando por falta de conexión; null si todo está al día.
/// Al volver la red, actualiza solo.
class OfflineData extends Notifier<DateTime?> {
  /// Con una red inestable, no se recarga sin parar.
  static const _pause = Duration(seconds: 30);
  DateTime? _lastReload;

  @override
  DateTime? build() {
    final since = OfflineCache.servedSince;
    final back = OfflineCache.serverIsBack;
    void onSince() => state = since.value;
    void onBack() {
      final last = _lastReload;
      if (last == null || DateTime.now().difference(last) > _pause) reload();
    }

    since.addListener(onSince);
    back.addListener(onBack);
    ref.onDispose(() {
      since.removeListener(onSince);
      back.removeListener(onBack);
    });
    ref.listen(connectivityStreamProvider, (_, next) {
      final results = next.value;
      final online = results != null && results.isNotEmpty && !results.contains(ConnectivityResult.none);
      if (online && (state != null || ref.read(authProvider).isOffline)) reload();
    });
    return since.value;
  }

  /// Vuelve a pedir lo que está en pantalla.
  void reload() {
    _lastReload = DateTime.now();
    OfflineCache.clearServed();
    ref.read(authProvider.notifier).refreshProfile();
    for (final provider in <ProviderOrFamily>[
      guardianProfileProvider,
      myScheduleProvider,
      todayScheduleProvider,
      childScheduleProvider,
      studentGradesProvider,
      parentGradesProvider,
      agendaProvider,
      currentSeasonsProvider,
      holidaysProvider,
      studentAttendanceProvider,
      childAttendanceProvider,
      childDisciplineProvider,
      parentCitationsProvider,
      parentMeetingsProvider,
      surveysProvider,
    ]) {
      ref.invalidate(provider);
    }
  }
}

final offlineDataProvider = NotifierProvider<OfflineData, DateTime?>(OfflineData.new);
