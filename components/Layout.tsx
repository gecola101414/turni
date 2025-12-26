
import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, Map, CalendarClock, Menu, X, Activity, Trash2, HelpCircle, Save, FolderOpen, Loader2, Printer, FileJson, Undo2, Redo2, FilePlus, RefreshCw } from 'lucide-react';
import { useStore } from '../App';
import { Assistant } from './Assistant';

const SidebarItem = ({ to, icon: Icon, label }: { to: string; icon: any; label: string }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 group ${
        isActive
          ? 'bg-indigo-600 text-white shadow-md'
          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
      }`
    }
  >
    {({ isActive }) => (
      <>
        <Icon size={18} className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'} />
        <span className="font-medium text-sm">{label}</span>
      </>
    )}
  </NavLink>
);

const BrandLogo = () => (
  <div className="relative w-full h-full flex items-center justify-center">
    <RefreshCw className="text-white w-full h-full animate-[spin_10s_linear_infinite]" />
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="w-4 h-4 bg-white rounded-sm rotate-45 shadow-sm"></div>
    </div>
  </div>
);

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isDragOverTrash, setIsDragOverTrash] = useState(false);
  const { removeShift, shifts, setShifts, saveFileAs, openFile, currentFileName, isSaving, lastSaved, undo, redo, canUndo, canRedo, resetShifts } = useStore();

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setIsDragOverTrash(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverTrash(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverTrash(false);
    
    const type = e.dataTransfer.getData('type');
    
    if (type === 'shift') {
      const shiftId = e.dataTransfer.getData('shiftId');
      if (shiftId) {
        if (window.confirm("Sei sicuro di voler eliminare questo turno?")) {
           removeShift(shiftId);
        }
      }
    } else if (type === 'date_column') {
      const sourceDate = e.dataTransfer.getData('sourceDate');
      if (sourceDate) {
        if (window.confirm(`ATTENZIONE: Stai per eliminare TUTTI i turni del giorno ${sourceDate}.\nQuesta azione è irreversibile (se non usi Annulla).\nProcedere?`)) {
            const newShifts = shifts.filter(s => s.date !== sourceDate);
            setShifts(newShifts);
        }
      }
    }
  };

  const handleNewPlan = () => {
      if (confirm("ATTENZIONE:\n\nVuoi creare un NUOVO PIANO TURNI?\n\n- Questo cancellerà tutti i turni attuali.\n- Gli Operatori e le Postazioni verranno MANTENUTI.\n- Potrai salvare il nuovo piano in un nuovo file.")) {
          resetShifts();
      }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Mobile Menu Button */}
      <div className="lg:hidden fixed top-3 left-3 z-50 no-print">
        <button onClick={() => setIsOpen(!isOpen)} className="p-2 bg-slate-900 text-white rounded-md shadow-lg">
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 transform transition-transform duration-300 ease-in-out flex flex-col no-print ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center gap-3 p-5 border-b border-slate-800/50 bg-slate-950/30">
          <div className="w-10 h-10 flex items-center justify-center">
            <BrandLogo />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight tracking-tight text-white uppercase italic">TurnoSmart</h1>
            <p className="text-[10px] text-indigo-400 font-bold tracking-widest">VERSION 3.0</p>
          </div>
        </div>

        <nav className="p-3 space-y-1 mt-2 flex-1 overflow-y-auto">
          <p className="px-4 py-2 text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">Menu principale</p>
          <SidebarItem to="/" icon={LayoutDashboard} label="Dashboard" />
          <SidebarItem to="/shifts" icon={CalendarClock} label="Gestore Turni" />
          <SidebarItem to="/operators" icon={Users} label="Personale" />
          <SidebarItem to="/locations" icon={Map} label="Siti Operativi" />
          <SidebarItem to="/export" icon={Printer} label="Report & Stampe" />
          
          <div className="mt-4 pt-4 border-t border-slate-800">
             <SidebarItem to="/help" icon={HelpCircle} label="Manuale d'uso" />
          </div>
        </nav>

        {/* Trash Bin Zone */}
        <div 
           className={`mx-3 mb-2 p-4 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 transition-all duration-300
              ${isDragOverTrash 
                ? 'border-red-500 bg-red-500/10 text-red-400 scale-105 shadow-inner' 
                : 'border-slate-800 bg-slate-950/30 text-slate-500 hover:border-slate-600 hover:text-slate-400'}
           `}
           onDragOver={handleDragOver}
           onDragLeave={handleDragLeave}
           onDrop={handleDrop}
        >
            <Trash2 size={24} className={isDragOverTrash ? 'animate-bounce' : ''} />
            <span className="text-xs font-medium text-center leading-tight">
               Cestino rapido
            </span>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-950/30">
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 mb-1 justify-between">
                     <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${isSaving ? 'bg-amber-500 animate-pulse' : 'bg-green-500'} shadow-[0_0_8px_rgba(34,197,94,0.5)]`}></div>
                        <span className="text-xs font-medium text-slate-400">System Ready</span>
                     </div>
                </div>
                <div className="text-[10px] text-slate-600 text-center mt-1">
                   © 2025 ShiftHub Enterprise
                </div>
            </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-20 no-print shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div className="flex items-center gap-2 text-slate-800">
               <Activity size={18} className="text-indigo-600" />
               <h2 className="text-sm font-bold uppercase tracking-wide">Pannello di Controllo</h2>
            </div>
            
            <div className="flex items-center gap-4">
                <div className="hidden md:flex items-center gap-1">
                     <button 
                        disabled={!canUndo}
                        onClick={undo}
                        className={`p-1.5 rounded-md transition-colors ${canUndo ? 'text-slate-600 hover:bg-slate-100 hover:text-indigo-600' : 'text-slate-300'}`}
                        title="Annulla"
                     >
                         <Undo2 size={18} />
                     </button>
                     <button 
                        disabled={!canRedo}
                        onClick={redo}
                        className={`p-1.5 rounded-md transition-colors ${canRedo ? 'text-slate-600 hover:bg-slate-100 hover:text-indigo-600' : 'text-slate-300'}`}
                        title="Ripristina"
                     >
                         <Redo2 size={18} />
                     </button>
                </div>

                <div className="h-6 w-px bg-slate-200 hidden md:block"></div>

                <div className="hidden md:flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2 px-3 border-r border-slate-200 mr-1">
                         {currentFileName ? (
                            <span className="text-xs font-mono font-medium text-slate-700 truncate max-w-[120px]">{currentFileName}</span>
                         ) : (
                             <span className="text-xs font-medium text-amber-700">Archivio Locale</span>
                         )}
                    </div>
                    
                    <button onClick={handleNewPlan} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-md transition-all">
                        <FilePlus size={16} />
                    </button>
                    <button onClick={openFile} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-md transition-all">
                        <FolderOpen size={16} />
                    </button>
                    <button onClick={saveFileAs} className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-md transition-all">
                        <Save size={16} />
                    </button>
                </div>
            </div>
        </header>
        <div className="flex-1 overflow-auto p-4 lg:p-6 bg-slate-50/50">
          {children}
        </div>
        <Assistant />
      </main>
    </div>
  );
};
