import React, { useState, useRef } from 'react';
import { useStore } from '../App';
import { Plus, Trash2, User, Clock, CalendarDays, Briefcase, Award, CheckCircle2, XCircle, CalendarOff, CalendarX, PlusCircle, Upload } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Operator, Unavailability } from '../types';
import { ROLES, isHolidayOrWeekend, ABSENCE_REASONS } from '../constants';

type TimeFrame = 'week' | 'month' | 'total';

export const Operators = () => {
  const { operators, shifts, addOperator, removeOperator, addOperatorAbsence, removeOperatorAbsence, setOperators } = useStore();
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [absenceModalOpId, setAbsenceModalOpId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [timeFrame, setTimeFrame] = useState<TimeFrame>('week');
  
  // New Operator Form
  const [newOp, setNewOp] = useState<Partial<Operator>>({
    firstName: '',
    lastName: '',
    role: 'Nurse',
    available: true,
    totalHours: 0,
    email: '',
    unavailability: []
  });

  // New Absence Form
  const [newAbsence, setNewAbsence] = useState<{start: string, end: string, reason: string}>({
      start: new Date().toISOString().split('T')[0],
      end: new Date().toISOString().split('T')[0],
      reason: 'Ferie'
  });

  // --- STATS CALCULATION LOGIC ---
  const getOperatorStats = (opId: string) => {
    const now = new Date();
    
    // Determine Start of Week (Monday)
    const startOfWeek = new Date(now);
    const dayOfWeek = startOfWeek.getDay(); // 0 (Sun) - 6 (Sat)
    // If Sunday (0), go back 6 days to Monday. If Monday (1), go back 0.
    const diffToMonday = (dayOfWeek + 6) % 7; 
    startOfWeek.setDate(now.getDate() - diffToMonday);
    startOfWeek.setHours(0,0,0,0);

    // Determine Start of Month
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    startOfMonth.setHours(0,0,0,0);

    let totalHours = 0;
    let ferialiCount = 0;
    let festiviCount = 0;
    const daysWorked = new Set<string>();

    shifts.forEach(shift => {
        if (!shift.assignedOperatorIds.includes(opId)) return;

        const shiftStart = new Date(shift.startTime);
        
        // Time Frame Filter
        if (timeFrame === 'week' && shiftStart.getTime() < startOfWeek.getTime()) return;
        if (timeFrame === 'month' && shiftStart.getTime() < startOfMonth.getTime()) return;
        // 'total' = no filter

        // Calculate Duration
        const duration = (new Date(shift.endTime).getTime() - shiftStart.getTime()) / (1000 * 60 * 60);
        totalHours += duration;

        // Track Unique Days
        daysWorked.add(shift.date);

        // Check Type using the helper (which uses local time safe parsing)
        if (isHolidayOrWeekend(shift.date)) {
            festiviCount++;
        } else {
            ferialiCount++;
        }
    });

    return { totalHours, ferialiCount, festiviCount, daysCount: daysWorked.size };
  };

  const checkCurrentAvailability = (op: Operator) => {
      const today = new Date().toISOString().split('T')[0];
      if (op.unavailability && op.unavailability.length > 0) {
          const currentAbsence = op.unavailability.find(u => {
              return today >= u.startDate && today <= u.endDate;
          });
          if (currentAbsence) return { status: 'absent', reason: currentAbsence.reason };
      }
      return { status: 'present' };
  };

  const handleCreateOperator = (e: React.FormEvent) => {
    e.preventDefault();
    if (newOp.firstName && newOp.lastName && newOp.email) {
      addOperator({
        id: Math.random().toString(36).substr(2, 9),
        firstName: newOp.firstName,
        lastName: newOp.lastName,
        role: newOp.role as any,
        email: newOp.email,
        totalHours: 0,
        available: true,
        unavailability: []
      });
      setIsModalOpen(false);
      setNewOp({ firstName: '', lastName: '', role: 'Nurse', available: true, totalHours: 0, email: '', unavailability: [] });
    }
  };

  const handleAddAbsence = (e: React.FormEvent) => {
      e.preventDefault();
      if(absenceModalOpId && newAbsence.start && newAbsence.end) {
          const absence: Unavailability = {
              id: Math.random().toString(36).substr(2, 9),
              startDate: newAbsence.start,
              endDate: newAbsence.end,
              reason: newAbsence.reason
          };
          addOperatorAbsence(absenceModalOpId, absence);
          setNewAbsence({ ...newAbsence, reason: 'Ferie' }); // Reset reason but keep dates for convenience
      }
  };

  const handleBulkImport = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
          const text = evt.target?.result as string;
          const lines = text.split(/\r?\n/);
          let count = 0;
          
          const newOps: Operator[] = []; // Collect all new operators first

          lines.forEach(line => {
              const parts = line.split(',');
              if (parts.length < 3) return; // Skip empty lines

              // Expected format: Nome, Cognome, Email, Ruolo
              const [firstName, lastName, email, rawRole] = parts.map(s => s.trim());
              
              if (firstName && lastName && email && !firstName.toLowerCase().includes('nome')) { // Skip header
                  let role: any = 'Nurse'; // Default
                  const cleanRole = rawRole ? rawRole.toLowerCase() : '';
                  if (cleanRole.includes('doc') || cleanRole.includes('medico')) role = 'Doctor';
                  if (cleanRole.includes('blsd') || cleanRole.includes('soccorritore')) role = 'BLSD Rescuer';
                  if (cleanRole.includes('logis')) role = 'Logistics';

                  newOps.push({
                      id: Math.random().toString(36).substr(2, 9),
                      firstName,
                      lastName,
                      email,
                      role,
                      totalHours: 0,
                      available: true,
                      unavailability: []
                  });
                  count++;
              }
          });

          if (count > 0) {
              // Batch update: Add all new operators to the existing list at once
              setOperators([...operators, ...newOps]);
              alert(`${count} operatori importati con successo.`);
          } else {
              alert("Nessun operatore valido trovato. Controlla il formato del file CSV (Nome, Cognome, Email, Ruolo).");
          }
      };
      reader.readAsText(file);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectedOpForAbsence = operators.find(o => o.id === absenceModalOpId);

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Personale & Statistiche</h2>
          <p className="text-slate-500">Analisi carichi di lavoro e gestione anagrafica</p>
        </div>
        
        <div className="flex items-center gap-4">
            {/* Time Filter Tabs */}
            <div className="bg-slate-100 p-1 rounded-lg border border-slate-200 flex text-sm font-medium">
                <button 
                    onClick={() => setTimeFrame('week')}
                    className={`px-3 py-1.5 rounded-md transition-all ${timeFrame === 'week' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Settimana
                </button>
                <button 
                    onClick={() => setTimeFrame('month')}
                    className={`px-3 py-1.5 rounded-md transition-all ${timeFrame === 'month' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Mese
                </button>
                <button 
                    onClick={() => setTimeFrame('total')}
                    className={`px-3 py-1.5 rounded-md transition-all ${timeFrame === 'total' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Totale
                </button>
            </div>

            <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".csv"
                onChange={handleBulkImport}
            />
            
            <button 
                onClick={() => fileInputRef.current?.click()}
                className="bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm text-sm font-medium"
                title="CSV: Nome,Cognome,Email,Ruolo"
            >
                <Upload size={16} /> Importa CSV
            </button>

            <button 
                onClick={() => setIsModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm text-sm font-medium"
            >
                <Plus size={16} /> Aggiungi
            </button>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
        <div className="overflow-auto flex-1">
            <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 shadow-sm z-10">
                    <tr className="text-slate-500 text-xs uppercase font-bold tracking-wider border-b border-slate-200">
                        <th className="p-4 font-bold">Operatore</th>
                        <th className="p-4 font-bold">Ruolo</th>
                        <th className="p-4 font-bold text-center">Stato</th>
                        <th className="p-4 font-bold text-center bg-blue-50/50">Ore Totali</th>
                        <th className="p-4 font-bold text-center">Giorni</th>
                        <th className="p-4 font-bold text-center">Turni Feriali</th>
                        <th className="p-4 font-bold text-center">Turni Festivi</th>
                        <th className="p-4 font-bold text-right">Azioni</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                    {operators.map((op) => {
                        const stats = getOperatorStats(op.id);
                        const currentStatus = checkCurrentAvailability(op);
                        
                        return (
                            <tr key={op.id} className="hover:bg-slate-50/80 transition-colors group">
                                <td className="p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold border border-slate-200">
                                            {op.firstName[0]}{op.lastName[0]}
                                        </div>
                                        <div>
                                            <div className="font-semibold text-slate-800 flex items-center gap-2">
                                                {op.firstName} {op.lastName}
                                                {currentStatus.status === 'absent' && (
                                                    <span className="text-[9px] bg-red-100 text-red-600 px-1.5 rounded border border-red-200 font-bold uppercase">
                                                        {currentStatus.reason}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-xs text-slate-400">{op.email}</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="p-4">
                                    <span className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200">
                                        {op.role}
                                    </span>
                                </td>
                                <td className="p-4 text-center">
                                     {op.available ? (
                                        <div className="flex items-center justify-center gap-1.5 text-green-600 bg-green-50 px-2 py-0.5 rounded-full w-max mx-auto border border-green-100">
                                            <CheckCircle2 size={14} /> <span className="text-xs font-medium">Attivo</span>
                                        </div>
                                     ) : (
                                        <div className="flex items-center justify-center gap-1.5 text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full w-max mx-auto border border-slate-200">
                                            <XCircle size={14} /> <span className="text-xs font-medium">Off</span>
                                        </div>
                                     )}
                                </td>
                                <td className="p-4 text-center bg-blue-50/30">
                                    <div className="flex items-center justify-center gap-1 font-bold text-slate-800">
                                        <Clock size={14} className="text-blue-500" />
                                        {stats.totalHours.toFixed(1)}
                                    </div>
                                </td>
                                <td className="p-4 text-center">
                                    <div className="flex items-center justify-center gap-1 text-slate-600 font-medium">
                                        <CalendarDays size={14} className="text-indigo-400" />
                                        {stats.daysCount}
                                    </div>
                                </td>
                                <td className="p-4 text-center">
                                    <div className="flex items-center justify-center gap-1 text-slate-600 font-medium">
                                        <Briefcase size={14} className="text-slate-400" />
                                        {stats.ferialiCount}
                                    </div>
                                </td>
                                <td className="p-4 text-center">
                                    <div className="flex items-center justify-center gap-1 text-slate-600 font-medium">
                                        <Award size={14} className="text-amber-500" />
                                        {stats.festiviCount}
                                    </div>
                                </td>
                                <td className="p-4 text-right">
                                    <div className="flex items-center justify-end gap-1">
                                        <button 
                                            onClick={() => setAbsenceModalOpId(op.id)}
                                            className={`p-2 rounded transition-colors ${op.unavailability?.length ? 'text-amber-500 bg-amber-50 hover:bg-amber-100' : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'}`}
                                            title="Gestisci Assenze"
                                        >
                                            <CalendarOff size={16} />
                                        </button>
                                        <button 
                                            onClick={() => removeOperator(op.id)}
                                            className="text-slate-400 hover:text-red-500 p-2 rounded hover:bg-red-50 transition-colors"
                                            title="Rimuovi Operatore"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            {operators.length === 0 && (
                <div className="text-center py-12 text-slate-400">
                    <User size={48} className="mx-auto mb-3 opacity-20" />
                    <p>Nessun operatore presente nel database.</p>
                </div>
            )}
        </div>
      </div>

      {/* NEW OPERATOR MODAL */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Nuovo Operatore">
        <div className="p-6 overflow-y-auto custom-scrollbar h-full">
            <form onSubmit={handleCreateOperator}>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome</label>
                <input 
                    required
                    type="text" 
                    placeholder="Nome"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={newOp.firstName}
                    onChange={e => setNewOp({...newOp, firstName: e.target.value})}
                />
                </div>
                <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Cognome</label>
                <input 
                    required
                    type="text" 
                    placeholder="Cognome"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={newOp.lastName}
                    onChange={e => setNewOp({...newOp, lastName: e.target.value})}
                />
                </div>
                <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
                <input 
                    required
                    type="email" 
                    placeholder="email@esempio.it"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={newOp.email}
                    onChange={e => setNewOp({...newOp, email: e.target.value})}
                />
                </div>
                <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Ruolo</label>
                <select 
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                    value={newOp.role}
                    onChange={e => setNewOp({...newOp, role: e.target.value as any})}
                >
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                </div>
            </div>
            
            <div className="mt-6 flex justify-end">
                <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2">
                    <Plus size={18} /> Crea Operatore
                </button>
            </div>
            </form>
        </div>
      </Modal>

      {/* ABSENCE MANAGEMENT MODAL */}
      <Modal isOpen={!!absenceModalOpId} onClose={() => setAbsenceModalOpId(null)} title={`Assenze: ${selectedOpForAbsence?.firstName} ${selectedOpForAbsence?.lastName}`}>
          <div className="p-6 overflow-y-auto custom-scrollbar h-full">
            <div className="flex flex-col gap-6">
                
                {/* Form Row */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <PlusCircle size={14} /> Nuova Assenza
                    </h4>
                    <form onSubmit={handleAddAbsence} className="flex flex-wrap items-end gap-3">
                        <div className="w-32">
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Dal</label>
                            <input 
                                type="date" 
                                required
                                className="w-full text-sm p-2 rounded border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={newAbsence.start}
                                onChange={e => setNewAbsence({...newAbsence, start: e.target.value})}
                            />
                        </div>
                        <div className="w-32">
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Al (Compreso)</label>
                            <input 
                                type="date" 
                                required
                                className="w-full text-sm p-2 rounded border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={newAbsence.end}
                                onChange={e => setNewAbsence({...newAbsence, end: e.target.value})}
                            />
                        </div>
                        <div className="w-40">
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Motivo</label>
                            <select 
                                    className="w-full text-sm p-2 rounded border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                    value={newAbsence.reason}
                                    onChange={e => setNewAbsence({...newAbsence, reason: e.target.value})}
                            >
                                {ABSENCE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        </div>
                        <button 
                            type="submit"
                            className="px-4 py-2 bg-slate-800 text-white text-sm font-bold rounded hover:bg-slate-700 transition-colors"
                        >
                            Aggiungi
                        </button>
                    </form>
                </div>

                {/* List */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-xs">
                            <tr>
                                <th className="p-3">Periodo</th>
                                <th className="p-3">Giorni</th>
                                <th className="p-3">Motivo</th>
                                <th className="p-3 text-right">Rimuovi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {selectedOpForAbsence?.unavailability?.sort((a,b) => b.startDate.localeCompare(a.startDate)).map(u => {
                                const start = new Date(u.startDate);
                                const end = new Date(u.endDate);
                                const diffTime = Math.abs(end.getTime() - start.getTime());
                                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; 

                                return (
                                    <tr key={u.id} className="hover:bg-slate-50">
                                        <td className="p-3 font-medium text-slate-700">
                                            {start.toLocaleDateString('it-IT')} <span className="text-slate-400 mx-1">→</span> {end.toLocaleDateString('it-IT')}
                                        </td>
                                        <td className="p-3 text-slate-500">{diffDays} gg</td>
                                        <td className="p-3">
                                            <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold border border-slate-200">
                                                {u.reason}
                                            </span>
                                        </td>
                                        <td className="p-3 text-right">
                                            <button 
                                                onClick={() => {
                                                    if(absenceModalOpId) removeOperatorAbsence(absenceModalOpId, u.id);
                                                }}
                                                className="text-slate-300 hover:text-red-500 transition-colors"
                                            >
                                                <CalendarX size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                )
                            })}
                            {(!selectedOpForAbsence?.unavailability || selectedOpForAbsence.unavailability.length === 0) && (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center text-slate-400 italic">
                                        Nessuna assenza registrata.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
          </div>
      </Modal>
    </div>
  );
};