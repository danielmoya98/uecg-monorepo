import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/theme/text_size_provider.dart';
import 'package:uecg_app/core/widgets/swiss_bottom_nav_bar.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/screens/login_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/parent_dashboard.dart';
import 'package:uecg_app/features/onboarding/presentation/screens/onboarding_screen.dart';
import 'package:uecg_app/features/onboarding/presentation/screens/welcome_screen.dart';

import '../../tool/translations.dart' as tool;
import '../support/fake_adapter.dart';

class _FakeAuth extends Auth {
  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        user: {'fullName': 'Rosa Elena Choque de Mamani', 'role': 'PADRE', 'email': 'rosa@ejemplo.bo'},
      );
}

/// Respuestas con datos, para que las pantallas del tutor no salgan vacías.
Object? _body(String path) {
  final today = DateTime.now().weekday;
  if (path == '/guardians/me') {
    return {
      'firstName': 'Rosa Elena',
      'lastName': 'Choque',
      'relationship': 'MADRE',
      'students': [
        {'id': 'e1', 'firstName': 'María Fernanda', 'lastName': 'Mamani', 'course': '1° A', 'level': 'SECUNDARIA'},
      ],
    };
  }
  if (path.contains('attendance')) {
    return {
      'month': '2026-11',
      'totals': {'present': 60, 'late': 4, 'absent': 3, 'excused': 2, 'total': 69},
      'days': {'recorded': 18, 'withAbsence': 3, 'withLate': 4},
      'attendanceRate': 91.3,
      'streak': {'current': 4, 'best': 12},
      'recentIncidents': [
        {'id': 'i1', 'date': '2026-11-10', 'status': 'ABSENT', 'periodName': '1er periodo'},
      ],
    };
  }
  if (path.startsWith('/timetables')) {
    return {
      'children': [
        {
          'student': {'id': 'e1'},
          'slots': [
            {
              'id': 's1',
              'dayOfWeek': today,
              'classPeriod': {'startTime': '00:00', 'endTime': '23:59'},
              'teacherAssignment': {
                'subject': {'name': 'Comunicación y Lenguajes'},
                'teacher': {'fullName': 'Juan Carlos Rodríguez Gutiérrez'},
              },
            },
          ],
        },
      ],
    };
  }
  if (path.startsWith('/grades/')) {
    return {
      'academicYear': {'year': 2026},
      'student': {'names': 'María Fernanda', 'lastNamePaterno': 'Mamani'},
      'classroom': {'grade': '1°', 'section': 'A', 'level': 'SECUNDARIA'},
      'trimesters': [
        {'id': 't1', 'name': '1er Trimestre', 'order': 1, 'isOpen': false},
        {'id': 't2', 'name': '2do Trimestre', 'order': 2, 'isOpen': true},
      ],
      'promotionStatus': 'PENDING',
      'subjects': [
        for (final (i, score) in [45, 78].indexed)
          {
            'assignmentId': 'a$i',
            'subjectId': 'm$i',
            'subjectName': i == 0 ? 'Matemática' : 'Comunicación y Lenguajes',
            'teacherName': 'Juan Carlos Rodríguez Gutiérrez',
            'trimesterGrades': {
              for (final t in ['t1', 't2'])
                t: {
                  'scoreSer': 7,
                  'scoreSaber': 20,
                  'scoreHacer': 15,
                  'scoreAuto': 3,
                  'totalScore': score,
                  'finalScore': score,
                },
            },
            'annualSummary': {'annualAverage': score, 'needsDecemberExam': i == 0, 'isApproved': i == 1},
          },
      ],
    };
  }
  if (path.endsWith('/discipline')) {
    return {
      'totals': {'total': 1, 'leve': 1, 'activeSanctions': 1},
      'records': [
        {
          'id': 'd1',
          'faultType': 'LEVE',
          'title': 'Uso del celular en clase',
          'incidentDate': '2026-11-05',
          'sanction': 'Conversación con Regencia',
          'sanctionStatus': 'ACTIVE',
          'academicYear': {'year': 2026},
        },
      ],
    };
  }
  if (path.endsWith('/holidays')) {
    return [
      {'id': 'f1', 'name': 'Año Nuevo', 'date': '2028-01-01'},
    ];
  }
  if (path == '/surveys/mine') {
    return [
      {
        'id': 'q1',
        'question': '¿Qué horario prefieres?',
        'closesOn': '2027-12-01',
        'options': [
          {'id': 'o1', 'text': 'Mañana'},
          {'id': 'o2', 'text': 'Tarde'},
        ],
      },
    ];
  }
  return const [];
}

