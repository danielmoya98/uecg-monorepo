import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app_theme.dart';
import 'theme_mode_provider.dart';

const _prefsKey = 'uecg_text_size';

/// Tamaño de letra de la app. Se suma al que la persona ya tenga en su celular.
@translatable
enum AppTextSize {
  normal('Normal', 1),
  large('Grande', 1.15),
  extraLarge('Muy grande', 1.3);

  const AppTextSize(this.label, this.factor);

  final String label;
  final double factor;
}

/// Preferencia guardada en el teléfono, igual que el tema: vale para quien lo use.
class TextSizeNotifier extends Notifier<AppTextSize> {
  /// Valor leído en `main()` antes de dibujar, para no saltar al abrir.
  static AppTextSize initial = AppTextSize.normal;

  static Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      initial = AppTextSize.values.asNameMap()[prefs.getString(_prefsKey)] ?? AppTextSize.normal;
    } catch (_) {}
  }

  @override
  AppTextSize build() => initial;

  Future<void> set(AppTextSize size) async {
    state = size;
    initial = size;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefsKey, size.name);
    } catch (_) {}
  }
}

final textSizeProvider = NotifierProvider<TextSizeNotifier, AppTextSize>(TextSizeNotifier.new);

/// Agranda el texto del sistema por [factor], hasta el doble del tamaño original: es lo
/// máximo que las pantallas soportan sin cortarse. Nunca lo deja más chico que el del celular.
@immutable
class AppTextScaler extends TextScaler {
  const AppTextScaler(this.system, this.factor);

  static const maxFactor = 2.0;

  final TextScaler system;
  final double factor;

  @override
  double scale(double fontSize) {
    final base = system.scale(fontSize);
    return math.max(base, math.min(base * factor, fontSize * maxFactor));
  }

  @override
  double get textScaleFactor => scale(14) / 14;

  @override
  bool operator ==(Object other) => other is AppTextScaler && other.system == system && other.factor == factor;

  @override
  int get hashCode => Object.hash(system, factor);
}

/// Aplica el tamaño elegido a toda la app.
class AppTextSizeScope extends ConsumerWidget {
  const AppTextSizeScope({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final size = ref.watch(textSizeProvider);
    final media = MediaQuery.of(context);
    return MediaQuery(
      data: size == AppTextSize.normal
          ? media
          : media.copyWith(textScaler: AppTextScaler(media.textScaler, size.factor)),
      child: child,
    );
  }
}

/// Tarjeta «Apariencia» de los perfiles: idioma, tema y tamaño de letra.
class AppearanceSettings extends ConsumerWidget {
  const AppearanceSettings({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const LanguageSelector(padding: EdgeInsets.only(bottom: 16)),
        const ThemeModeSelector(),
        const SizedBox(height: 16),
        Text(
          tr('Tamaño de letra'),
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppTheme.inkBlack),
        ),
        const SizedBox(height: 8),
        SizedBox(
          width: double.infinity,
          child: SegmentedButton<AppTextSize>(
            key: const Key('text-size-selector'),
            showSelectedIcon: false,
            style: SegmentedButton.styleFrom(
              selectedBackgroundColor: AppTheme.swissBlue,
              selectedForegroundColor: AppTheme.onBlue,
              foregroundColor: AppTheme.inkBlack,
              side: BorderSide(color: AppTheme.lineGray),
              visualDensity: VisualDensity.compact,
              padding: const EdgeInsets.symmetric(horizontal: 8),
            ),
            segments: [
              for (final size in AppTextSize.values)
                ButtonSegment(
                  value: size,
                  label: FittedBox(fit: BoxFit.scaleDown, child: Text(tr(size.label), maxLines: 1)),
                ),
            ],
            selected: {ref.watch(textSizeProvider)},
            onSelectionChanged: (v) {
              HapticFeedback.selectionClick();
              ref.read(textSizeProvider.notifier).set(v.first);
            },
          ),
        ),
      ],
    );
  }
}
