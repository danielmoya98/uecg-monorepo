export type InstitutionDepartment =
  | 'CHUQUISACA'
  | 'LA_PAZ'
  | 'COCHABAMBA'
  | 'SANTA_CRUZ'
  | 'POTOSI'
  | 'ORURO'
  | 'TARIJA'
  | 'BENI'
  | 'PANDO';

export interface InstitutionDirector {
  id: string;
  fullName: string;
  email: string;
  ci?: string;
}

export interface InstitutionPayload {
  rueCode: string;
  name: string;
  dependencyType: 'FISCAL' | 'PRIVADA' | 'CONVENIO';
  department: InstitutionDepartment;
  municipality: string;
  district: string;
  address: string;
  phone?: string;
  email?: string;
  foundedYear?: number | null;
  shifts: string[];
  levels: string[];
  schedulingMode: 'FIXED_BASE' | 'DYNAMIC';
  directorId?: string | null;
  motto?: string | null;
}

export interface Institution extends InstitutionPayload {
  id: string;
  director?: InstitutionDirector | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CampaignSettingsPayload {
  enableDigitalRudeUpdates: boolean;
  maxRudeUpdatesPerYear: number;
  activeNotificationChannels: string[];
}

export interface DailyDigestSettings {
  enabled: boolean;
  /** «14:30», hora de Bolivia. */
  time: string;
  /** El texto que se enviaría ahora; `null` si hoy no hay clases. */
  preview: { title: string; message: string } | null;
  noClasses: string | null;
}

/** Recordatorio del día anterior a cada evento del calendario. */
export interface EventReminderSettings {
  enabled: boolean;
  time: string;
  /** Lo que se avisaría hoy sobre mañana; `null` si mañana no hay nada. */
  preview: { title: string; message: string } | null;
}

/** Resumen semanal para tutores. */
export interface WeeklyDigestSettings {
  enabled: boolean;
  /** 5 viernes, 6 sábado, 0 domingo. */
  weekday: number;
  time: string;
  /** Cuentas de tutores que lo reciben y las que lo apagaron en la app. */
  recipients: number;
  optedOut: number;
}

export interface AttendanceSettingsPayload {
  enableQrAttendance: boolean;
  enableBiometricAttendance: boolean;
  lateToleranceMinutes: number;
  absentToleranceMinutes: number;
  notificationFrequency: string;
}
