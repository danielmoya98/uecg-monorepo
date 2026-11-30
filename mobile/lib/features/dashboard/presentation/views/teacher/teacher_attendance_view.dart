import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/swiss_card.dart';
import '../../providers/attendance_provider.dart';

class TeacherAttendanceView extends ConsumerWidget {
  const TeacherAttendanceView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final today = getTodayDateString();
    final scheduleAsync = ref.watch(teacherDailyScheduleProvider(today));
    final pendingOfflineCount = ref.watch(offlineSyncProvider);
    final isOffline = ref.watch(isOfflineProvider);
    final rejected = ref.watch(rejectedOfflineProvider);

    return ListView(
      padding: const EdgeInsets.all(24.0),
      children: [
        if (rejected.isNotEmpty)
          _RejectedOfflineBanner(
            key: const Key('offline-rejected-banner'),
            messages: rejected,
            onDismiss: () => ref.read(offlineSyncProvider.notifier).dismissRejected(),
          ),
        if (isOffline || pendingOfflineCount > 0)
          Container(
            margin: const EdgeInsets.only(bottom: 16.0),
            padding: const EdgeInsets.all(12.0),
            decoration: BoxDecoration(
              color: AppTheme.warningSoft,
              border: Border.all(color: const Color(0xFFF59E0B)),
            ),
            child: Row(
              children: [
                Icon(Icons.cloud_off, size: 20, color: AppTheme.warning),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isOffline
                            ? 'MODO FUERA DE LÍNEA ACTIVO'
                            : 'SINCRONIZACIÓN PENDIENTE',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.warning,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        isOffline
                            ? 'Puede tomar asistencia en el aula sin señal. Se guardará localmente.'
                            : '$pendingOfflineCount registros en cola local listos para subir.',
                        style: const TextStyle(
                          fontSize: 10,
                          color: Color(0xFFB45309),
                        ),
                      ),
                    ],
                  ),
                ),
                if (!isOffline && pendingOfflineCount > 0)
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.warning,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 6),
                    ),
                    onPressed: () async {
                      final sm = ScaffoldMessenger.of(context);
                      final result = await ref
                          .read(offlineSyncProvider.notifier)
                          .syncAll();
                      sm.showSnackBar(
                        SnackBar(
                          content: Text(offlineSyncMessage(result)),
                          backgroundColor: result.rejected.isEmpty
                              ? const Color(0xFF10B981)
                              : AppTheme.warning,
                        ),
                      );
                    },
                    child: const Text('SUBIR',
                        style: TextStyle(
                            fontSize: 10, fontWeight: FontWeight.bold)),
                  ),
              ],
            ),
          ),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('CONTROL DE ASISTENCIA', style: textTheme.labelSmall),
                const SizedBox(height: 4),
                Text(
                  'HOY: $today',
                  style: textTheme.bodyMedium?.copyWith(
                    color: AppTheme.slateGray,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            if (pendingOfflineCount > 0)
              ActionChip(
                backgroundColor: const Color(0xFFF59E0B),
                avatar: const Icon(Icons.sync, size: 16, color: Colors.white),
                label: Text(
                  '$pendingOfflineCount PENDIENTES',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 10,
                  ),
                ),
                onPressed: () async {
                  final scaffoldMessenger = ScaffoldMessenger.of(context);
                  final synced =
                      await ref.read(offlineSyncProvider.notifier).syncAll();
                  scaffoldMessenger.showSnackBar(
                    SnackBar(
                      content: Text('Sincronizados $synced registros offline.'),
                      backgroundColor: AppTheme.swissBlue,
                    ),
                  );
                },
              ),
          ],
        ),
        const SizedBox(height: 24),
        scheduleAsync.when(
          loading: () => Center(
            child: Padding(
              padding: EdgeInsets.all(32.0),
              child: CircularProgressIndicator(color: AppTheme.swissBlue),
            ),
          ),
          error: (err, _) => Center(
            child: Container(
              padding: const EdgeInsets.all(24.0),
              decoration: BoxDecoration(
                border: Border.all(color: AppTheme.lineGray),
                color: AppTheme.onBlue,
              ),
              child: Column(
                children: [
                  const Icon(Icons.warning_amber_rounded,
                      size: 36, color: Colors.red),
                  const SizedBox(height: 12),
                  Text(
                    'No se pudo cargar el horario del día.',
                    style: textTheme.labelSmall
                        ?.copyWith(color: AppTheme.inkBlack),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    err.toString().replaceAll('Exception: ', ''),
                    textAlign: TextAlign.center,
                    style: textTheme.bodyMedium
                        ?.copyWith(color: AppTheme.slateGray),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.swissBlue,
                      foregroundColor: AppTheme.onBlue,
                    ),
                    onPressed: () =>
                        ref.refresh(teacherDailyScheduleProvider(today)),
                    child: const Text('REINTENTAR'),
                  ),
                ],
              ),
            ),
          ),
          data: (blocks) {
            if (blocks.isEmpty) {
              return Container(
                padding: const EdgeInsets.all(32.0),
                decoration: BoxDecoration(
                  border: Border.all(color: AppTheme.lineGray),
                  color: AppTheme.onBlue,
                ),
                child: Column(
                  children: [
                    Icon(Icons.event_busy, size: 40, color: AppTheme.slateGray),
                    const SizedBox(height: 12),
                    Text(
                      'SIN CLASES PROGRAMADAS HOY',
                      style: textTheme.labelSmall
                          ?.copyWith(color: AppTheme.inkBlack),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'No tienes carga horaria asignada para el día de hoy.',
                      textAlign: TextAlign.center,
                      style: textTheme.bodyMedium
                          ?.copyWith(color: AppTheme.slateGray),
                    ),
                  ],
                ),
              );
            }

            return Column(
              children: blocks.map((block) {
                final title =
                    '${block.startTime} - ${block.subjectName.toUpperCase()} (${block.grade} ${block.section})';

                return Padding(
                  padding: const EdgeInsets.only(bottom: 16.0),
                  child: SwissCard(
                    label: title,
                    content: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Nivel: ${block.level} | Horario: ${block.timeRange}',
                          style: textTheme.bodySmall?.copyWith(
                            color: AppTheme.slateGray,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (block.isWinterSchedule || block.isSubstitution) ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            children: [
                              if (block.isWinterSchedule)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF0284C7)
                                        .withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(2),
                                    border: Border.all(
                                        color: const Color(0xFF0284C7)
                                            .withValues(alpha: 0.35)),
                                  ),
                                  child: Text(
                                    '❄️ Horario de invierno',
                                    style: TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.bold,
                                      color: AppAccent.sky.color,
                                    ),
                                  ),
                                ),
                              if (block.isSubstitution)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: AppTheme.warning
                                        .withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(2),
                                    border: Border.all(
                                        color: AppTheme.warning
                                            .withValues(alpha: 0.35)),
                                  ),
                                  child: Text(
                                    '🔁 Suplencia: cubres a ${block.titularTeacherName ?? (block.teacherName.isEmpty ? "el titular" : block.teacherName)}',
                                    style: TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.bold,
                                      color: AppTheme.warning,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ],
                        const SizedBox(height: 16),
                        if (block.coveredBy != null)
                          Container(
                            key: const Key('block-covered'),
                            width: double.infinity,
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppAccent.amber.soft,
                              borderRadius:
                                  BorderRadius.circular(AppTheme.radiusSm),
                            ),
                            child: Row(
                              children: [
                                Icon(Icons.swap_horiz_rounded,
                                    color: AppAccent.amber.color),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    'Hoy dicta esta clase ${block.coveredBy} por suplencia. La asistencia la registra el suplente.',
                                    style: TextStyle(
                                        fontSize: 13, color: AppTheme.inkBlack),
                                  ),
                                ),
                              ],
                            ),
                          )
                        else ...[
                          ElevatedButton.icon(
                            icon: const Icon(Icons.qr_code_scanner),
                            label: const Text('ESCANEAR CARNETS (QR)'),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.swissBlue,
                              foregroundColor: AppTheme.onBlue,
                            ),
                            onPressed: () => context.push(
                              '/attendance/qr',
                              extra: {
                                'classPeriodId': block.firstClassPeriodId,
                                'classPeriodIds': block.classPeriodIds,
                                'classroomId': block.classroomId,
                                'courseTitle':
                                    '${block.subjectName} (${block.grade} ${block.section})',
                              },
                            ),
                          ),
                          const SizedBox(height: 12),
                          OutlinedButton.icon(
                            icon: const Icon(Icons.list_alt),
                            label: const Text('REGISTRO MANUAL'),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppTheme.slateGray,
                              shape: const RoundedRectangleBorder(
                                borderRadius: BorderRadius.zero,
                              ),
                              side: BorderSide(color: AppTheme.lineGray),
                            ),
                            onPressed: () => context.push(
                              '/attendance/manual',
                              extra: {
                                'classroomId': block.classroomId,
                                'classPeriodId': block.firstClassPeriodId,
                                'classPeriodIds': block.classPeriodIds,
                                'courseTitle':
                                    '${block.subjectName} (${block.grade} ${block.section})',
                                'date': today,
                                'teacherAssignmentId':
                                    block.teacherAssignmentId,
                              },
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              }).toList(),
            );
          },
        ),
      ],
    );
  }
}

/// Registros guardados sin conexión que el servidor no aceptó: se explican y no se reintentan.
class _RejectedOfflineBanner extends StatelessWidget {
  const _RejectedOfflineBanner({super.key, required this.messages, required this.onDismiss});

  final List<String> messages;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 16.0),
      padding: const EdgeInsets.all(12.0),
      decoration: BoxDecoration(
        color: AppTheme.dangerSoft,
        border: Border.all(color: AppTheme.danger),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${messages.length} REGISTRO(S) SIN CONEXIÓN NO SE PUDIERON SUBIR',
            style: textTheme.labelSmall?.copyWith(color: AppTheme.danger, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 6),
          for (final m in messages.take(5))
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text('• $m', style: textTheme.bodyMedium?.copyWith(fontSize: 12)),
            ),
          if (messages.length > 5)
            Text('…y ${messages.length - 5} más.', style: textTheme.bodyMedium?.copyWith(fontSize: 12)),
          const SizedBox(height: 4),
          Text(
            'Vuelve a marcar esa asistencia o consulta en Dirección.',
            style: textTheme.bodyMedium?.copyWith(fontSize: 12),
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(onPressed: onDismiss, child: const Text('ENTENDIDO')),
          ),
        ],
      ),
    );
  }
}
