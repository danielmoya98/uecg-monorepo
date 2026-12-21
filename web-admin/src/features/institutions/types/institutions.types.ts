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

export interface AttendanceSettingsPayload {
  enableQrAttendance: boolean;
  enableBiometricAttendance: boolean;
  lateToleranceMinutes: number;
  absentToleranceMinutes: number;
  notificationFrequency: string;
}
