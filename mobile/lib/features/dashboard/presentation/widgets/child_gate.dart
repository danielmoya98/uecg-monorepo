import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../data/models/guardian_models.dart';
import '../providers/guardian_providers.dart';

/// Resuelve el estado del perfil del tutor (cargando / error / sin hijos) y
/// entrega el hijo activo al contenido. Evita repetir esa lógica en cada vista.
class ChildGate extends ConsumerWidget {
  const ChildGate({super.key, required this.builder});

  final Widget Function(BuildContext context, WidgetRef ref, GuardianChildModel child) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(guardianProfileProvider);
    final child = ref.watch(selectedChildProvider);

    if (child != null) return builder(context, ref, child);

    return profile.when(
      loading: () => ListView(
        padding: const EdgeInsets.all(24),
        children: const [SkeletonCard(lines: 2), SkeletonCard(lines: 3)],
      ),
      error: (error, _) => ListView(
        padding: const EdgeInsets.all(24),
        children: [
          AppErrorState(
            message: apiErrorMessage(error, tr('No se pudo cargar tu perfil.')),
            onRetry: () => ref.invalidate(guardianProfileProvider),
          ),
        ],
      ),
      data: (_) => ListView(
        padding: const EdgeInsets.all(24),
        children: [
          AppEmptyState(
            icon: Icons.family_restroom_outlined,
            title: tr('SIN ESTUDIANTES VINCULADOS'),
            message: tr('Aún no tienes estudiantes vinculados a tu perfil. Acércate a secretaría.'),
          ),
        ],
      ),
    );
  }
}
