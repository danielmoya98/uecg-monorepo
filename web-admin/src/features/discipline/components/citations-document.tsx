import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { generatedLine } from '@/shared/lib/pdf-preview'
import { classroomLabel } from '../lib/classroom-label'
import { CITATION_REASON_LABELS, studentFullName, type ParentCitation } from '../types/discipline.types'

const NAVY = '#000060'
const MUTED = '#475569'

const styles = StyleSheet.create({
  page: { paddingHorizontal: 40, paddingVertical: 24, fontFamily: 'Helvetica', fontSize: 9, color: '#0F172A' },
  /** Media hoja: con dos, se corta por la línea de puntos. */
  card: { minHeight: 385, paddingVertical: 14, justifyContent: 'space-between' },
  divider: { borderBottom: '0.8pt dashed #94A3B8' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderBottom: `1.5pt solid ${NAVY}`,
    paddingBottom: 6,
    marginBottom: 10,
  },
  school: { fontFamily: 'Helvetica-Bold', fontSize: 11, color: NAVY },
  kicker: { fontSize: 8, color: MUTED, marginTop: 2 },
  number: { fontFamily: 'Helvetica-Bold', fontSize: 11 },
  lead: { fontSize: 9, lineHeight: 1.45, marginBottom: 8 },
  bold: { fontFamily: 'Helvetica-Bold' },
  when: { flexDirection: 'row', border: '1pt solid #CBD5E1', marginBottom: 10 },
  whenCell: { flex: 1, padding: 7, borderRight: '1pt solid #CBD5E1' },
  whenLast: { flex: 1.6, padding: 7 },
  label: { fontSize: 7, color: MUTED, textTransform: 'uppercase', marginBottom: 2 },
  big: { fontFamily: 'Helvetica-Bold', fontSize: 11 },
  text: { fontSize: 9, lineHeight: 1.4 },
  signatures: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 34 },
  signature: { width: '44%', borderTop: `0.8pt solid ${MUTED}`, paddingTop: 4, alignItems: 'center' },
  signatureText: { fontSize: 8, color: MUTED },
  generated: { fontSize: 6.5, color: '#6B7280', textAlign: 'center', marginTop: 8 },
})

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const time = (iso: string) => new Date(iso).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })

function Citation({ citation: c }: { citation: ParentCitation }) {
  const guardian = c.guardian ? `${c.guardian.names} ${c.guardian.lastNamePaterno}` : 'Madre, padre o tutor(a)'
  const classroom = classroomLabel(c.student?.enrollments?.[0]?.classroom)
  return (
    <View style={styles.card} wrap={false}>
      <View>
        <View style={styles.header}>
          <View>
            <Text style={styles.school}>UNIDAD EDUCATIVA COLEGIO CHE GUEVARA</Text>
            <Text style={styles.kicker}>Citación a madre, padre o tutor(a)</Text>
          </View>
          <Text style={styles.number}>{c.citationNumber}</Text>
        </View>

        <Text style={styles.lead}>
          Señor(a) <Text style={styles.bold}>{guardian}</Text>: se solicita su presencia en el colegio por el o la estudiante{' '}
          <Text style={styles.bold}>{studentFullName(c.student)}</Text>, {classroom}.
        </Text>

        <View style={styles.when}>
          <View style={styles.whenCell}>
            <Text style={styles.label}>Hora</Text>
            <Text style={styles.big}>{time(c.scheduledDate)}</Text>
          </View>
          <View style={styles.whenLast}>
            <Text style={styles.label}>Día</Text>
            <Text style={styles.bold}>{day(c.scheduledDate)}</Text>
          </View>
          <View style={[styles.whenLast, { borderLeft: '1pt solid #CBD5E1' }]}>
            <Text style={styles.label}>Lugar</Text>
            <Text style={styles.bold}>{c.location}</Text>
          </View>
        </View>

        <Text style={styles.label}>Motivo · {CITATION_REASON_LABELS[c.reason] ?? c.reason}</Text>
        <Text style={[styles.bold, { marginBottom: 3 }]}>{c.title}</Text>
        <Text style={styles.text}>{c.description}</Text>
      </View>

      <View>
        <View style={styles.signatures}>
          <View style={styles.signature}>
            <Text style={styles.signatureText}>{c.issuedBy?.fullName ?? 'Regencia'}</Text>
            <Text style={styles.signatureText}>Emite la citación</Text>
          </View>
          <View style={styles.signature}>
            <Text style={styles.signatureText}>Firma y CI de quien recibe</Text>
            <Text style={styles.signatureText}>Fecha: ____ / ____ / ______</Text>
          </View>
        </View>
        <Text style={styles.generated}>{generatedLine()}</Text>
      </View>
    </View>
  )
}

export function CitationsDocument({ items }: { items: ParentCitation[] }) {
  return (
    <Document title={`Citaciones - ${items.length}`}>
      <Page size="A4" style={styles.page}>
        {items.map((c, i) => (
          <View key={c.id} wrap={false} style={i % 2 === 0 && i < items.length - 1 ? styles.divider : {}}>
            <Citation citation={c} />
          </View>
        ))}
      </Page>
    </Document>
  )
}