void main() {
  void install(Map<String, String> texts, {bool reviewed = true}) =>
      AppTexts.install({'reviewed': reviewed, 'texts': texts});

  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.init();
    ApiClient.dio.httpClientAdapter =
        FakeAdapter((o) => (status: 200, body: {'success': true, 'data': _body(o.path)}));
  });
  tearDown(() {
    install({}, reviewed: false);
    AppTexts.use(AppLanguage.spanish);
    LanguageNotifier.initial = AppLanguage.spanish;
  });

  test('lo que falta traducir se ve en español y los datos se colocan en ambos', () {
    install({'Hola, {nombre}': '[{nombre}] <hola>'});
    expect(tr('Hola, {nombre}', {'nombre': 'Ana {x}'}), 'Hola, Ana {x}');
    AppTexts.use(AppLanguage.quechua);
    expect(tr('Hola, {nombre}', {'nombre': 'Ana'}), '[Ana] <hola>');
    expect(tr('Volver'), 'Volver');
    expect(AppTexts.sourceOf('[Ana] <hola>'), 'Hola, Ana');
  });

  test('sin revisar no se ofrece ni se usa, aunque estuviera elegido', () {
    install({'Volver': '<volver>'}, reviewed: false);
    AppTexts.use(AppLanguage.quechua);
    expect(AppTexts.available, isFalse);
    expect(tr('Volver'), 'Volver');
  });

  test('las traducciones de la app conservan los datos entre llaves', () {
    final data = jsonDecode(File(AppTexts.asset).readAsStringSync()) as Map<String, dynamic>;
    for (final MapEntry(:key, :value) in (data['texts'] as Map<String, dynamic>).entries) {
      expect(tool.placeholders(value as String), tool.placeholders(key), reason: key);
    }
  });

  test('la lista para traducir está al día con la app', () {
    final listed = tool.readCsv(File(tool.csvPath).readAsStringSync()).keys.toSet();
    final missing = tool.findTexts().keys.map(tool.toCell).toSet().difference(listed);
    expect(missing, isEmpty, reason: 'Ejecuta: dart run tool/translations.dart exportar');
  });

  test('la lista para traducir va y vuelve; avisa de datos cambiados y textos que ya no están', () {
    const spanish = ['SIGUE A\nTUS', 'Hola, {nombre}', ' · nota {nota}', 'Dijo "sí"; luego no'];
    String csv(List<String> translations) => tool.toCsv([
          tool.header,
          for (final (i, s) in spanish.indexed) ['$i', '', tool.toCell(s), translations[i], ''],
          ['9', '', 'Texto viejo', 'x', ''],
        ]);

    final good = tool.check(spanish, tool.readCsv(csv(['a // b', '{nombre} c', '· d {nota}', 'e; "f"'])));
    expect(good.texts, {
      'SIGUE A\nTUS': 'a\nb',
      'Hola, {nombre}': '{nombre} c',
      ' · nota {nota}': ' · d {nota}',
      'Dijo "sí"; luego no': 'e; "f"',
    });
    expect(good.problems.single, contains('Texto viejo'));

    final bad = tool.check(spanish, tool.readCsv(csv(['', 'sin dato', '', ''])));
    expect(bad.texts, isEmpty);
    expect(bad.problems.first, contains('{nombre}'));
    // Excel en inglés y Google Sheets separan con coma.
    expect(tool.readCsv('N°,Dónde,Español,Quechua\n1,x,"a, b",c\n')['a, b']?.translation, 'c');
  });

  testWidgets('elegir el idioma cambia lo que ya está en pantalla, conserva el ícono y se recuerda', (tester) async {
    install({'APARIENCIA': '<apariencia>', 'Oscuro': '<oscuro>'});
    Widget app() => ProviderScope(
          child: MaterialApp(
            theme: AppTheme.themeFor(AppPalette.light),
            builder: (context, child) => AppLanguageScope(child: child!),
            home: Scaffold(
              body: Builder(
                builder: (_) => SwissCard(label: tr('APARIENCIA'), content: const AppearanceSettings()),
              ),
            ),
          ),
        );
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    expect(find.text('APARIENCIA'), findsOneWidget);

    await tester.tap(find.text('Quechua'));
    await tester.pumpAndSettle();
    expect(find.text('<apariencia>'), findsOneWidget);
    expect(find.text('<oscuro>'), findsOneWidget);
    expect(find.text('Claro'), findsOneWidget);
    expect(find.byIcon(Icons.palette_outlined), findsOneWidget);
    expect((await SharedPreferences.getInstance()).getString('uecg_language'), 'quechua');
  });

  testWidgets('sin otro idioma revisado no aparece el selector', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: MaterialApp(home: Scaffold(body: AppearanceSettings()))));
    expect(find.byKey(const Key('language-selector')), findsNothing);
  });

  // El quechua suele ocupar más que el español: con textos 40 % más largos nada debe cortarse.
  final longer = {
    for (final s in tool.findTexts().keys)
      s: s
          .split('\n')
          .map((line) => '$line ${'wasi '.padRight((line.length * 0.4).ceil() + 1, 'kuna ').trim()}')
          .join('\n'),
  };
  final screens = <String, Widget>{
    'tutor': const ParentDashboard(),
    'ingreso': const LoginScreen(),
    'bienvenida': const WelcomeScreen(),
    'recorrido': const OnboardingScreen(),
  };
  for (final MapEntry(key: name, value: screen) in screens.entries) {
    for (final scale in [1.0, 1.3]) {
      testWidgets('$name: textos largos caben en un celular chico (letra x$scale)', (tester) async {
        tester.view.physicalSize = const Size(360, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        install(longer);
        AppTexts.use(AppLanguage.quechua);
        LanguageNotifier.initial = AppLanguage.quechua;

        final overflows = <String>{};
        final previous = FlutterError.onError;
        FlutterError.onError = (d) {
          if (d.exceptionAsString().contains('overflowed')) {
            overflows.add('${d.exceptionAsString()} ${d.informationCollector?.call().take(2).join(' ')}');
          }
        };
        addTearDown(() => FlutterError.onError = previous);
        Future<void> settle() async {
          for (var i = 0; i < 8; i++) {
            await tester.pump(const Duration(milliseconds: 250));
          }
        }

        Future<void> scroll() async {
          for (var i = 0; i < 4; i++) {
            await tester.dragFrom(const Offset(180, 480), const Offset(0, -330));
            await tester.pump(const Duration(milliseconds: 300));
          }
        }

        await tester.pumpWidget(ProviderScope(
          overrides: [authProvider.overrideWith(_FakeAuth.new)],
          child: MaterialApp(
            theme: AppTheme.themeFor(AppPalette.light),
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
              child: AppLanguageScope(child: child!),
            ),
            home: screen,
          ),
        ));
        await settle();
        final seen = <String>{};
        void look() => seen.addAll(tester.widgetList<Text>(find.byType(Text, skipOffstage: false)).map((t) => t.data ?? ''));
        look();
        await scroll();
        look();
        final tabs = find.descendant(of: find.byType(SwissBottomNavBar), matching: find.byType(InkResponse));
        for (var t = 1; t < tabs.evaluate().length; t++) {
          await tester.tap(tabs.at(t), warnIfMissed: false);
          await settle();
          look();
          await scroll();
          look();
          if (t != 1) continue;
          for (final panel in ['ASISTENCIA wasi', 'CONDUCTA wasi', 'HORARIO wasi']) {
            await tester.tap(find.textContaining(panel).first);
            await settle();
            look();
            await scroll();
            look();
          }
        }
        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 5));
        FlutterError.onError = previous;
        expect(seen.where((t) => t.toLowerCase().contains('wasi')), isNotEmpty);
        if (name == 'tutor') {
          final all = seen.join('\n').toUpperCase();
          for (final data in ['MARÍA FERNANDA', 'MATEMÁTICA', 'CELULAR EN CLASE', 'RODRÍGUEZ', '¿QUÉ HORARIO PREFIERES?']) {
            expect(all, contains(data), reason: 'La prueba debe mostrar datos, no pantallas vacías');
          }
        }
        expect(seen.where((t) => t.contains('Error') || t.contains('No se pudo')), isEmpty);
        expect(overflows, isEmpty);
      });
    }
  }
}
