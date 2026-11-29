import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:latlong2/latlong.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/school_route/data/mapbox_config.dart';
import 'package:uecg_app/features/school_route/data/school_route_repository.dart';
import 'package:uecg_app/features/school_route/domain/school_route_models.dart';
import 'package:uecg_app/features/school_route/presentation/providers/school_route_provider.dart';
import 'package:uecg_app/features/school_route/presentation/screens/school_route_screen.dart';

import '../../support/fake_adapter.dart';

const _home = LatLng(-19.0100, -65.2600);
const _fakeToken = 'pk.eyJ1IjoidGVzdCIsImEiOiJ0ZXN0In0.prueba';

Map<String, dynamic> _directions() => {
      'routes': [
        {
          'distance': 1840.0,
          'duration': 1380.0,
          'geometry': {
            'coordinates': [
              [-65.2600, -19.0100],
              [-65.2650, -19.0050],
              [-65.26844564837909, -19.000718602706336],
            ],
          },
          'legs': [
            {
              'steps': [
                {'distance': 400.0, 'maneuver': {'instruction': 'Camina hacia el norte por la Av. Hernando Siles'}},
                {'distance': 0.0, 'maneuver': {'instruction': 'Has llegado a tu destino'}},
              ],
            },
          ],
        },
      ],
    };

class _FakeLocation extends LocationService {
  const _FakeLocation(this.result);
  final Object result;

  @override
  Future<LatLng> current() async {
    final r = result;
    if (r is LatLng) return r;
    throw r;
  }

  @override
  Future<void> openSettings() async {}
}

void main() {
  group('Directions de Mapbox', () {
    test('pide la ruta como lng,lat sin el token de sesión del colegio y la interpreta', () async {
      final adapter = FakeAdapter((_) => (status: 200, body: _directions()));
      final repo = SchoolRouteRepository(dio: dioWith(adapter), token: _fakeToken);

      final route = await repo.routeTo(_home, TravelMode.walking);

      final req = adapter.requests.single;
      expect(req.path, '/directions/v5/mapbox/walking/-65.26,-19.01;-65.26844564837909,-19.000718602706336');
      expect(req.queryParameters['language'], 'es');
      expect(req.headers.containsKey('Authorization'), isFalse);
      expect(route.points.first, const LatLng(-19.0100, -65.2600));
      expect(route.points.last, SchoolLocation.point);
      expect(route.durationLabel, '23 min');
      expect(route.distanceLabel, '1.8 km');
      expect(route.steps, hasLength(1 + 1));
    });

    test('un token inválido da un mensaje claro', () async {
      final repo = SchoolRouteRepository(dio: dioWith(FakeAdapter((_) => (status: 401, body: {'message': 'Not Authorized'}))), token: _fakeToken);
      expect(
        () => repo.routeTo(_home, TravelMode.driving),
        throwsA(isA<SchoolRouteException>().having((e) => e.message, 'message', contains('token de Mapbox'))),
      );
    });

    test('sin rutas no se inventa un camino', () {
      expect(() => SchoolRoute.fromDirectionsJson({'routes': []}), throwsA(isA<SchoolRouteException>()));
    });

    test('solo se aceptan tokens públicos', () {
      expect(MapboxConfig.isPublicToken(_fakeToken), isTrue);
      expect(MapboxConfig.isPublicToken('sk.eyJ1IjoidGVzdCIsImEiOiJzZWNyZXQifQ.x'), isFalse);
      expect(MapboxConfig.isPublicToken(''), isFalse);
    });

    test('formato de distancia y tiempo', () {
      expect(formatDistance(347), '350 m');
      expect(formatDistance(12400), '12 km');
      expect(const SchoolRoute(points: [], distanceMeters: 0, durationSeconds: 4500).durationLabel, '1 h 15 min');
    });
  });

  group('Pantalla Ir al colegio (393x873)', () {
    setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

    Future<void> pump(WidgetTester tester, {String? token, Object location = _home, int status = 200}) async {
      tester.view.physicalSize = const Size(393, 873) * 2.75;
      tester.view.devicePixelRatio = 2.75;
      addTearDown(tester.view.reset);
      final adapter = FakeAdapter((_) => (status: status, body: _directions()));
      await tester.pumpWidget(ProviderScope(
        overrides: [
          locationServiceProvider.overrideWithValue(_FakeLocation(location)),
          schoolRouteRepositoryProvider.overrideWithValue(SchoolRouteRepository(dio: dioWith(adapter), token: _fakeToken)),
        ],
        child: MaterialApp(
          theme: AppTheme.themeFor(AppPalette.light),
          home: SchoolRouteScreen(tokenOverride: token ?? ''),
        ),
      ));
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    testWidgets('sin token explica qué falta y deja abrir la navegación', (tester) async {
      await pump(tester);
      expect(find.text('Falta el token de Mapbox'), findsOneWidget);
      expect(find.text('ABRIR NAVEGACIÓN'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('con token muestra tiempo y distancia del camino', (tester) async {
      await pump(tester, token: _fakeToken);
      expect(find.text('23 min'), findsOneWidget);
      expect(find.text('1.8 km'), findsOneWidget);

      await tester.tap(find.text('Auto'));
      await tester.pump(const Duration(milliseconds: 200));
      expect(find.text('23 min'), findsOneWidget);
    });

    testWidgets('con el permiso bloqueado ofrece abrir Ajustes', (tester) async {
      await pump(
        tester,
        token: _fakeToken,
        location: const SchoolRouteException('Permiso bloqueado', canOpenSettings: true),
      );
      expect(find.text('Permiso bloqueado'), findsOneWidget);
      expect(find.text('AJUSTES'), findsOneWidget);
    });

    testWidgets('en la puerta del colegio avisa que ya llegaste', (tester) async {
      await pump(tester, token: _fakeToken, location: SchoolLocation.point);
      expect(find.text('¡Ya estás en el colegio!'), findsOneWidget);
    });
  });
}
