import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { generatedLine } from '@/shared/lib/pdf-preview'
import type { DistrictIndicators } from '../api/district-indicators.service'
import { COLUMNS, approvalRate, countOf, dropoutRate, indicatorRows, percent } from '../lib/indicators'

const NAVY = '#000060'
const LINE = '0.6pt solid #CBD5E1'
const styles = StyleSheet.create({
  page: { paddingHorizontal: 28, paddingVertical: 26, fontFamily: 'Helvetica', fontSize: 7.5, color: '#0F172A' },
  school: { fontFamily: 'Helvetica-Bold', fontSize: 12, color: NAVY },
  title: { fontFamily: 'Helvetica-Bold', fontSize: 10, marginTop: 4 },
  meta: { fontSize: 8, color: '#475569', marginTop: 2, marginBottom: 10 },
  row: { flexDirection: 'row', borderBottom: LINE, borderLeft: LINE },
  head: { backgroundColor: '#E8ECF7', fontFamily: 'Helvetica-Bold' },
  level: { backgroundColor: '#F1F5F9', fontFamily: 'Helvetica-Bold' },
  name: { width: 108, padding: 4, borderRight: LINE },
  small: { width: 38, padding: 4, borderRight: LINE, textAlign: 'center' },
  group: { flex: 1, borderRight: LINE },
  groupLabel: { textAlign: 'center', padding: 3, borderBottom: LINE },
  cells: { flexDirection: 'row' },
  cell: { flex: 1, paddingVertical: 4, textAlign: 'center' },
  notes: { marginTop: 8, fontSize: 7.5, color: '#475569', lineHeight: 1.4 },
  signature: { marginTop: 46, width: 200, alignSelf: 'center', borderTop: '0.8pt solid #475569', paddingTop: 4, textAlign: 'center' },
  generated: { position: 'absolute', bottom: 14, left: 28, right: 28, fontSize: 6.5, color: '#6B7280', textAlign: 'center' },
})

/** Una hoja A4 horizontal con la firma de Dirección. V: varones, M: mujeres, T: total. */
export function IndicatorsDocument({ data }: { data: DistrictIndicators }) {
  const rows = indicatorRows(data.grades)
  const pending = rows[rows.length - 1].both.pending
  return (
    <Document title={`Indicadores ${data.year}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.school}>{(data.institution?.name ?? 'Unidad Educativa Colegio Che Guevara').toUpperCase()}</Text>
        <Text style={styles.title}>Matrícula, abandono y aprobación · Gestión {data.year}</Text>
        <Text style={styles.meta}>
          {data.institution ? `Código RUE ${data.institution.rueCode} · Distrito Educativo ${data.institution.district}` : ' '}
        </Text>

        <View style={{ borderTop: LINE }}>
          <View style={[styles.row, styles.head]} fixed>
            <Text style={styles.name}>Grado</Text>
            <Text style={styles.small}>Cursos</Text>
            {COLUMNS.map((c) => (
              <View key={c.key} style={styles.group}>
                <Text style={styles.groupLabel}>{c.label}</Text>
                <View style={styles.cells}>
                  {['V', 'M', 'T'].map((s) => <Text key={s} style={styles.cell}>{s}</Text>)}
                </View>
              </View>
            ))}
            <Text style={styles.small}>% aband.</Text>
            <Text style={styles.small}>% aprob.</Text>
          </View>
          {rows.map((r) => (
            <View key={r.key} style={[styles.row, ...(r.kind === 'grade' ? [] : [styles.level])]} wrap={false}>
              <Text style={styles.name}>{r.label}</Text>
              <Text style={styles.small}>{r.courses}</Text>
              {COLUMNS.map((c) => (
                <View key={c.key} style={[styles.group, styles.cells]}>
                  <Text style={styles.cell}>{countOf(r.male, c.key) ?? '—'}</Text>
                  <Text style={styles.cell}>{countOf(r.female, c.key) ?? '—'}</Text>
                  <Text style={styles.cell}>{countOf(r.both, c.key) ?? '—'}</Text>
                </View>
              ))}
              <Text style={styles.small}>{percent(dropoutRate(r.both))}</Text>
              <Text style={styles.small}>{percent(approvalRate(r.both))}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.notes}>
          V: varones · M: mujeres · T: total.
          {pending > 0 && ` ${pending} ${pending === 1 ? 'estudiante todavía no tiene' : 'estudiantes todavía no tienen'} el resultado del año.`}
          {data.inReview > 0 && ` No incluye ${data.inReview} ${data.inReview === 1 ? 'inscripción' : 'inscripciones'} en trámite.`}
        </Text>
        <View style={styles.signature} wrap={false}>
          <Text>{data.director ?? 'Dirección'}</Text>
          <Text>Director(a) · Firma y sello</Text>
        </View>
        <Text style={styles.generated} fixed>{generatedLine()}</Text>
      </Page>
    </Document>
  )
}
