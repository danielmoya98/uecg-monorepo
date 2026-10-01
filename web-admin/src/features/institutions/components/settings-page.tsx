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

const SETTINGS_TABS = [
  { id: 'identity', label: 'Identidad & Dirección', icon: Building2 },
  { id: 'location', label: 'Ubicación & Contacto', icon: MapPin },
  { id: 'operation', label: 'Operación & Campanario', icon: GraduationCap },
  { id: 'services', label: 'Bóveda RUDE & Asistencia', icon: Sliders },
] as const;

type SettingsTab = (typeof SETTINGS_TABS)[number]['id'];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('identity');

  const {
    currentInstitution,
    isLoading: isInstLoading,
    isSubmitting: isInstSubmitting,
    saveInstitution,
  } = useInstitutionData();

  const {
    settings: campaignSettings,
    isLoading: isCampLoading,
    isSubmitting: isCampSubmitting,
    saveSettings: saveCampaign,
  } = useCampaignSettings();

  const {
    settings: attendanceSettings,
    isLoading: isAttLoading,
    isSubmitting: isAttSubmitting,
    saveSettings: saveAttendance,
  } = useAttendanceSettings();

  if (isInstLoading || isCampLoading || isAttLoading) {
    return <SettingsSkeleton />;
  }

  return (
    <div className="flex flex-col gap-8 w-full pb-20 animate-in fade-in duration-300">
      <SettingsHeader />

      {/* Pestañas de Navegación Suizas */}
      <div className="flex flex-wrap gap-2 border-b border-uecg-line pb-4">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2.5 px-5 py-3 text-[10px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
                isActive
                  ? 'bg-uecg-dark text-white border-uecg-dark shadow-sm'
                  : 'bg-white text-uecg-gray border-uecg-line hover:border-uecg-blue hover:text-uecg-text'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-blue-300' : 'text-uecg-gray'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Contenido de la Pestaña Activa */}
      {activeTab === 'identity' && (
        <InstitutionForm
          initialData={currentInstitution || null}
          isSubmitting={isInstSubmitting}
          onSubmit={saveInstitution}
          activeTab="identity"
        />
      )}

      {activeTab === 'location' && (
        <InstitutionForm
          initialData={currentInstitution || null}
          isSubmitting={isInstSubmitting}
          onSubmit={saveInstitution}
          activeTab="location"
        />
      )}

      {activeTab === 'operation' && (
        <div className="flex flex-col gap-8">
          <InstitutionForm
            initialData={currentInstitution || null}
            isSubmitting={isInstSubmitting}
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
            onSubmit={saveCampaign}
          />
          <AttendanceSettingsPanel
            initialData={attendanceSettings || null}
            isSubmitting={isAttSubmitting}
            onSubmit={saveAttendance}
          />
        </div>
      )}
    </div>
  );
}
