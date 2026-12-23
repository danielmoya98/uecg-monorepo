import { useState } from 'react';
import { Building2, MapPin, GraduationCap, Sliders } from 'lucide-react';
import { ClassPeriodsSettingsPanel } from '@/features/class-periods';
import {
  useInstitutionData,
  useCampaignSettings,
  useAttendanceSettings,
  SettingsHeader,
  SettingsSkeleton,
  InstitutionForm,
  CampaignSettingsPanel,
  AttendanceSettingsPanel,
} from '@/features/institutions';
import { Tabs } from '@/shared/ui'
import { WhatsappTemplatesPanel } from '@/features/whatsapp-messages';
import { DailyDigestPanel } from './daily-digest-panel';
import { WeeklyDigestPanel } from './weekly-digest-panel';
import { EventReminderPanel } from './event-reminder-panel';

const SETTINGS_TABS = [
  { id: 'identity', label: 'Identidad & Dirección', icon: Building2 },
  { id: 'location', label: 'Ubicación & Contacto', icon: MapPin },
  { id: 'operation', label: 'Operación & Campanario', icon: GraduationCap },
  { id: 'services', label: 'Fichas RUDE y asistencia', icon: Sliders },
] as const;

type SettingsTab = (typeof SETTINGS_TABS)[number]['id'];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('identity');

  const {
    currentInstitution,
    isLoading: isInstLoading,
    isSubmitting: isInstSubmitting,
    isSaved: isInstSaved,
    saveInstitution,
  } = useInstitutionData();

  const {
    settings: campaignSettings,
    isLoading: isCampLoading,
    isSubmitting: isCampSubmitting,
    isSaved: isCampSaved,
    saveSettings: saveCampaign,
    saveSwitch: switchCampaign,
  } = useCampaignSettings();

  const {
    settings: attendanceSettings,
    isLoading: isAttLoading,
    isSubmitting: isAttSubmitting,
    isSaved: isAttSaved,
    saveSettings: saveAttendance,
    saveSwitch: switchAttendance,
  } = useAttendanceSettings();

  if (isInstLoading || isCampLoading || isAttLoading) {
    return <SettingsSkeleton />;
  }

  return (
    <div className="flex flex-col gap-8 w-full pb-20 animate-in fade-in duration-300">
      <SettingsHeader section={SETTINGS_TABS.find((t) => t.id === activeTab)?.label} />

      {/* Pestañas de Navegación Suizas */}
      <Tabs
        aria-label="Secciones de configuración"
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        items={SETTINGS_TABS.map((tab) => ({ value: tab.id, label: tab.label, icon: <tab.icon className="w-4 h-4" /> }))}
      />

      {/* Contenido de la Pestaña Activa */}
      {activeTab === 'identity' && (
        <InstitutionForm
          initialData={currentInstitution || null}
          isSubmitting={isInstSubmitting}
          saved={isInstSaved}
          onSubmit={saveInstitution}
          activeTab="identity"
        />
      )}

      {activeTab === 'location' && (
        <InstitutionForm
          initialData={currentInstitution || null}
          isSubmitting={isInstSubmitting}
          saved={isInstSaved}
          onSubmit={saveInstitution}
          activeTab="location"
        />
      )}

      {activeTab === 'operation' && (
        <div className="flex flex-col gap-8">
          <InstitutionForm
            initialData={currentInstitution || null}
            isSubmitting={isInstSubmitting}
          saved={isInstSaved}
            onSubmit={saveInstitution}
            activeTab="operation"
          />
          {currentInstitution?.id && (
            <ClassPeriodsSettingsPanel
              authorizedShifts={currentInstitution.shifts || ['MANANA']}
            />
          )}
        </div>
      )}

      {activeTab === 'services' && currentInstitution?.id && (
        <div className="flex flex-col gap-8">
          <CampaignSettingsPanel
            initialData={campaignSettings || null}
            isSubmitting={isCampSubmitting}
            saved={isCampSaved}
            onSubmit={saveCampaign}
            onSwitch={switchCampaign}
          />
          <AttendanceSettingsPanel
            initialData={attendanceSettings || null}
            isSubmitting={isAttSubmitting}
            saved={isAttSaved}
            onSubmit={saveAttendance}
            onSwitch={switchAttendance}
          />
          <DailyDigestPanel />
          <WeeklyDigestPanel />
          <EventReminderPanel />
          <WhatsappTemplatesPanel />
        </div>
      )}
    </div>
  );
}
