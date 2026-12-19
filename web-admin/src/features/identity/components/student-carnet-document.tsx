import { Document, Page, Text, View, StyleSheet, Image, Svg, Path, G, Rect, Circle } from '@react-pdf/renderer'
import { LOGO_PATHS, LOGO_TRANSFORM, LOGO_VIEWBOX } from '../lib/carnet-logo'
import { carnetInitials } from '../lib/carnet-initials'
import type { Student, Enrollment } from '../types/identity.types'

/**
 * Carnet estudiantil CR80 (54 × 86 mm). MISMO diseño que
 * api/src/identity/templates/carnet.template.tsx (carnets masivos en ZIP):
 * si cambias uno, cambia el otro.
 *
 * Sin foto: el sistema no guarda imágenes; el avatar lleva las iniciales del estudiante.
 */
const CARNET_SIZE: [number, number] = [153, 243]

const NAVY = '#000060'
const BLUE = '#2563EB'
const SKY = '#93C5FD'
const INK = '#0F172A'
const MUTED = '#64748B'
const LINE = '#E2E8F0'
const BOLD = 'Helvetica-Bold'

const styles = StyleSheet.create({
  page: { backgroundColor: '#FFFFFF', fontFamily: 'Helvetica', position: 'relative' },

  // ── Anverso ──────────────────────────────────────────────
  header: { height: 64, backgroundColor: NAVY, position: 'relative', overflow: 'hidden' },
  headerArt: { position: 'absolute', top: 0, left: 0 },
  brand: { flexDirection: 'row', alignItems: 'center', paddingTop: 11, paddingHorizontal: 11 },
  brandText: { marginLeft: 6 },
  school: { fontFamily: BOLD, fontSize: 7.2, color: '#FFFFFF', letterSpacing: 1.1 },
  kicker: { fontFamily: BOLD, fontSize: 4.6, color: SKY, letterSpacing: 1.6, marginTop: 2 },
  avatarRing: {
    position: 'absolute',
    top: 38,
    left: 48.5,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 49,
    height: 49,
    borderRadius: 24.5,
    backgroundColor: BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: BOLD, fontSize: 18, color: '#FFFFFF', letterSpacing: 1 },
  identity: { marginTop: 34, alignItems: 'center', paddingHorizontal: 10 },
  name: { fontFamily: BOLD, fontSize: 10, color: INK, textAlign: 'center', textTransform: 'uppercase' },
  pill: {
    marginTop: 5,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    paddingVertical: 2.5,
    paddingHorizontal: 8,
  },
  pillText: { fontFamily: BOLD, fontSize: 5.6, color: '#1D4ED8', letterSpacing: 0.6, textTransform: 'uppercase' },
  qrArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  qrCard: { padding: 4, borderRadius: 7, border: `1pt solid ${LINE}`, backgroundColor: '#FFFFFF' },
  qr: { width: 74, height: 74 },
  qrHint: { fontSize: 4.4, color: MUTED, letterSpacing: 0.8, marginTop: 4, textTransform: 'uppercase' },
  footer: {
    height: 17,
    backgroundColor: NAVY,
    borderTop: `2pt solid ${BLUE}`,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  footerText: { fontFamily: BOLD, fontSize: 4.8, color: '#FFFFFF', letterSpacing: 1 },
  footerAccent: { fontFamily: BOLD, fontSize: 4.8, color: SKY, letterSpacing: 1 },

  // ── Reverso ──────────────────────────────────────────────
  backHeader: {
    height: 34,
    backgroundColor: NAVY,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    position: 'relative',
    overflow: 'hidden',
  },
  backTitle: { fontFamily: BOLD, fontSize: 5, color: '#FFFFFF', letterSpacing: 0.7 },
  backSub: { fontSize: 4.3, color: SKY, letterSpacing: 1, marginTop: 1.5 },
  body: { flex: 1, paddingHorizontal: 11, paddingTop: 10 },
  label: { fontSize: 4.3, color: '#94A3B8', letterSpacing: 0.9, textTransform: 'uppercase' },
  fullName: { fontFamily: BOLD, fontSize: 8, color: INK, marginTop: 1.5, textTransform: 'uppercase', lineHeight: 1.15 },
  card: {
    marginTop: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    borderLeft: `2.5pt solid ${BLUE}`,
    paddingVertical: 5,
    paddingHorizontal: 7,
  },
  row: { marginBottom: 4 },
  value: { fontFamily: BOLD, fontSize: 6.6, color: INK, marginTop: 1, letterSpacing: 0.3 },
  rules: { fontSize: 4.4, color: MUTED, lineHeight: 1.5, marginTop: 8 },
  watermark: { position: 'absolute', top: 152, left: 48.5 },
  signature: { marginTop: 'auto', marginBottom: 9, alignItems: 'center' },
  signatureLine: { width: 74, borderBottom: '0.8pt solid #94A3B8', marginBottom: 3 },
  signatureLabel: { fontFamily: BOLD, fontSize: 4.8, color: MUTED, letterSpacing: 0.4 },
})

/** Logo del colegio (blanco sobre fondos oscuros). */
const Logo = ({ width, color = '#FFFFFF', opacity = 1 }: { width: number; color?: string; opacity?: number }) => (
  <Svg viewBox={LOGO_VIEWBOX} style={{ width, height: (width * 864) / 1200 }}>
    <G transform={LOGO_TRANSFORM}>
      {LOGO_PATHS.map((d, i) => (
        <Path key={i} d={d} fill={color} fillOpacity={opacity} />
      ))}
    </G>
  </Svg>
)

/** Formas de fondo del encabezado: franja diagonal y círculos suaves. */
const HeaderArt = ({ height }: { height: number }) => (
  <Svg style={[styles.headerArt, { width: 153, height }]} viewBox={`0 0 153 ${height}`}>
    <Path d={`M 96 0 L 153 0 L 153 ${height} L 60 ${height} Z`} fill={BLUE} fillOpacity={0.35} />
    <Path d={`M 122 0 L 153 0 L 153 ${height} L 100 ${height} Z`} fill={BLUE} fillOpacity={0.55} />
    <Circle cx={18} cy={height + 6} r={26} fill="#FFFFFF" fillOpacity={0.05} />
    <Rect x={0} y={height - 1.5} width={153} height={1.5} fill={BLUE} />
  </Svg>
)

export interface StudentCarnetDocumentProps {
  student: Student
  enrollment: Enrollment
  qrBase64: string
}

function carnetData({ student, enrollment }: StudentCarnetDocumentProps) {
  const firstName = student?.names?.split(' ')[0] || ''
  const shortName = `${firstName} ${student?.lastNamePaterno || student?.lastNameMaterno || ''}`.trim()
  const fullName = [student?.names, student?.lastNamePaterno, student?.lastNameMaterno].filter(Boolean).join(' ')
  const classroom = enrollment?.classroom
  const course = classroom ? `${classroom.grade} "${classroom.section}" ${classroom.level ?? ''}`.trim() : ''
  const year = enrollment?.academicYear?.year ?? new Date().getFullYear()
  return { shortName, fullName, course, year }
}

const CarnetFront = (props: StudentCarnetDocumentProps) => {
  const { student, qrBase64 } = props
  const { shortName, course, year } = carnetData(props)
  return (
    <>
      <View style={styles.header}>
        <HeaderArt height={64} />
        <View style={styles.brand}>
          <Logo width={26} />
          <View style={styles.brandText}>
            <Text style={styles.school}>U.E. CHE GUEVARA</Text>
            <Text style={styles.kicker}>CREDENCIAL ESTUDIANTIL</Text>
          </View>
        </View>
      </View>

      <View style={styles.avatarRing}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{carnetInitials(student)}</Text>
        </View>
      </View>

      <View style={styles.identity}>
        <Text style={styles.name}>{shortName}</Text>
        {course ? (
          <View style={styles.pill}>
            <Text style={styles.pillText}>{course}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.qrArea}>
        {qrBase64 ? (
          <View style={styles.qrCard}>
            <Image src={qrBase64} style={styles.qr} />
          </View>
        ) : null}
        <Text style={styles.qrHint}>Código de asistencia</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>ESTUDIANTE</Text>
        <Text style={styles.footerAccent}>GESTIÓN {year}</Text>
      </View>
    </>
  )
}

const CarnetBack = (props: StudentCarnetDocumentProps) => {
  const { student } = props
  const { fullName, course, year } = carnetData(props)
  return (
    <>
      <View style={styles.watermark}>
        <Logo width={56} color={NAVY} opacity={0.06} />
      </View>
      <View style={styles.backHeader}>
        <HeaderArt height={34} />
        <Logo width={20} />
        <View style={{ marginLeft: 6 }}>
          <Text style={styles.backTitle}>IDENTIFICACIÓN INSTITUCIONAL</Text>
          <Text style={styles.backSub}>U.E. CHE GUEVARA · SUCRE</Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.label}>Estudiante</Text>
        <Text style={styles.fullName}>{fullName}</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Cédula de identidad</Text>
            <Text style={styles.value}>{student?.ci || 'S/N'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Código RUDE</Text>
            <Text style={styles.value}>{student?.rudeCode || 'EN TRÁMITE'}</Text>
          </View>
          <View>
            <Text style={styles.label}>Curso</Text>
            <Text style={styles.value}>{course || '—'}</Text>
          </View>
        </View>

        <Text style={styles.rules} hyphenationCallback={(word: string) => [word]}>
          Documento personal e intransferible. Acredita al portador como estudiante regular de la
          institución. En caso de extravío, comunicarse con secretaría académica.
        </Text>

        <View style={styles.signature}>
          <View style={styles.signatureLine} />
          <Text style={styles.signatureLabel}>Sello y firma · Dirección</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>SUCRE · BOLIVIA</Text>
        <Text style={styles.footerAccent}>GESTIÓN {year}</Text>
      </View>
    </>
  )
}

export const StudentCarnetDocument = (props: StudentCarnetDocumentProps) => (
  <Document title={`Carnet ${carnetData(props).fullName}`}>
    <Page size={CARNET_SIZE} style={styles.page}>
      <CarnetFront {...props} />
    </Page>
    <Page size={CARNET_SIZE} style={styles.page}>
      <CarnetBack {...props} />
    </Page>
  </Document>
)

// ── Hoja A4 para imprimir y recortar ──────────────────────
const COLS = 3
/** Carnets por hoja A4 a tamaño real (54 × 86 mm). */
export const CARNETS_PER_SHEET = COLS * 3

const sheet = StyleSheet.create({
  page: { paddingVertical: 42, alignItems: 'center', fontFamily: 'Helvetica' },
  row: { flexDirection: 'row', marginBottom: 8 },
  card: {
    width: CARNET_SIZE[0],
    height: CARNET_SIZE[1],
    marginHorizontal: 4,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  /** Guía de corte. */
  cut: { border: '0.4pt solid #CBD5E1' },
})

const chunk = <T,>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

/**
 * Varios carnets en hojas A4: una hoja de anversos y, detrás, la de reversos con las columnas
 * invertidas, para que coincidan al imprimir a doble cara por el lado largo.
 */
export const StudentCarnetSheetDocument = ({ items }: { items: StudentCarnetDocumentProps[] }) => (
  <Document title={`Carnets - ${items.length} estudiantes`}>
    {chunk(items, CARNETS_PER_SHEET).flatMap((group, i) =>
      (['front', 'back'] as const).map((side) => (
        <Page key={`${i}-${side}`} size="A4" style={sheet.page}>
          {chunk(group, COLS).map((cells, r) => {
            const row = [...cells, ...Array<null>(COLS - cells.length).fill(null)]
            if (side === 'back') row.reverse()
            return (
              <View key={r} style={sheet.row}>
                {row.map((item, k) => (
                  <View key={k} style={item ? [sheet.card, sheet.cut] : sheet.card}>
                    {item && (side === 'front' ? <CarnetFront {...item} /> : <CarnetBack {...item} />)}
                  </View>
                ))}
              </View>
            )
          })}
        </Page>
      )),
    )}
  </Document>
)
export default StudentCarnetDocument
