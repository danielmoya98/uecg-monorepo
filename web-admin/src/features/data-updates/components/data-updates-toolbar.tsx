import { useRef } from "react";
import { Search, RefreshCcw, X } from "lucide-react";
import { Button, IconButton, SwissKbd } from '@/shared/ui'
import { useHotkey } from '@/shared/hooks/use-hotkey'

interface DataUpdatesToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onRefresh: () => void;
}

export const DataUpdatesToolbar = ({
  searchTerm,
  onSearchChange,
  onRefresh,
}: DataUpdatesToolbarProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  // F enfoca el buscador de la página (Ctrl+K es el buscador global).
  useHotkey("f", (e) => {
    e.preventDefault();
    inputRef.current?.focus();
  });

  return (
    <div className="flex flex-col md:flex-row gap-0 border border-uecg-line bg-white shadow-sm">
      <div className="relative flex-1 group border-b md:border-b-0 md:border-r border-uecg-line bg-white hover:border-uecg-blue focus-within:border-uecg-blue transition-colors duration-200">
        <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-uecg-gray group-focus-within:text-uecg-blue transition-colors" />
        <input
          ref={inputRef}
          type="text"
          placeholder="BUSCAR SOLICITUD POR NOMBRE O CI..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Buscar solicitud por nombre o documento de identidad"
          className="w-full bg-transparent pl-14 pr-24 py-4 text-uecg-text focus:outline-none uppercase text-caption font-black tracking-wider placeholder:text-uecg-gray/50"
        />

        <div className="absolute right-4 top-1/2 transform -translate-y-1/2 flex items-center gap-2">
          {!searchTerm && (
            <SwissKbd className="opacity-70">F</SwissKbd>
          )}
          {searchTerm && (
            <IconButton label="Limpiar búsqueda" variant="danger" size="xs"
              onClick={() => onSearchChange("")}
            >
              <X className="w-4 h-4" />
            </IconButton>
          )}
        </div>
      </div>

      <Button variant="dark" size="lg"
        onClick={onRefresh}
      >
        <RefreshCcw className="w-4 h-4" /> Refrescar
      </Button>
    </div>
  );
};
export default DataUpdatesToolbar;
