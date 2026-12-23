import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../theme/app_theme.dart';
import '../theme/theme_mode_provider.dart';

const _prefsKey = 'uecg_language';

enum AppLanguage {
  spanish('Español'),
  quechua('Quechua');

  const AppLanguage(this.label);

  /// En su propio idioma: no se traduce.
  final String label;
}

/// Marca una lista o un enum con textos en español que se muestran con [tr]. Como son
/// constantes no pueden llamarlo ahí, y así `tool/translations.dart` igual los encuentra.
const translatable = _Translatable();

class _Translatable {
  const _Translatable();
}

/// Textos del idioma elegido. La clave es el propio texto en español, así que lo que falte
/// traducir se ve en español. Las traducciones las hace una persona: ver `docs/traduccion`.
class AppTexts {
  AppTexts._();

  static const asset = 'assets/i18n/qu.json';

  static Map<String, String> _quechua = const {};
  static Map<String, String> _active = const {};

  /// Resultado → texto en español, para lo que se decide según el texto ([sourceOf]).
  static final Map<String, String> _sources = {};

  /// Solo se ofrece otro idioma cuando sus textos ya fueron revisados.
  static bool available = false;

  static Future<void> load() async {
    try {
      install(jsonDecode(await rootBundle.loadString(asset)) as Map<String, dynamic>);
    } catch (_) {}
  }

  static void install(Map<String, dynamic> data) {
    _quechua = Map<String, String>.from(data['texts'] as Map);
    available = data['reviewed'] == true && _quechua.isNotEmpty;
  }

  static void use(AppLanguage language) {
    _active = language == AppLanguage.quechua && available ? _quechua : const {};
    _sources.clear();
  }

  /// El texto en español del que salió [text], o el mismo si no se tradujo.
  static String sourceOf(String text) => _sources[text] ?? text;
}

final _placeholder = RegExp(r'\{(\w+)\}');

/// [spanish] en el idioma elegido. Los datos van entre llaves: `tr('Hola, {nombre}', {'nombre': n})`.
String tr(String spanish, [Map<String, Object?> data = const {}]) {
  String fill(String text) => data.isEmpty
      ? text
      : text.replaceAllMapped(_placeholder, (m) => data.containsKey(m[1]) ? '${data[m[1]]}' : m[0]!);

  final translated = AppTexts._active[spanish];
  if (translated == null) return fill(spanish);
  final result = fill(translated);
  AppTexts._sources[result] = fill(spanish);
  return result;
}

/// Titular en varias líneas: se traduce entero y quien traduce decide dónde cortarlo.
List<String> trLines(List<String> spanish) => tr(spanish.join('\n')).split('\n');

/// Idioma elegido, guardado en el teléfono igual que el tema: vale también antes de ingresar.
class LanguageNotifier extends Notifier<AppLanguage> {
  /// Valor leído en `main()` antes de dibujar.
  static AppLanguage initial = AppLanguage.spanish;

  static Future<void> load() async {
    await AppTexts.load();
    try {
      final prefs = await SharedPreferences.getInstance();
      initial = AppLanguage.values.asNameMap()[prefs.getString(_prefsKey)] ?? AppLanguage.spanish;
    } catch (_) {}
    AppTexts.use(initial);
  }

  @override
  AppLanguage build() => initial;

  Future<void> set(AppLanguage language) async {
    AppTexts.use(language);
    state = language;
    initial = language;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefsKey, language.name);
    } catch (_) {}
  }
}

final languageProvider = NotifierProvider<LanguageNotifier, AppLanguage>(LanguageNotifier.new);

/// Redibuja toda la app (conservando el estado y la navegación) al cambiar de idioma.
class AppLanguageScope extends ConsumerWidget {
  const AppLanguageScope({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen(languageProvider, (_, __) => rebuildAllChildren(context));
    return child;
  }
}

/// Selector de idioma. No ocupa espacio mientras no haya otro idioma revisado.
class LanguageSelector extends ConsumerWidget {
  const LanguageSelector({super.key, this.padding = EdgeInsets.zero});

  final EdgeInsets padding;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!AppTexts.available) return const SizedBox.shrink();
    return Padding(
      padding: padding,
      child: SizedBox(
        width: double.infinity,
        child: SegmentedButton<AppLanguage>(
          key: const Key('language-selector'),
          showSelectedIcon: false,
          style: SegmentedButton.styleFrom(
            backgroundColor: AppTheme.pureWhite,
            selectedBackgroundColor: AppTheme.swissBlue,
            selectedForegroundColor: AppTheme.onBlue,
            foregroundColor: AppTheme.inkBlack,
            side: BorderSide(color: AppTheme.lineGray),
            visualDensity: VisualDensity.compact,
          ),
          segments: [
            for (final language in AppLanguage.values)
              ButtonSegment(
                value: language,
                label: FittedBox(fit: BoxFit.scaleDown, child: Text(language.label, maxLines: 1)),
              ),
          ],
          selected: {ref.watch(languageProvider)},
          onSelectionChanged: (v) {
            HapticFeedback.selectionClick();
            ref.read(languageProvider.notifier).set(v.first);
          },
        ),
      ),
    );
  }
}
