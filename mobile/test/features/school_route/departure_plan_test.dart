import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/school_route/data/school_route_repository.dart';
import 'package:uecg_app/features/school_route/domain/departure_plan.dart';
import 'package:uecg_app/features/school_route/domain/school_route_models.dart';
import 'package:uecg_app/features/school_route/presentation/providers/school_route_provider.dart';
import 'package:uecg_app/features/school_route/presentation/screens/school_route_screen.dart';
import 'package:uecg_app/features/school_route/presentation/widgets/go_to_school_card.dart';

import '../../support/fake_adapter.dart';

ScheduleSlotModel _slot(int day, String start, String subject, {bool isBreak = false}) =>
    ScheduleSlotModel(id: '$day$start', dayOfWeek: day, startTime: start, endTime: '23:59', subjectName: subject, isBreak: isBreak);

String _hm(DateTime t) => '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

class _HereLocation extends LocationService {
  const _HereLocation();
  @override
  Future<LatLng> current() async => const LatLng(-19.0100, -65.2600);
  @override
  Future<void> openSettings() async {}
}

void main() {
  // Lunes 2 de marzo de 2026, 06:40.
  final monday = DateTime(2026, 3, 2, 6, 40);
  final slots = [
    _slot(1, '07:30', 'Matemáticas'),
    _slot(1, '07:00', 'Recreo', isBreak: true),
    _slot(1, '09:00', 'Física'),
    _slot(2, '07:00', 'Química'),
  ];

  group('Hora de salida', () {
    test('toma la primera clase de hoy, sin recreos ni otros días, con 5 min de margen', () {
      final plan = DeparturePlan.compute(slots: slots, travelSeconds: 18 * 60, now: monday)!;
      expect(plan.subject, 'Matemáticas');
      expect(hhmm(plan.firstClass), '07:30');
      expect(hhmm(plan.leaveAt), '07:07');
      expect(plan.status, DepartureStatus.onTime);
    });

    test('si ya pasó la hora sugerida pide salir ya', () {
      final plan = DeparturePlan.compute(slots: slots, travelSeconds: 50 * 60, now: monday)!;
      expect(plan.status, DepartureStatus.leaveNow);
    });

    test('con la clase ya empezada o sin clases no sugiere nada', () {
      expect(DeparturePlan.compute(slots: slots, travelSeconds: 600, now: DateTime(2026, 3, 2, 10)), isNull);
      expect(DeparturePlan.compute(slots: slots, travelSeconds: 600, now: DateTime(2026, 3, 7, 6)), isNull);
      expect(DeparturePlan.compute(slots: const [], travelSeconds: 600, now: monday), isNull);
    });

    test('el tiempo guardado sobrevive ida y vuelta a JSON', () {
      final e = TravelEstimate(mode: TravelMode.cycling, seconds: 720, savedAt: monday);
      final back = TravelEstimate.fromJson(jsonDecode(jsonEncode(e.toJson())) as Map<String, dynamic>)!;
      expect(back.mode, TravelMode.cycling);
      expect(back.seconds, 720);
      expect(TravelEstimate.fromJson({'mode': 'teleport'}), isNull);
    });
  });

  group('Pantallas', () {
    // A partir de las 22:00 la "clase en una hora" caería al día siguiente.
    final lateNight = DateTime.now().hour >= 22;
    final soon = DateTime.now().add(const Duration(hours: 1));
    final todaySlots = [_slot(DateTime.now().weekday, _hm(soon), 'Lenguaje')];

    setUp(() {
      GoogleFonts.config.allowRuntimeFetching = false;
    });

    Future<void> pumpApp(WidgetTester tester, Widget home) async {
      tester.view.physicalSize = const Size(393, 873) * 2.75;
      tester.view.devicePixelRatio = 2.75;
      addTearDown(tester.view.reset);
      final adapter = FakeAdapter((_) => (
            status: 200,
            body: {
              'routes': [
                {
                  'distance': 1840.0,
                  'duration': 1380.0,
                  'geometry': {
                    'coordinates': [
                      [-65.26, -19.01],
                      [-65.268, -19.0007],
                    ],
                  },
                  'legs': [],
                },
              ],
            },
          ));
      await tester.pumpWidget(ProviderScope(
        overrides: [
          locationServiceProvider.overrideWithValue(const _HereLocation()),
          schoolRouteRepositoryProvider.overrideWithValue(
            SchoolRouteRepository(dio: dioWith(adapter), token: 'pk.eyJ1IjoidGVzdCIsImEiOiJ0ZXN0In0.prueba'),
          ),
        ],
        child: MaterialApp(theme: AppTheme.themeFor(AppPalette.light), home: Scaffold(body: home)),
      ));
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    testWidgets('la tarjeta del inicio sugiere la hora de salida con el último tiempo guardado', (tester) async {
      SharedPreferences.setMockInitialValues({
        'uecg_school_eta': jsonEncode(TravelEstimate(mode: TravelMode.walking, seconds: 1200, savedAt: DateTime.now()).toJson()),
      });
      await pumpApp(tester, GoToSchoolCard(todaySlots: todaySlots));
      final leave = soon.subtract(const Duration(minutes: 25));
      expect(find.text('Sal a las ${_hm(leave)} · 20 min a pie'), findsOneWidget);
    }, skip: lateNight);

    testWidgets('sin tiempo guardado invita a calcularlo', (tester) async {
      SharedPreferences.setMockInitialValues({});
      await pumpApp(tester, GoToSchoolCard(todaySlots: todaySlots));
      expect(find.textContaining('abre para calcular'), findsOneWidget);
    }, skip: lateNight);

    testWidgets('la ruta muestra cuándo salir, guarda el tiempo y cambia a satélite', (tester) async {
      SharedPreferences.setMockInitialValues({});
      await pumpApp(
        tester,
        SchoolRouteScreen(tokenOverride: 'pk.eyJ1IjoidGVzdCIsImEiOiJ0ZXN0In0.prueba', todaySlots: todaySlots),
      );
      expect(find.textContaining('para llegar a Lenguaje'), findsOneWidget);

      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getString('uecg_school_eta'), contains('1380'));

      expect(find.byIcon(Icons.satellite_alt_rounded), findsOneWidget);
      await tester.tap(find.byKey(const Key('map-satellite')));
      await tester.pump();
      expect(find.byIcon(Icons.map_rounded), findsOneWidget);
      expect(prefs.getBool('uecg_map_satellite'), isTrue);
    }, skip: lateNight);
  });
}
