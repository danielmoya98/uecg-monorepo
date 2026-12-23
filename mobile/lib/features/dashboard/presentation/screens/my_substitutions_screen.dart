import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import '../../../../core/widgets/kuntur.dart';
import 'package:uecg_app/features/auth/presentation/providers/current_user_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_substitution_model.dart';
import '../providers/teacher_requests_provider.dart';

/// Suplencias del docente: las clases que cubre y quién cubre las suyas.
/// Las registra Dirección en el panel web; aquí solo se consultan.
class MySubstitutionsScreen extends ConsumerWidget {
  const MySubstitutionsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(mySubstitutionsProvider);
    final me = ref.watch(currentUserIdProvider);
    final now = DateTime.now();

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text('MIS SUPLENCIAS', style: textTheme.labelSmall),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: RefreshIndicator(
        color: AppTheme.swissBlue,
        onRefresh: () => ref.refresh(mySubstitutionsProvider.future),
        child: state.when(
          loading: () => const Padding(
            padding: EdgeInsets.all(24),
            child: Column(children: [SkeletonCard(lines: 3), SizedBox(height: 16), SkeletonCard(lines: 3)]),
          ),
          error: (error, _) => ListView(
            padding: const EdgeInsets.all(24),
            children: [
              AppErrorState(
                message: apiErrorMessage(error, 'No se pudieron cargar tus suplencias.'),
                onRetry: () => ref.invalidate(mySubstitutionsProvider),
              ),
            ],
          ),
          data: (items) {
            if (items.isEmpty) {
              return ListView(
                padding: const EdgeInsets.all(24),
                children: const [
                  AppEmptyState(
                    pose: KunturPose.rest,
                    title: 'SIN SUPLENCIAS',
                    message: 'Cuando Dirección te asigne una suplencia, o alguien cubra tus clases, aparecerá aquí.',
                  ),
                ],
              );
            }
            final active = items.where((s) => s.isCurrent(now) || s.isUpcoming(now)).toList();
            final past = items.where((s) => !active.contains(s)).toList();
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
              children: [
                if (active.isNotEmpty) ...[
                  _Header('VIGENTES Y PRÓXIMAS'),
                  for (final s in active) _SubstitutionCard(item: s, me: me, now: now),
                ],
                if (past.isNotEmpty) ...[
                  _Header('HISTORIAL'),
                  for (final s in past) _SubstitutionCard(item: s, me: me, now: now),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 8, bottom: 10),
        child: Text(text, style: Theme.of(context).textTheme.labelSmall?.copyWith(color: AppTheme.slateGray)),
      );
}

class _SubstitutionCard extends StatelessWidget {
  const _SubstitutionCard({required this.item, required this.me, required this.now});

  final TeacherSubstitutionModel item;
  final String? me;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final iCover = item.coveredBy(me);
    final (label, accent) = switch (item.status) {
      'CANCELLED' => ('CANCELADA', AppAccent.rose),
      'COMPLETED' => ('TERMINADA', AppAccent.indigo),
      _ when item.isCurrent(now) => ('EN CURSO', AppAccent.emerald),
      _ => ('PRÓXIMA', AppAccent.sky),
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconBadge(
            icon: iCover ? Icons.co_present_rounded : Icons.swap_horiz_rounded,
            accent: iCover ? AppAccent.amber : AppAccent.teal,
            size: 40,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        '${item.subjectName} · ${item.course}',
                        style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(color: accent.soft, borderRadius: BorderRadius.circular(8)),
                      child: Text(label, style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: accent.color)),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  iCover ? 'Cubres a ${item.originalTeacherName}' : 'Te cubre ${item.substituteTeacherName}',
                  style: textTheme.bodyMedium?.copyWith(color: AppTheme.inkBlack),
                ),
                const SizedBox(height: 2),
                Row(
                  children: [
                    Icon(Icons.event_outlined, size: 14, color: AppTheme.slateGray),
                    const SizedBox(width: 4),
                    Text(item.rangeLabel, style: textTheme.bodySmall?.copyWith(color: AppTheme.slateGray)),
                  ],
                ),
                if ((item.reason ?? '').isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text('Motivo: ${item.reason}', style: textTheme.bodySmall?.copyWith(color: AppTheme.slateGray)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
