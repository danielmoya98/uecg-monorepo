import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'

const styles = StyleSheet.create({
  page: {
    backgroundColor: '#FFFFFF',
    padding: 32,
    fontFamily: 'Helvetica',
  },
  container: {
    border: '2pt solid #000060',
    padding: 22,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    justifyContent: 'space-between',
  },

  /* HEADER INSTITUCIONAL */
  header: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottom: '2pt solid #000060',
    marginBottom: 14,
  },
  headerLeft: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: '72%',
  },
  logoBox: {
    width: 48,
    height: 48,
    backgroundColor: '#000060',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'extrabold',
    letterSpacing: 1.5,
  },
  titleBlock: {
    display: 'flex',
    flexDirection: 'column',
  },
  institutionTitle: {
    fontSize: 13,
    fontWeight: 'extrabold',
    color: '#000060',
    letterSpacing: 0.5,
  },
  documentTitle: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: '#000089',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 2,
  },
  documentSubtitle: {
    fontSize: 7,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  headerRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    width: '26%',
  },
  badgeOfficial: {
    backgroundColor: '#000060',
    color: '#FFFFFF',
    fontSize: 7,
    fontWeight: 'bold',
    paddingVertical: 3,
    paddingHorizontal: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'center',
  },
  headerOfficeText: {
    fontSize: 7,
    fontWeight: 'bold',
    color: '#475569',
    textTransform: 'uppercase',
    marginTop: 3,
    letterSpacing: 0.5,
  },
  headerRueText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#000060',
    marginTop: 1.5,
  },

  /* SECCIONES Y GRILLAS */
  section: {
    marginBottom: 12,
  },
  sectionHeader: {
    backgroundColor: '#F1F5F9',
    borderLeft: '3pt solid #000060',
    paddingVertical: 3,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#000060',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  grid: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCol2: {
    width: '48%',
    display: 'flex',
    flexDirection: 'column',
    marginBottom: 3,
  },
  gridColFull: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    marginBottom: 3,
  },
  label: {
    fontSize: 7,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 1.5,
  },
  value: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#0F172A',
  },

  /* TARJETA DE CREDENCIALES */
  credentialsCard: {
    backgroundColor: '#F8FAFC',
    border: '1.5pt solid #CBD5E1',
    padding: 10,
    marginBottom: 6,
  },
  credRow: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  credBadge: {
    backgroundColor: '#000089',
    color: '#FFFFFF',
    fontSize: 7,
    fontWeight: 'bold',
    paddingVertical: 3,
    paddingHorizontal: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  passwordRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  passwordBox: {
    fontFamily: 'Courier-Bold',
    fontSize: 12,
    color: '#000060',
    backgroundColor: '#FFFFFF',
    border: '1pt solid #000060',
    paddingVertical: 4,
    paddingHorizontal: 12,
    letterSpacing: 1.5,
  },
  noteBox: {
    backgroundColor: '#EFF6FF',
    borderLeft: '2.5pt solid #000089',
    padding: 6,
    marginTop: 4,
  },
  noteText: {
    fontSize: 6.8,
    color: '#1E3A8A',
    lineHeight: 1.3,
  },

  /* FIRMAS */
  signaturesSection: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 8,
  },
  signatureBox: {
    width: '42%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  signatureLine: {
    width: '100%',
    borderTop: '1pt solid #64748B',
    marginBottom: 4,
  },
  signatureLabel: {
    fontSize: 7.5,
    fontWeight: 'bold',
    color: '#1E293B',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  signatureSub: {
    fontSize: 6.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 1.5,
  },

  /* FOOTER */
  footer: {
    borderTop: '1pt solid #E2E8F0',
    paddingTop: 6,
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLeft: {
    width: '60%',
    fontSize: 6.5,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  footerRight: {
    width: '40%',
    textAlign: 'right',
    fontSize: 6.5,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
})

export interface CredentialTemplateProps {
  mode: string
  fullName: string
  role: string
  generatedEmail: string
  generatedPassword?: string
  ci?: string
  institutionName?: string
  issuedAt?: string
}

/** Credencial de una persona (una hoja). */
const CredentialPage = ({
  mode,
  fullName,
  role,
  generatedEmail,
  generatedPassword,
  ci,
  institutionName = 'UNIDAD EDUCATIVA COLEGIO CHE GUEVARA',
  issuedAt = new Date().toLocaleDateString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }),
}: CredentialTemplateProps) => {
  const isReset = mode === 'reset'

  return (
    <Page size="A4" style={styles.page}>
      <View style={styles.container}>
        {/* CUERPO SUPERIOR */}
        <View>
          {/* CABECERA INSTITUCIONAL */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.logoBox}>
                <Text style={styles.logoText}>UECG</Text>
              </View>
              <View style={styles.titleBlock}>
                <Text style={styles.institutionTitle}>{institutionName}</Text>
                <Text style={styles.documentTitle}>
                  {isReset
                    ? 'Restauración de acceso al sistema'
                    : 'Credencial de acceso al sistema'}
                </Text>
                <Text style={styles.documentSubtitle}>
                  Acreditación Ministerial & Puesta en Marcha Digital • Sucre, Bolivia
                </Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <Text style={styles.headerOfficeText}>Administración / SIE</Text>
              <Text style={styles.headerRueText}>SIE: 80480061</Text>
            </View>
          </View>

          {/* SECCIÓN 1: DATOS DEL TITULAR */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>1. Titular de la Cuenta Institucional</Text>
            </View>
            <View style={styles.grid}>
              <View style={styles.gridCol2}>
                <Text style={styles.label}>Nombre Completo</Text>
                <Text style={styles.value}>{fullName || 'Nombre de Usuario'}</Text>
              </View>
              <View style={styles.gridCol2}>
                <Text style={styles.label}>Rol / Perfil Asignado</Text>
                <Text style={styles.value}>{role}</Text>
              </View>
              <View style={styles.gridCol2}>
                <Text style={styles.label}>Cédula de Identidad</Text>
                <Text style={styles.value}>{ci || 'REGISTRADO EN EXPEDIENTE'}</Text>
              </View>
              <View style={styles.gridCol2}>
                <Text style={styles.label}>Estado de la Cuenta</Text>
                <Text style={styles.value}>HABILITADO (ACTIVO)</Text>
              </View>
            </View>
          </View>

          {/* SECCIÓN 2: CREDENCIALES DE ACCESO */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>2. Credenciales Maestras de Autenticación</Text>
            </View>
            <View style={styles.credentialsCard}>
              <View style={styles.credRow}>
                <View>
                  <Text style={styles.label}>Correo Institucional (Usuario de Acceso)</Text>
                  <Text style={styles.value}>{generatedEmail || 'usuario@uecg.edu.bo'}</Text>
                </View>
                <Text style={styles.credBadge}>Perfil {role}</Text>
              </View>

              <View style={{ marginTop: 4 }}>
                <Text style={styles.label}>
                  {isReset
                    ? 'Nueva Contraseña Temporal Generada'
                    : 'Contraseña Temporal de Primer Ingreso'}
                </Text>
                <View style={styles.passwordRow}>
                  <Text style={styles.passwordBox}>{generatedPassword || '********'}</Text>
                </View>
              </View>
            </View>

            <View style={styles.noteBox}>
              <Text style={styles.noteText}>
                • <strong>CAMBIO OBLIGATORIO:</strong> Por directriz de seguridad informática institucional, esta contraseña temporal deberá ser cambiada obligatoriamente en el primer inicio de sesión por una clave robusta definida por el usuario.
              </Text>
              <Text style={[styles.noteText, { marginTop: 2 }]}>
                • <strong>CONFIDENCIALIDAD:</strong> Esta credencial es personal e intransferible. El titular es responsable exclusivo de todas las acciones y registros académicos realizados bajo su usuario.
              </Text>
            </View>
          </View>

          {/* SECCIÓN 3: PARÁMETROS DE ACCESO Y SEGURIDAD */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>3. Plataforma y Parámetros Operativos</Text>
            </View>
            <View style={styles.grid}>
              <View style={styles.gridCol2}>
                <Text style={styles.label}>Portal Web Institucional</Text>
                <Text style={styles.value}>https://uecg.edu.bo/login</Text>
              </View>
              <View style={styles.gridCol2}>
                <Text style={styles.label}>Permisos</Text>
                <Text style={styles.value}>Según el rol asignado</Text>
              </View>
              <View style={styles.gridColFull}>
                <Text style={styles.label}>Correo de acceso</Text>
                <Text style={styles.value}>Correo personal registrado por el colegio</Text>
              </View>
            </View>
          </View>
        </View>

        {/* CUERPO INFERIOR: FIRMAS Y PIE */}
        <View>
          <View style={styles.signaturesSection}>
            <View style={styles.signatureBox}>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureLabel}>{fullName}</Text>
              <Text style={styles.signatureSub}>Firma de Recepción del Titular</Text>
            </View>
            <View style={styles.signatureBox}>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureLabel}>Administración / Dirección Central</Text>
              <Text style={styles.signatureSub}>Unidad Educativa Colegio Che Guevara</Text>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerLeft}>
              Generado por el sistema UECG: {issuedAt}
            </Text>
            <Text style={styles.footerRight}>
              Ley N° 070 Avelino Siñani - Elizardo Pérez
            </Text>
          </View>
        </View>
      </View>
    </Page>
  )
}

export const CredentialTemplate = (props: CredentialTemplateProps) => (
  <Document>
    <CredentialPage {...props} />
  </Document>
)

/** Credenciales de varias personas en un solo PDF, una por hoja. */
export const CredentialBatchTemplate = ({ items }: { items: CredentialTemplateProps[] }) => (
  <Document title={`Credenciales - ${items.length} cuentas`}>
    {items.map((item) => (
      <CredentialPage key={item.generatedEmail} {...item} />
    ))}
  </Document>
)
