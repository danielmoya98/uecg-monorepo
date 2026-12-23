import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app_theme.dart';

const _prefsKey = 'uecg_theme_mode';

/// Preferencia de tema del usuario (Sistema / Claro / Oscuro), guardada en el teléfono.
class ThemeModeNotifier extends Notifier<ThemeMode> {
  /// Valor leído en `main()` antes de dibujar, para no parpadear al abrir.
  static ThemeMode initial = ThemeMode.system;

  static Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      initial = _parse(prefs.getString(_prefsKey));
    } catch (_) {}
  }

  static ThemeMode _parse(String? v) => switch (v) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        _ => ThemeMode.system,
      };

  @override
  ThemeMode build() => initial;

  Future<void> set(ThemeMode mode) async {
    state = mode;
    initial = mode;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefsKey, mode.name);
    } catch (_) {}
  }
}

final themeModeProvider = NotifierProvider<ThemeModeNotifier, ThemeMode>(ThemeModeNotifier.new);

/// Aplica la paleta del tema efectivo a [AppTheme] y redibuja toda la app
/// (conservando el estado y la navegación) cuando cambia entre claro y oscuro.
class AppThemeScope extends StatefulWidget {
  const AppThemeScope({super.key, required this.child});

  final Widget child;

  @override
  State<AppThemeScope> createState() => _AppThemeScopeState();
}

class _AppThemeScopeState extends State<AppThemeScope> {
  Brightness? _applied;

  @override
  Widget build(BuildContext context) {
    final brightness = Theme.of(context).brightness;
    if (brightness != _applied) {
      final first = _applied == null;
      _applied = brightness;
      AppTheme.usePalette(brightness == Brightness.dark ? AppPalette.dark : AppPalette.light);
      SystemChrome.setSystemUIOverlayStyle(
        (brightness == Brightness.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark).copyWith(
          statusBarColor: Colors.transparent,
          systemNavigationBarColor: AppTheme.pureWhite,
          systemNavigationBarIconBrightness: brightness == Brightness.dark ? Brightness.light : Brightness.dark,
        ),
      );
      if (!first) {
        // Los widgets leen los colores de AppTheme directamente: hay que
        // reconstruirlos todos para que tomen la paleta nueva.
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) rebuildAllChildren(context);
        });
      }
    }
    return widget.child;
  }
}

/// Reconstruye todo lo que hay debajo de [context], también los widgets constantes.
void rebuildAllChildren(BuildContext context) {
  void rebuild(Element e) {
    e.markNeedsBuild();
    e.visitChildren(rebuild);
  }

  (context as Element).visitChildren(rebuild);
}

/// Selector de tema para las pantallas de perfil.
class ThemeModeSelector extends ConsumerWidget {
  const ThemeModeSelector({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mode = ref.watch(themeModeProvider);
    return SizedBox(
          width: double.infinity,
          child: SegmentedButton<ThemeMode>(
            key: const Key('theme-mode-selector'),
            showSelectedIcon: false,
            style: SegmentedButton.styleFrom(
              selectedBackgroundColor: AppTheme.swissBlue,
              selectedForegroundColor: AppTheme.onBlue,
              foregroundColor: AppTheme.inkBlack,
              side: BorderSide(color: AppTheme.lineGray),
              visualDensity: VisualDensity.compact,
            ),
            segments: [
              ButtonSegment(value: ThemeMode.system, icon: Icon(Icons.brightness_auto_outlined, size: 18), label: Text(tr('Sistema'))),
              ButtonSegment(value: ThemeMode.light, icon: Icon(Icons.light_mode_outlined, size: 18), label: Text(tr('Claro'))),
              ButtonSegment(value: ThemeMode.dark, icon: Icon(Icons.dark_mode_outlined, size: 18), label: Text(tr('Oscuro'))),
            ],
            selected: {mode},
            onSelectionChanged: (v) {
              HapticFeedback.selectionClick();
              ref.read(themeModeProvider.notifier).set(v.first);
            },
          ),
        );
  }
}
