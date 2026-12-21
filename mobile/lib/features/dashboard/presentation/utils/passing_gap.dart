/// Cuánto le falta a un estudiante para aprobar el trimestre y el año.
/// Misma regla que `web-admin/src/features/grades/utils/passing-gap.ts`.
typedef GapNote = ({String text, bool ok});
typedef PassingGap = ({GapNote? trimester, GapNote? year});

const _passing = 51;

/// Suma mínima de los tres trimestres: el promedio anual se redondea, así que
/// 152 / 3 = 50,67 ya es 51 (como en el cierre de gestión de la API).
const _yearSum = 152;
const GapNote _yearOk = (text: 'Año aprobado', ok: true);

/// Ya llega a 51 aunque falte la nota de un trimestre.
const GapNote _yearSafe = (text: 'Año asegurado', ok: true);

String _missing(int n) => n == 1 ? 'falta 1' : 'faltan $n';

/// [finalScore] es la nota definitiva de este trimestre (con reforzamiento), o null.
/// [others]: orden de los otros dos trimestres y su nota definitiva.
PassingGap passingGap(int? finalScore, Map<int, int?> others) {
  final GapNote? trimester = finalScore == null
      ? null
      : finalScore >= _passing
          ? (text: 'Aprobado', ok: true)
          : (text: _missing(_passing - finalScore).replaceFirst('f', 'F'), ok: false);
  return (trimester: trimester, year: others.length == 2 ? _year(finalScore, others) : null);
}

GapNote? _year(int? finalScore, Map<int, int?> others) {
  final pending = [for (final e in others.entries) if (e.value == null) e.key];
  final rest = _yearSum - others.values.fold<int>(0, (sum, v) => sum + (v ?? 0));

  if (pending.isEmpty) {
    if (rest > 100) return (text: 'Año: ya no alcanza', ok: false);
    if (rest - (finalScore ?? 0) <= 0) return finalScore == null ? _yearSafe : _yearOk;
    return (text: finalScore == null ? 'Año: necesita $rest' : 'Año: ${_missing(rest - finalScore)}', ok: false);
  }
  // Con dos trimestres sin nota todavía no se puede decir nada útil del año.
  if (pending.length > 1 || finalScore == null) return null;
  final next = rest - finalScore;
  if (next <= 0) return _yearSafe;
  return next > 100
      ? (text: 'Año: así no alcanza', ok: false)
      : (text: '${pending.single}.º trim.: necesita $next', ok: next <= _passing);
}
