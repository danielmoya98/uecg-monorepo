import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/models/attendance_block_model.dart';
import '../providers/attendance_provider.dart';

class ManualAttendanceScreen extends ConsumerStatefulWidget {
  final String? classroomId;
  final String? classPeriodId;
  final List<String>? classPeriodIds;
  final String? courseTitle;
  final String? date;
  final String? teacherAssignmentId;

  const ManualAttendanceScreen({
    super.key,
    this.classroomId,
    this.classPeriodId,
    this.classPeriodIds,
    this.courseTitle,
    this.date,
    this.teacherAssignmentId,
  });

  @override
  ConsumerState<ManualAttendanceScreen> createState() =>
      _ManualAttendanceScreenState();
}

class _ManualAttendanceScreenState
    extends ConsumerState<ManualAttendanceScreen> {
  final Map<String, String> _studentStatuses = {}; // enrollmentId -> status
  bool _hasInitializedStatuses = false;
  bool _isSaving = false;

  void _initializeStatuses(List<ClassroomStudentAttendanceModel> students) {
    if (_hasInitializedStatuses) return;
    for (final student in students) {
      if (student.hasActiveJustification) {
        _studentStatuses[student.enrollmentId] = 'EXCUSED';
      } else if (student.currentStatus == 'PENDING') {
        _studentStatuses[student.enrollmentId] = 'PRESENT';
      } else {
        _studentStatuses[student.enrollmentId] = student.currentStatus;
      }
    }
    _hasInitializedStatuses = true;
  }

  void _markAllPresent(List<ClassroomStudentAttendanceModel> students) {
    setState(() {
      for (final s in students) {
        // Preservar a los estudiantes con permiso justificado
        if (!s.hasActiveJustification) {
          _studentStatuses[s.enrollmentId] = 'PRESENT';
        }
      }
    });
  }

  Future<void> _handleSave(
      String classroomId, List<String> periodIds, String targetDate) async {
    if (_isSaving) return;

    setState(() => _isSaving = true);

    try {
      final records = _studentStatuses.entries
          .map((e) => {
                'enrollmentId': e.key,
                'status': e.value,
              })
          .toList();

      final payload = BulkAttendancePayload(
        classroomId: classroomId,
        classPeriodIds: periodIds,
        date: targetDate,
        teacherAssignmentId: widget.teacherAssignmentId,
        records: records,
      );

      final repo = ref.read(attendanceRepositoryProvider);
      await repo.saveBulkAttendance(payload);

      // Refrescar contador offline por si se guardó sin conexión
      ref.read(offlineSyncProvider.notifier).refreshCount();

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Asistencia guardada exitosamente.',
              style: TextStyle(fontWeight: FontWeight.bold),
            ),
            backgroundColor: Colors.green.shade700,
            behavior: SnackBarBehavior.floating,
          ),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceAll('Exception: ', '')),
            backgroundColor: Colors.red.shade800,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSaving = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final targetDate = widget.date ?? getTodayDateString();
    final classroomId = widget.classroomId ?? '';
    final classPeriodId = widget.classPeriodId ?? '';
    final classPeriodIds = widget.classPeriodIds ??
        (classPeriodId.isNotEmpty ? [classPeriodId] : []);

    if (classroomId.isEmpty || classPeriodId.isEmpty) {
      return Scaffold(
        appBar: AppBar(
          title: Text('REGISTRO MANUAL', style: textTheme.labelSmall),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Text(
              'No se especificó el aula o periodo de clases.\nSeleccione un bloque desde el horario del docente.',
              textAlign: TextAlign.center,
              style: textTheme.bodyLarge,
            ),
          ),
        ),
      );
    }

    final query = ClassroomAttendanceQuery(
      classroomId: classroomId,
      classPeriodId: classPeriodId,
      date: targetDate,
    );

    final studentsAsync = ref.watch(classroomAttendanceProvider(query));

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.pureWhite,
        elevation: 0,
        iconTheme: IconThemeData(color: AppTheme.inkBlack),
        title: Text(
          widget.courseTitle != null
              ? 'MANUAL: ${widget.courseTitle!.toUpperCase()}'
              : 'REGISTRO MANUAL',
          style: textTheme.labelSmall,
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1),
        ),
      ),
      body: studentsAsync.when(
        loading: () => Center(
          child: CircularProgressIndicator(color: AppTheme.swissBlue),
        ),
        error: (err, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.error_outline, size: 48, color: AppTheme.danger),
                const SizedBox(height: 16),
                Text(
                  'No se pudo cargar la lista de estudiantes.',
                  style: textTheme.labelSmall?.copyWith(color: AppTheme.inkBlack),
                ),
                const SizedBox(height: 8),
                Text(
                  err.toString().replaceAll('Exception: ', ''),
                  textAlign: TextAlign.center,
                  style: textTheme.bodyMedium?.copyWith(color: AppTheme.slateGray),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.swissBlue,
                    foregroundColor: AppTheme.onBlue,
                  ),
                  onPressed: () => ref.refresh(classroomAttendanceProvider(query)),
                  child: const Text('REINTENTAR'),
                ),
              ],
            ),
          ),
        ),
        data: (students) {
          if (students.isEmpty) {
            return Center(
              child: Text(
                'No hay estudiantes inscritos en este curso.',
                style: textTheme.bodyLarge?.copyWith(color: AppTheme.slateGray),
              ),
            );
          }

          _initializeStatuses(students);

          // Contadores
          int presentCount = 0;
          int lateCount = 0;
          int absentCount = 0;
          int excusedCount = 0;

          for (final s in students) {
            final st = _studentStatuses[s.enrollmentId] ?? 'PRESENT';
            if (st == 'PRESENT') presentCount++;
            if (st == 'LATE') lateCount++;
            if (st == 'ABSENT') absentCount++;
            if (st == 'EXCUSED') excusedCount++;
          }

          final isOffline = ref.watch(isOfflineProvider);
          final pendingOfflineCount = ref.watch(offlineSyncProvider);

          return Column(
            children: [
              // Banner reactivo de contingencia offline
              if (isOffline || pendingOfflineCount > 0)
                Container(
                  width: double.infinity,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  color: AppTheme.warningSoft,
                  child: Row(
                    children: [
                      Icon(Icons.cloud_off,
                          size: 16, color: AppTheme.warning),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          isOffline
                              ? '⚡ MODO FUERA DE LÍNEA (Sin conexión a red)'
                              : '⚡ REGISTROS PENDIENTES: $pendingOfflineCount guardados localmente',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: AppTheme.warning,
                          ),
                        ),
                      ),
                      if (!isOffline && pendingOfflineCount > 0)
                        GestureDetector(
                          onTap: () async {
                            final result = await ref
                                .read(offlineSyncProvider.notifier)
                                .syncAll();
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(offlineSyncMessage(result)),
                                  backgroundColor: result.rejected.isEmpty
                                      ? Colors.green.shade700
                                      : AppTheme.warning,
                                ),
                              );
                            }
                          },
                          child: Text(
                            'SINCRONIZAR AHORA',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: AppTheme.warning,
                              decoration: TextDecoration.underline,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),

              // Barra de acciones y resumen
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 24.0, vertical: 12.0),
                decoration: BoxDecoration(
                  color: AppTheme.pureWhite,
                  border: Border(
                    bottom: BorderSide(color: AppTheme.lineGray, width: 1),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        _buildSummaryBadge('P: $presentCount', AppTheme.success),
                        const SizedBox(width: 6),
                        _buildSummaryBadge('A: $lateCount', AppTheme.warning),
                        const SizedBox(width: 6),
                        _buildSummaryBadge('F: $absentCount', AppTheme.danger),
                        const SizedBox(width: 6),
                        _buildSummaryBadge('L: $excusedCount', AppTheme.info),
                      ],
                    ),
                    TextButton.icon(
                      icon: const Icon(Icons.done_all, size: 16),
                      label: const Text(
                        'TODOS P',
                        style: TextStyle(
                            fontSize: 10, fontWeight: FontWeight.bold),
                      ),
                      style: TextButton.styleFrom(
                        foregroundColor: AppTheme.swissBlue,
                      ),
                      onPressed: () => _markAllPresent(students),
                    ),
                  ],
                ),
              ),

              // Lista de estudiantes
              Expanded(
                child: ListView.separated(
                  itemCount: students.length,
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (context, index) {
                    final student = students[index];
                    final currentStatus =
                        _studentStatuses[student.enrollmentId] ?? 'PRESENT';

                    return Padding(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 24.0, vertical: 12.0),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          PersonAvatar(kind: PersonKind.ofStudent(student.gender), size: 36),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  student.fullName,
                                  style: textTheme.bodyMedium?.copyWith(
                                    color: AppTheme.inkBlack,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                if (student.rude != null &&
                                    student.rude!.isNotEmpty)
                                  Text(
                                    'RUDE: ${student.rude}',
                                    style: textTheme.bodySmall?.copyWith(
                                      color: AppTheme.slateGray,
                                      fontSize: 10,
                                    ),
                                  ),
                                if (student.hasActiveJustification)
                                  Container(
                                    margin: const EdgeInsets.only(top: 4),
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: AppTheme.info
                                          .withValues(alpha: 0.12),
                                      borderRadius: BorderRadius.circular(2),
                                      border: Border.all(
                                          color: AppTheme.info
                                              .withValues(alpha: 0.4)),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.verified,
                                            size: 11,
                                            color: AppTheme.info),
                                        const SizedBox(width: 4),
                                        Text(
                                          'LICENCIA: ${student.justificationReason ?? "Oficial"}',
                                          style: TextStyle(
                                            fontSize: 9,
                                            fontWeight: FontWeight.bold,
                                            color: AppTheme.info,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          // Bloques de estado suizo: P (Presente), A (Atraso), F (Falta), L (Licencia)
                          Row(
                            children: [
                              _buildStatusBlock(
                                'P',
                                currentStatus == 'PRESENT',
                                AppTheme.success,
                                student.hasActiveJustification
                                    ? null
                                    : () => setState(() => _studentStatuses[
                                        student.enrollmentId] = 'PRESENT'),
                              ),
                              const SizedBox(width: 6),
                              _buildStatusBlock(
                                'A',
                                currentStatus == 'LATE',
                                AppTheme.warning,
                                student.hasActiveJustification
                                    ? null
                                    : () => setState(() => _studentStatuses[
                                        student.enrollmentId] = 'LATE'),
                              ),
                              const SizedBox(width: 6),
                              _buildStatusBlock(
                                'F',
                                currentStatus == 'ABSENT',
                                AppTheme.danger,
                                student.hasActiveJustification
                                    ? null
                                    : () => setState(() => _studentStatuses[
                                        student.enrollmentId] = 'ABSENT'),
                              ),
                              const SizedBox(width: 6),
                              _buildStatusBlock(
                                'L',
                                currentStatus == 'EXCUSED',
                                AppTheme.info,
                                student.hasActiveJustification
                                    ? null
                                    : () => setState(() => _studentStatuses[
                                        student.enrollmentId] = 'EXCUSED'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          );
        },
      ),
      bottomNavigationBar: Container(
        padding: const EdgeInsets.all(24.0),
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: AppTheme.lineGray, width: 1)),
          color: AppTheme.onBlue,
        ),
        child: ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: AppTheme.swissBlue,
            foregroundColor: AppTheme.onBlue,
            padding: const EdgeInsets.symmetric(vertical: 16),
          ),
          onPressed: _isSaving
              ? null
              : () => _handleSave(classroomId, classPeriodIds, targetDate),
          child: _isSaving
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : const Text(
                  'GUARDAR ASISTENCIA DEL BLOQUE',
                  style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1),
                ),
        ),
      ),
    );
  }

  Widget _buildSummaryBadge(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(2),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontSize: 10,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }

  Widget _buildStatusBlock(
      String label, bool isActive, Color activeColor, VoidCallback? onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 36,
        height: 36,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: isActive ? activeColor : AppTheme.pureWhite,
          border: Border.all(
            color: isActive ? activeColor : AppTheme.lineGray,
            width: 1,
          ),
        ),
        child: Text(
          label,
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: isActive ? AppTheme.onBlue : AppTheme.slateGray,
                fontWeight: FontWeight.bold,
              ),
        ),
      ),
    );
  }
}