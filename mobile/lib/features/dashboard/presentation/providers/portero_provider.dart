import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/departure_models.dart';
import '../../data/models/visitor_models.dart';
import '../../data/repositories/portero_repository.dart';
import 'attendance_provider.dart' show isOfflineProvider;

final porteroRepositoryProvider = Provider<PorteroRepository>((ref) => PorteroRepository());

DateTime _dayOnly(DateTime d) => DateTime(d.year, d.month, d.day);

/// Resumen de hoy en portería (inicio del portero).
final porteroSummaryProvider = FutureProvider.autoDispose<PorteroDailySummary>(
  (ref) => ref.read(porteroRepositoryProvider).dailySummary(),
);

/// Últimas salidas de hoy (bloque «recientes» del inicio).
final porteroRecentProvider = FutureProvider.autoDispose<List<DepartureRecord>>((ref) async {
  final page = await ref.read(porteroRepositoryProvider).history(limit: 5);
  return page.items;
});

/// Mantiene al día la lista de carnets para usar sin internet; su valor es la fecha de la lista.
/// Se renueva cada media hora y al volver la conexión, mientras la app de portería está abierta.
final offlineCardsProvider = FutureProvider.autoDispose<DateTime?>((ref) {
  final timer = Timer(const Duration(minutes: 30), ref.invalidateSelf);
  ref.onDispose(timer.cancel);
  ref.listen(isOfflineProvider, (before, offline) {
    if (before == true && !offline) ref.invalidateSelf();
  });
  return ref.read(porteroRepositoryProvider).refreshOfflineCards();
});

/// Visitantes de hoy.
final visitorsProvider = FutureProvider.autoDispose<List<VisitorModel>>(
  (ref) => ref.read(porteroRepositoryProvider).visitors(),
);

/// Día consultado en el historial.
class PorteroHistoryDay extends Notifier<DateTime> {
  @override
  DateTime build() => _dayOnly(DateTime.now());

  void set(DateTime day) {
    final d = _dayOnly(day);
    final today = _dayOnly(DateTime.now());
    state = d.isAfter(today) ? today : d;
  }

  void shift(int days) => set(state.add(Duration(days: days)));
}

final porteroHistoryDayProvider = NotifierProvider<PorteroHistoryDay, DateTime>(PorteroHistoryDay.new);

/// Estado del historial del día: páginas acumuladas.
class PorteroHistoryState {
  const PorteroHistoryState({required this.items, required this.total, required this.hasMore, this.loadingMore = false});

  final List<DepartureRecord> items;
  final int total;
  final bool hasMore;
  final bool loadingMore;

  PorteroHistoryState copyWith({List<DepartureRecord>? items, int? total, bool? hasMore, bool? loadingMore}) =>
      PorteroHistoryState(
        items: items ?? this.items,
        total: total ?? this.total,
        hasMore: hasMore ?? this.hasMore,
        loadingMore: loadingMore ?? this.loadingMore,
      );
}

class PorteroHistory extends AsyncNotifier<PorteroHistoryState> {
  static const _pageSize = 30;
  int _page = 1;

  @override
  Future<PorteroHistoryState> build() async {
    final day = ref.watch(porteroHistoryDayProvider);
    _page = 1;
    final page = await ref.read(porteroRepositoryProvider).history(date: day, limit: _pageSize);
    return PorteroHistoryState(items: page.items, total: page.total, hasMore: page.hasMore);
  }

  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || !current.hasMore || current.loadingMore) return;
    state = AsyncData(current.copyWith(loadingMore: true));
    try {
      final day = ref.read(porteroHistoryDayProvider);
      final page = await ref.read(porteroRepositoryProvider).history(date: day, page: _page + 1, limit: _pageSize);
      _page = page.page;
      state = AsyncData(current.copyWith(
        items: [...current.items, ...page.items],
        total: page.total,
        hasMore: page.hasMore,
        loadingMore: false,
      ));
    } catch (_) {
      state = AsyncData(current.copyWith(loadingMore: false));
      rethrow;
    }
  }
}

final porteroHistoryProvider = AsyncNotifierProvider<PorteroHistory, PorteroHistoryState>(PorteroHistory.new);

/// Controles de pasillo del día elegido en el historial.
final porteroHallwayProvider = FutureProvider.autoDispose<List<HallwayCheckRecord>>((ref) {
  final day = ref.watch(porteroHistoryDayProvider);
  return ref.read(porteroRepositoryProvider).hallwayChecks(date: day);
});

/// Refresca todo lo que depende de una salida nueva.
void refreshPorteroData(WidgetRef ref) {
  ref.invalidate(porteroSummaryProvider);
  ref.invalidate(porteroRecentProvider);
  ref.invalidate(porteroHistoryProvider);
  ref.invalidate(porteroHallwayProvider);
}

/// Qué verifica el escáner: salida por portería o control de pasillo.
enum PorteroScanMode { departure, hallway }

class PorteroScanModeNotifier extends Notifier<PorteroScanMode> {
  @override
  PorteroScanMode build() => PorteroScanMode.departure;

  void set(PorteroScanMode mode) => state = mode;
}

final porteroScanModeProvider =
    NotifierProvider<PorteroScanModeNotifier, PorteroScanMode>(PorteroScanModeNotifier.new);
