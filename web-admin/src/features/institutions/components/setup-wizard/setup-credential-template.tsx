import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: {
    backgroundColor: '#FFFFFF',
    padding: 32,
    fontFamily: 'Helvetica',
  },
  container: {
    border: '2pt solid #000060',
    padding: 20,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    justifyContent: 'space-between',
  },

  /* HEADER */
  header: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottom: '2pt solid #000060',
    marginBottom: 12,
  },
  headerLeft: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '70%',
  },
  headerLogo: {
    width: 48,
    height: 48,
    objectFit: 'contain',
  },
  logoFallback: {
    width: 48,
    height: 48,
    backgroundColor: '#000060',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoFallbackText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'extrabold',
    letterSpacing: 1,
  },
  titleBlock: {
    display: 'flex',
    flexDirection: 'column',
  },
  institutionTitle: {
    fontSize: 12,
    fontWeight: 'extrabold',
    color: '#000060',
    letterSpacing: 0.5,
  },
  documentTitle: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#000089',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 2,
  },
  documentSubtitle: {
    fontSize: 6.5,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 1.5,
  },
  headerRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    width: '28%',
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
    fontSize: 6.5,
    fontWeight: 'bold',
    color: '#4B5563',
    textTransform: 'uppercase',
    marginTop: 3,
    letterSpacing: 0.5,
  },
  headerRueText: {
    fontSize: 7.5,
    fontWeight: 'bold',
    color: '#000060',
    marginTop: 1.5,
  },

  /* SECTIONS */
  section: {
    marginBottom: 9,
  },
  sectionHeader: {
    backgroundColor: '#F1F5F9',
    borderLeft: '3pt solid #000060',
    paddingVertical: 2.5,
    paddingHorizontal: 6,
    marginBottom: 5,
  },
  sectionTitle: {
    fontSize: 7.5,
    fontWeight: 'bold',
    color: '#000060',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  grid: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  gridCol2: {
    width: '48.5%',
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
    fontSize: 6.5,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 1,
  },
  value: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#0F172A',
  },

  /* CREDENTIALS BOX */
  credentialsCard: {
    backgroundColor: '#F8FAFC',
    border: '1.5pt solid #CBD5E1',
    padding: 8,
    marginBottom: 5,
  },
  credRow: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  credBadge: {
    backgroundColor: '#000089',
    color: '#FFFFFF',
    fontSize: 6.5,
    fontWeight: 'bold',
    paddingVertical: 2.5,
    paddingHorizontal: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  passwordRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  passwordBox: {
    fontFamily: 'Courier-Bold',
    fontSize: 11,
    color: '#000060',
    backgroundColor: '#FFFFFF',
    border: '1pt solid #000060',
    paddingVertical: 3,
    paddingHorizontal: 10,
    letterSpacing: 1,
  },
  noteBox: {
    backgroundColor: '#EFF6FF',
    borderLeft: '2.5pt solid #000089',
    padding: 5,
    marginTop: 4,
  },
  noteText: {
    fontSize: 6.5,
    color: '#1E3A8A',
    lineHeight: 1.25,
  },
  // react-pdf no admite <strong>: el texto en negrita es un <Text> anidado.
  noteStrong: {
    fontFamily: 'Helvetica-Bold',
  },

  /* SIGNATURES */
  signaturesSection: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 6,
  },
  signatureBox: {
    width: '40%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  signatureLine: {
    width: '100%',
    borderTop: '1pt solid #64748B',
    marginBottom: 3,
  },
  signatureLabel: {
    fontSize: 7,
    fontWeight: 'bold',
    color: '#1E293B',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  signatureSub: {
    fontSize: 6,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 1,
  },

  /* FOOTER */
  footer: {
    borderTop: '1pt solid #E2E8F0',
    paddingTop: 5,
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLeft: {
    width: '60%',
    fontSize: 6,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  footerRight: {
    width: '40%',
    textAlign: 'right',
    fontSize: 6,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

export interface SetupCredentialData {
  institutionName: string;
  rueCode: string;
  dependencyType: string;
  department: string;
  municipality: string;
  district: string;
  address: string;
  levels: string[];
  shifts: string[];
  schedulingMode: string;
  lateToleranceMinutes: number;
  absentToleranceMinutes: number;
  fullName: string;
  ci?: string;
  phone?: string;
  email: string;
  passwordRaw: string;
  issuedAt: string;
  logoUrl?: string;
}

export const SetupCredentialTemplate = ({ data }: { data: SetupCredentialData }) => {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.container}>
          {/* HEADER INSTITUCIONAL */}
          <View>
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                {data.logoUrl ? (
                  <Image src={data.logoUrl} style={styles.headerLogo} />
                ) : (
                  <View style={styles.logoFallback}>
                    <Text style={styles.logoFallbackText}>UECG</Text>
                  </View>
                )}
                <View style={styles.titleBlock}>
                  <Text style={styles.institutionTitle}>
                    {data.institutionName || 'UNIDAD EDUCATIVA COLEGIO CHE GUEVARA'}
                  </Text>
                  <Text style={styles.documentTitle}>
                    Acta de Puesta en Marcha & Credencial Maestra
                  </Text>
                  <Text style={styles.documentSubtitle}>
                    Acreditación Ministerial & Puesta en Marcha Digital &bull; Sucre, Bolivia
                  </Text>
                </View>
              </View>

              <View style={styles.headerRight}>
                <Text style={styles.badgeOfficial}>Documento Oficial</Text>
                <Text style={styles.headerOfficeText}>Despacho de Dirección</Text>
                <Text style={styles.headerRueText}>RUE/SIE: {data.rueCode}</Text>
              </View>
            </View>

            {/* SECCIÓN 1: DATOS INSTITUCIONALES */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>1. Acreditación del Establecimiento Educativo</Text>
              </View>
              <View style={styles.grid}>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Nombre de la Unidad Educativa</Text>
                  <Text style={styles.value}>{data.institutionName}</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Código RUE / SIE Oficial</Text>
                  <Text style={styles.value}>{data.rueCode}</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Dependencia & Régimen</Text>
                  <Text style={styles.value}>{data.dependencyType} (Gratuita)</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Jurisdicción Territorial</Text>
                  <Text style={styles.value}>
                    {data.department} &bull; {data.municipality} ({data.district})
                  </Text>
                </View>
                <View style={styles.gridColFull}>
                  <Text style={styles.label}>Dirección / Ubicación Física</Text>
                  <Text style={styles.value}>{data.address}</Text>
                </View>
              </View>
            </View>

            {/* SECCIÓN 2: DIRECTORA GENERAL TITULAR */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>2. Titular de la Dirección General</Text>
              </View>
              <View style={styles.grid}>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Nombre y Apellidos</Text>
                  <Text style={styles.value}>{data.fullName}</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Cédula de Identidad</Text>
                  <Text style={styles.value}>{data.ci || 'NO ESPECIFICADO'}</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Cargo / Rol en Plataforma</Text>
                  <Text style={styles.value}>DIRECTORA GENERAL (DIRECTOR)</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Teléfono de Contacto</Text>
                  <Text style={styles.value}>{data.phone || 'NO ESPECIFICADO'}</Text>
                </View>
              </View>
            </View>

            {/* SECCIÓN 3: CREDENCIALES MAESTRAS DE ACCESO */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>3. Credenciales Maestras de Acceso</Text>
              </View>
              <View style={styles.credentialsCard}>
                <View style={styles.credRow}>
                  <View>
                    <Text style={styles.label}>Correo Institucional (Usuario de Acceso)</Text>
                    <Text style={styles.value}>{data.email}</Text>
                  </View>
                  <Text style={styles.credBadge}>Acceso Maestro &bull; Rol DIRECTOR</Text>
                </View>

                <View style={{ marginTop: 4 }}>
                  <Text style={styles.label}>Contraseña Maestra Fijada en Primer Arranque</Text>
                  <View style={styles.passwordRow}>
                    <Text style={styles.passwordBox}>{data.passwordRaw}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.noteBox}>
                <Text style={styles.noteText}>
                  &bull; <Text style={styles.noteStrong}>POLÍTICA DE PRIMER ACCESO:</Text> Esta contraseña maestra ha sido configurada directamente por la Directora Titular durante la inicialización. A diferencia de las cuentas docentes o de tutores (que ingresan con claves temporales y cambio obligatorio), la cuenta de Dirección <Text style={styles.noteStrong}>no requiere cambio obligatorio</Text> al iniciar sesión.
                </Text>
                <Text style={[styles.noteText, { marginTop: 2 }]}>
                  &bull; <Text style={styles.noteStrong}>CUSTODIA:</Text> Este documento físico debe permanecer bajo custodia de la Dirección del Establecimiento Educativo.
                </Text>
              </View>
            </View>

            {/* SECCIÓN 4: PARÁMETROS OPERATIVOS */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>4. Parámetros Operativos del Sistema</Text>
              </View>
              <View style={styles.grid}>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Niveles Autorizados</Text>
                  <Text style={styles.value}>{data.levels.join(', ')}</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Turno Habilitado</Text>
                  <Text style={styles.value}>Turno Mañana</Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Modo de Aulas</Text>
                  <Text style={styles.value}>
                    {data.schedulingMode === 'FIXED_BASE' ? 'Aula Fija (Tradicional)' : 'Aulas Dinámicas'}
                  </Text>
                </View>
                <View style={styles.gridCol2}>
                  <Text style={styles.label}>Tolerancias de Asistencia</Text>
                  <Text style={styles.value}>
                    Atraso: {data.lateToleranceMinutes} min &bull; Falta: {data.absentToleranceMinutes} min
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* FIRMAS Y PIE */}
          <View>
            <View style={styles.signaturesSection}>
              <View style={styles.signatureBox}>
                <View style={styles.signatureLine} />
                <Text style={styles.signatureLabel}>{data.fullName}</Text>
                <Text style={styles.signatureSub}>Directora Titular U.E.C.G.</Text>
              </View>
              <View style={styles.signatureBox}>
                <View style={styles.signatureLine} />
                <Text style={styles.signatureLabel}>Sello Oficial del Establecimiento</Text>
                <Text style={styles.signatureSub}>Unidad Educativa Colegio Che Guevara</Text>
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerLeft}>
                Emisión Oficial: {data.issuedAt} &bull; Plataforma Digital UECG
              </Text>
              <Text style={styles.footerRight}>
                Ley N° 070 Avelino Siñani - Elizardo Pérez
              </Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
};
