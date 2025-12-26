
import React, { useState, useRef } from 'react';
import { useStore } from '../App';
import { Plus, Wand2, Calendar as CalendarIcon, Clock, Trash2, X, ChevronLeft, ChevronRight, LayoutList, Edit, MapPin, User, Check, AlertCircle, AlertTriangle, Users, CheckCircle, Ban, GripHorizontal, Copy, ArrowRightLeft, Lock, Siren } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Shift } from '../types';
import { runAutoAssignment } from '../services/scheduler';
import { ITALIAN_HOLIDAYS, ABSENCE_META } from '../constants';

export const Shifts = () => {
  const { shifts, locations, operators, addShift, updateShift, setOperators, setShifts, removeShift } = useStore();
  
  // View State
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');
  const [currentDate, setCurrentDate] = useState(new Date());

  // Tooltip State
  const [hoveredShiftInfo, setHoveredShiftInfo] = useState<{ shift: Shift, x: number, y: number } | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [autoAssignMsg, setAutoAssignMsg] = useState<{msg: string, type: 'success' | 'error' | 'warning'} | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    startTime: '08:00',
    endTime: '16:00',
    requiredStaff: 3,
    locationId: '',
    assignedOperatorIds: [] as string[],
    groupName: ''
  });

  // --- HELPER: Get Absence Conflict ---
  const getAbsenceConflict = (opId: string, dateStr: string) => {
      const op = operators.find(o => o.id === opId);
      if (op && op.unavailability && op.unavailability.length > 0) {
          return op.unavailability.find(u => dateStr >= u.startDate && dateStr <= u.endDate);
      }
      return null;
  };

  // --- SINGLE SHIFT AI FILL ---
  const handleSingleShiftAutoFill = () => {
      // 1. Calculate how many needed
      const needed = formData.requiredStaff - formData.assignedOperatorIds.length;
      if (needed <= 0) {
          setModalError("Il turno è già al completo o in esubero.");
          setTimeout(() => setModalError(null), 3000);
          return;
      }

      // 2. Filter candidates
      const candidates = operators.filter(op => {
          if (formData.assignedOperatorIds.includes(op.id)) return false; // Already in
          if (!op.available) return false;

          const status = checkOperatorStatus(op.id, formData.startTime, formData.endTime, formData.date);
          return status === 'available'; // Only pick strictly available ones
      });

      if (candidates.length === 0) {
          setModalError("Nessun operatore idoneo trovato (tutti occupati o a riposo).");
          setTimeout(() => setModalError(null), 3000);
          return;
      }

      // 3. Sort by totalHours (Fairness) - Calculating real time hours
      const getHours = (opId: string) => {
          let h = 0;
          shifts.forEach(s => {
              if (s.assignedOperatorIds.includes(opId)) {
                   h += (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000;
              }
          });
          return h;
      };

      candidates.sort((a,b) => getHours(a.id) - getHours(b.id));

      // 4. Pick top N
      const toAdd = candidates.slice(0, needed).map(op => op.id);
      
      setFormData(prev => ({
          ...prev,
          assignedOperatorIds: [...prev.assignedOperatorIds, ...toAdd]
      }));

      setModalError(null); // Clear errors
  };

  const openNewShiftModal = (prefillDate?: string, prefillLocationId?: string) => {
    setEditingShiftId(null);
    setModalError(null);
    
    const defaultLocId = prefillLocationId || (locations[0]?.id || '');
    const defaultLoc = locations.find(l => l.id === defaultLocId);
    const defaultCapacity = defaultLoc ? defaultLoc.capacity : 3;

    setFormData({
        date: prefillDate || new Date().toISOString().split('T')[0],
        startTime: '08:00',
        endTime: '16:00',
        requiredStaff: defaultCapacity,
        locationId: defaultLocId,
        assignedOperatorIds: [],
        groupName: ''
    });
    setIsModalOpen(true);
  };

  const openEditShiftModal = (shift: Shift, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingShiftId(shift.id);
    setModalError(null);
    
    const start = new Date(shift.startTime);
    const end = new Date(shift.endTime);
    
    const formatTime = (date: Date) => {
        const h = date.getHours().toString().padStart(2, '0');
        const m = date.getMinutes().toString().padStart(2, '0');
        return `${h}:${m}`;
    };

    // CLEANUP LOGIC: Automatically remove absent operators
    let validOperatorIds = [...shift.assignedOperatorIds];
    const removedOperators: string[] = [];

    validOperatorIds = validOperatorIds.filter(opId => {
        const absence = getAbsenceConflict(opId, shift.date);
        if (absence) {
            const op = operators.find(o => o.id === opId);
            removedOperators.push(`${op?.lastName} (${absence.reason})`);
            return false; // Remove from list
        }
        return true;
    });

    if (removedOperators.length > 0) {
        setModalError(`Rimossi automaticamente per assenza: ${removedOperators.join(', ')}`);
        // Clear warning after 5 seconds
        setTimeout(() => setModalError(null), 5000);
    }

    setFormData({
        date: shift.date,
        startTime: formatTime(start),
        endTime: formatTime(end),
        requiredStaff: shift.requiredStaff,
        locationId: shift.locationId,
        assignedOperatorIds: validOperatorIds,
        groupName: shift.groupName || ''
    });
    setIsModalOpen(true);
  };

  const toggleOperatorAssignment = (opId: string) => {
    const isFull = formData.assignedOperatorIds.length >= formData.requiredStaff;
    
    setFormData(prev => {
        const exists = prev.assignedOperatorIds.includes(opId);
        
        if (!exists && isFull) {
            setModalError("Turno completo. Aumenta 'Richiesti' per aggiungerne altri.");
            setTimeout(() => setModalError(null), 3000);
            return prev;
        }

        if (exists) {
            return { ...prev, assignedOperatorIds: prev.assignedOperatorIds.filter(id => id !== opId) };
        } else {
            // Check constraints before adding
            const status = checkOperatorStatus(opId, prev.startTime, prev.endTime, prev.date);
            if (status !== 'available') {
                let msg = "Op. non disponibile";
                if (status === 'busy_today') msg = "Già in turno";
                if (status === 'rest_violation') msg = "Violazione riposo 12h";
                if (status.startsWith('absent:')) msg = `Assente: ${status.split(':')[1]}`;
                
                setModalError(`${msg}`);
                setTimeout(() => setModalError(null), 3000);
                return prev; // Block assignment
            }
            return { ...prev, assignedOperatorIds: [...prev.assignedOperatorIds, opId] };
        }
    });
  };

  const handleDeleteShift = () => {
      if (editingShiftId) {
          removeShift(editingShiftId);
          setIsModalOpen(false);
      }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.locationId || !formData.date) return;

    const startIso = new Date(`${formData.date}T${formData.startTime}`).toISOString();
    const endIso = new Date(`${formData.date}T${formData.endTime}`).toISOString();

    const shiftData = {
        locationId: formData.locationId,
        date: formData.date,
        startTime: startIso,
        endTime: endIso,
        requiredStaff: formData.requiredStaff,
        assignedOperatorIds: formData.assignedOperatorIds,
        groupName: formData.groupName
    };

    if (editingShiftId) {
        updateShift({ id: editingShiftId, ...shiftData });
    } else {
        addShift({ id: Math.random().toString(36).substr(2, 9), ...shiftData });
    }
    setIsModalOpen(false);
  };

  // --- Drag and Drop Handlers (Shift) ---
  const handleDragStart = (e: React.DragEvent, shift: Shift) => {
    e.dataTransfer.setData('type', 'shift');
    e.dataTransfer.setData('shiftId', shift.id);
    e.dataTransfer.effectAllowed = e.ctrlKey ? 'copy' : 'move';
    setHoveredShiftInfo(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); 
    e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move';
  };

  const handleDrop = (e: React.DragEvent, targetLocationId: string, targetDateStr: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    const type = e.dataTransfer.getData('type');
    
    if (type === 'shift') {
        const shiftId = e.dataTransfer.getData('shiftId');
        const originalShift = shifts.find(s => s.id === shiftId);
        if (!originalShift) return;

        const originalStart = new Date(originalShift.startTime);
        const originalEnd = new Date(originalShift.endTime);
        const durationMs = originalEnd.getTime() - originalStart.getTime();

        const h = originalStart.getHours().toString().padStart(2, '0');
        const m = originalStart.getMinutes().toString().padStart(2, '0');
        const newStart = new Date(`${targetDateStr}T${h}:${m}:00`);
        const newEnd = new Date(newStart.getTime() + durationMs);

        const isCopy = e.ctrlKey || e.metaKey;

        // SMART FILTERING: Keep only valid operators
        let conflictsFound = 0;
        const validOperatorIds = originalShift.assignedOperatorIds.filter(opId => {
             // 1. Check Absence
             const conflict = getAbsenceConflict(opId, targetDateStr);
             if (conflict) {
                 conflictsFound++;
                 return false; 
             }
             
             // 2. Check Overlap (Double Booking)
             const workingToday = shifts.some(existingShift => {
                if (!isCopy && existingShift.id === originalShift.id) return false;
                return existingShift.date === targetDateStr && existingShift.assignedOperatorIds.includes(opId);
            });
            if (workingToday) {
                conflictsFound++;
                return false;
            }

            return true;
        });

        if (conflictsFound > 0) {
            setAutoAssignMsg({ 
                msg: `Attenzione: ${conflictsFound} operatori rimossi per conflitti/assenze.`, 
                type: 'warning' 
            });
            setTimeout(() => setAutoAssignMsg(null), 5000);
        } else if (isCopy) {
            setAutoAssignMsg({ msg: 'Turno copiato con successo.', type: 'success' });
            setTimeout(() => setAutoAssignMsg(null), 3000);
        }

        const newShiftData = {
            locationId: targetLocationId,
            date: targetDateStr,
            startTime: newStart.toISOString(),
            endTime: newEnd.toISOString(),
            requiredStaff: originalShift.requiredStaff,
            assignedOperatorIds: validOperatorIds, // Use filtered list
            groupName: originalShift.groupName
        };

        if (isCopy) {
            addShift({ ...newShiftData, id: Math.random().toString(36).substr(2, 9) });
        } else {
            updateShift({ ...originalShift, ...newShiftData });
        }
    }
  };

  // --- Drag and Drop Handlers (Bulk Column) ---
  const handleDateDragStart = (e: React.DragEvent, dateStr: string) => {
      e.dataTransfer.setData('type', 'date_column');
      e.dataTransfer.setData('sourceDate', dateStr);
      e.dataTransfer.effectAllowed = e.ctrlKey ? 'copy' : 'move';
      
      const ghost = document.createElement('div');
      ghost.textContent = `Spostando tutto il ${dateStr}`;
      ghost.style.background = 'white';
      ghost.style.padding = '5px';
      ghost.style.border = '1px solid black';
      ghost.style.position = 'absolute'; 
      ghost.style.top = '-1000px';
      document.body.appendChild(ghost);
      e.dataTransfer.setDragImage(ghost, 0, 0);
      setTimeout(() => document.body.removeChild(ghost), 0);
  };

  const handleDateDrop = (e: React.DragEvent, targetDateStr: string) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('type');
      if (type !== 'date_column') return;

      const sourceDateStr = e.dataTransfer.getData('sourceDate');
      if (sourceDateStr === targetDateStr) return;

      const isCopy = e.ctrlKey || e.metaKey;
      const sourceShifts = shifts.filter(s => s.date === sourceDateStr);
      
      if (sourceShifts.length === 0) return;

      let movedCount = 0;
      let totalDroppedOperators = 0;
      const nextShifts = [...shifts];

      sourceShifts.forEach(srcShift => {
           const originalStart = new Date(srcShift.startTime);
           const originalEnd = new Date(srcShift.endTime);
           const durationMs = originalEnd.getTime() - originalStart.getTime();
           
           const h = originalStart.getHours().toString().padStart(2, '0');
           const m = originalStart.getMinutes().toString().padStart(2, '0');
           const newStart = new Date(`${targetDateStr}T${h}:${m}:00`);
           const newEnd = new Date(newStart.getTime() + durationMs);

           // SMART FILTERING for Bulk Move
           const validOperatorIds = srcShift.assignedOperatorIds.filter(opId => {
               // 1. ABSENCE CHECK
               if (getAbsenceConflict(opId, targetDateStr)) return false;

               // 2. CONFLICT CHECK (Overlap)
               const hasConflicts = shifts.some(existing => {
                   if (!isCopy && existing.id === srcShift.id) return false;
                   return existing.date === targetDateStr && existing.assignedOperatorIds.includes(opId);
               });
               if (hasConflicts) return false;

               return true;
           });
           
           const dropped = srcShift.assignedOperatorIds.length - validOperatorIds.length;
           totalDroppedOperators += dropped;

           const newShiftData = {
               locationId: srcShift.locationId,
               date: targetDateStr,
               startTime: newStart.toISOString(),
               endTime: newEnd.toISOString(),
               requiredStaff: srcShift.requiredStaff,
               assignedOperatorIds: validOperatorIds, // Use filtered
               groupName: srcShift.groupName
           };

           if (isCopy) {
               nextShifts.push({ id: Math.random().toString(36).substr(2, 9), ...newShiftData });
           } else {
               const idx = nextShifts.findIndex(s => s.id === srcShift.id);
               if (idx !== -1) {
                   nextShifts[idx] = { ...nextShifts[idx], ...newShiftData };
               }
           }
           movedCount++;
      });
      
      setShifts(nextShifts);

      const action = isCopy ? 'Copiati' : 'Spostati';
      if (totalDroppedOperators > 0) {
          setAutoAssignMsg({ msg: `${action} ${movedCount} turni. Rimossi ${totalDroppedOperators} operatori per conflitti.`, type: 'warning' });
      } else {
          setAutoAssignMsg({ msg: `${action} con successo ${movedCount} turni al ${targetDateStr}.`, type: 'success' });
      }
      setTimeout(() => setAutoAssignMsg(null), 4000);
  };


  // --- Helpers for Operator Availability Checking ---
  const checkOperatorStatus = (opId: string, currentStart: string, currentEnd: string, targetDate: string) => {
      // 1. Check Explicit Absence (New Feature)
      const op = operators.find(o => o.id === opId);
      if (op && op.unavailability && op.unavailability.length > 0) {
          const absence = op.unavailability.find(u => {
              return targetDate >= u.startDate && targetDate <= u.endDate;
          });
          if (absence) return `absent:${absence.reason}`;
      }

      // 2. Check Overlap (Busy Today)
      const startMs = new Date(`${targetDate}T${currentStart}`).getTime();
      const endMs = new Date(`${targetDate}T${currentEnd}`).getTime();

      const workingToday = shifts.some(s => {
          if (s.id === editingShiftId) return false;
          if (s.date === targetDate && s.assignedOperatorIds.includes(opId)) return true;
          return false;
      });

      if (workingToday) return 'busy_today';

      // 3. Check 12 Hour Rest
      const violatesRest = shifts.some(s => {
          if (s.id === editingShiftId) return false;
          if (!s.assignedOperatorIds.includes(opId)) return false;

          const sStart = new Date(s.startTime).getTime();
          const sEnd = new Date(s.endTime).getTime();

          if (sEnd <= startMs && (startMs - sEnd) < (12 * 3600 * 1000)) return true;
          if (endMs <= sStart && (sStart - endMs) < (12 * 3600 * 1000)) return true;

          return false;
      });

      if (violatesRest) return 'rest_violation';
      
      return 'available';
  };

  // --- Timeline Helpers ---
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  
  const changeMonth = (offset: number) => {
      const newDate = new Date(currentDate);
      newDate.setMonth(newDate.getMonth() + offset);
      setCurrentDate(newDate);
  };

  const isHoliday = (d: number, m: number) => {
      const key = `${String(d).padStart(2, '0')}-${String(m + 1).padStart(2, '0')}`;
      return ITALIAN_HOLIDAYS.includes(key);
  };

  const renderTimeline = () => {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const daysCount = getDaysInMonth(year, month);
      const days = Array.from({ length: daysCount }, (_, i) => i + 1);

      return (
        <div className="flex flex-col h-[calc(100vh-140px)] border border-slate-200 rounded-xl bg-white overflow-hidden shadow-sm">
            <div className="flex-1 overflow-auto relative custom-scrollbar">
                
                {/* Header Row */}
                <div className="flex min-w-max sticky top-0 z-40 shadow-sm">
                     <div className="w-56 shrink-0 bg-slate-50 border-r border-b border-slate-200 p-2 font-bold text-slate-700 sticky left-0 z-50 flex items-center justify-between text-xs">
                        <span>POSTAZIONI</span>
                        <div className="text-[9px] font-normal text-slate-400 bg-white border px-1 rounded">Compact View</div>
                     </div>

                     {days.map(day => {
                        const dateObj = new Date(year, month, day);
                        const dayOfWeek = dateObj.getDay(); 
                        const isSunday = dayOfWeek === 0;
                        const isSaturday = dayOfWeek === 6;
                        const isFestivo = isHoliday(day, month);
                        const isToday = dateObj.toDateString() === new Date().toDateString();
                        const dayName = dateObj.toLocaleDateString('it-IT', { weekday: 'short' });
                        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

                        const activeLocations = locations.filter(l => l.active);
                        const isDayFullyCovered = activeLocations.length > 0 && activeLocations.every(loc => {
                            const locShifts = shifts.filter(s => s.locationId === loc.id && s.date === dateStr);
                            // Also check if any shift has absence conflict
                            return locShifts.some(s => s.assignedOperatorIds.length >= s.requiredStaff);
                        });

                        let bgClass = 'bg-slate-50';
                        let textClass = 'text-slate-700';
                        
                        if (isFestivo || isSunday) {
                            bgClass = 'bg-red-50';
                            textClass = 'text-red-600';
                        } else if (isSaturday) {
                            bgClass = 'bg-orange-50';
                            textClass = 'text-orange-600';
                        } else if (isToday) {
                            bgClass = 'bg-blue-50';
                            textClass = 'text-blue-700';
                        }

                        return (
                            <div 
                                key={day} 
                                draggable="true"
                                onDragStart={(e) => handleDateDragStart(e, dateStr)}
                                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = e.ctrlKey ? 'copy' : 'move'; }}
                                onDrop={(e) => handleDateDrop(e, dateStr)}
                                className={`w-20 shrink-0 border-r border-b border-slate-200 py-1 px-0.5 text-center flex flex-col justify-between ${bgClass} relative group cursor-grab active:cursor-grabbing hover:brightness-95 transition-all`}
                            >
                                <div className="flex justify-center items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity absolute top-0.5 left-1/2 -translate-x-1/2 bg-black/10 rounded px-1 z-10">
                                    <GripHorizontal size={10} className="text-slate-500" />
                                </div>

                                <div className={`text-[9px] uppercase font-bold ${textClass} mt-1`}>
                                    {dayName}
                                </div>
                                <div className={`text-sm font-bold ${textClass} leading-tight`}>
                                    {day}
                                </div>
                                {isFestivo && <span className="text-[7px] text-red-500 font-bold block -mt-0.5">FEST</span>}
                                
                                <div className="absolute top-1 right-1">
                                    {isDayFullyCovered ? (
                                        <div className="w-2 h-2 rounded-full bg-green-500 border border-green-600 shadow-sm" title="Tutti i siti coperti"></div>
                                    ) : (
                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-300" title="Copertura incompleta"></div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Rows Container */}
                <div className="min-w-max">
                    {locations.map((loc) => (
                        <div key={loc.id} className="flex border-b border-slate-100 group hover:bg-slate-50/50 transition-colors">
                            
                            <div className="w-56 shrink-0 p-2 border-r border-slate-200 bg-white sticky left-0 z-30 flex items-center shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                                <div className="flex items-center gap-2 overflow-hidden">
                                    <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-md shrink-0">
                                        <MapPin size={14} />
                                    </div>
                                    <div className="min-w-0">
                                        <h4 className="font-bold text-slate-800 text-xs leading-tight truncate" title={loc.name}>{loc.name}</h4>
                                        <p className="text-[9px] text-slate-400 mt-0.5 truncate">{loc.address}</p>
                                    </div>
                                </div>
                            </div>

                            {days.map(day => {
                                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                const dateObj = new Date(year, month, day);
                                const dayOfWeek = dateObj.getDay();
                                const isFestivo = isHoliday(day, month) || dayOfWeek === 0;
                                const isSaturday = dayOfWeek === 6;
                                const isToday = dateStr === new Date().toDateString();

                                const dayShifts = shifts.filter(s => s.locationId === loc.id && s.date === dateStr)
                                    .sort((a,b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

                                let bgClass = 'bg-white';
                                if (isFestivo) bgClass = 'bg-red-50/20';
                                else if (isSaturday) bgClass = 'bg-orange-50/20';
                                if (isToday) bgClass = 'bg-blue-50/30';

                                return (
                                    <div 
                                        key={day} 
                                        className={`w-20 shrink-0 border-r border-slate-100 p-0.5 min-h-[60px] relative transition-colors ${bgClass} hover:bg-slate-100/50`}
                                        onClick={() => openNewShiftModal(dateStr, loc.id)}
                                        onDragOver={handleDragOver}
                                        onDrop={(e) => handleDrop(e, loc.id, dateStr)}
                                    >
                                        <div className="h-full w-full flex flex-col gap-0.5">
                                            {dayShifts.map(shift => {
                                                const start = new Date(shift.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
                                                const end = new Date(shift.endTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
                                                
                                                // Check for retroactive absence conflicts
                                                const absentOperatorsInShift = shift.assignedOperatorIds.filter(opId => getAbsenceConflict(opId, dateStr));
                                                const hasAbsenceConflict = absentOperatorsInShift.length > 0;

                                                const isFull = shift.assignedOperatorIds.length >= shift.requiredStaff;
                                                
                                                let cardStyle = "";
                                                if (hasAbsenceConflict) {
                                                    cardStyle = "bg-red-100 border-red-500 text-red-900 ring-2 ring-red-300 animate-pulse";
                                                } else if (isFull) {
                                                    cardStyle = "bg-green-100 border-green-500 text-green-900";
                                                } else {
                                                    cardStyle = "bg-white border-amber-500 text-amber-900 ring-1 ring-amber-100";
                                                }

                                                return (
                                                    <div 
                                                        key={shift.id}
                                                        draggable="true"
                                                        onDragStart={(e) => handleDragStart(e, shift)}
                                                        onClick={(e) => openEditShiftModal(shift, e)}
                                                        onMouseEnter={(e) => setHoveredShiftInfo({ shift, x: e.clientX, y: e.clientY })}
                                                        onMouseMove={(e) => setHoveredShiftInfo(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : null)}
                                                        onMouseLeave={() => setHoveredShiftInfo(null)}
                                                        className={`p-1 rounded-sm border-l-2 shadow-sm cursor-grab active:cursor-grabbing hover:brightness-95 hover:scale-[1.02] transition-all select-none relative flex flex-col justify-between min-h-[28px] overflow-hidden ${cardStyle}`}
                                                    >
                                                        <div className="flex justify-between items-center gap-0.5">
                                                            {hasAbsenceConflict && (
                                                                <Siren size={10} className="text-red-600 shrink-0" />
                                                            )}
                                                            {shift.groupName ? (
                                                                <span className="text-[8px] font-bold leading-none uppercase truncate w-full block">{shift.groupName}</span>
                                                            ) : (
                                                                <span className="text-[7px] font-mono leading-none opacity-80 whitespace-nowrap">{start}-{end}</span>
                                                            )}
                                                        </div>
                                                        
                                                        <div className="flex gap-px mt-0.5 h-1">
                                                            {Array.from({ length: shift.requiredStaff }).map((_, i) => {
                                                                const opId = shift.assignedOperatorIds[i];
                                                                let pillColor = 'bg-black/10'; // Empty
                                                                
                                                                if (opId) {
                                                                     const conflict = getAbsenceConflict(opId, dateStr);
                                                                     if (conflict) {
                                                                         const meta = ABSENCE_META[conflict.reason] || ABSENCE_META['Altro'];
                                                                         // Use specific absence color for the pill
                                                                         pillColor = `${meta.twBg} ${meta.twBorder} border`;
                                                                     } else {
                                                                         // Standard colors
                                                                         pillColor = isFull ? 'bg-green-600' : 'bg-amber-400';
                                                                     }
                                                                }

                                                                return (
                                                                    <div 
                                                                        key={i} 
                                                                        className={`flex-1 rounded-full ${pillColor}`}
                                                                    ></div>
                                                                )
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
      );
  };
  
  const renderTooltip = () => {
      if (!hoveredShiftInfo) return null;
      const { shift, x, y } = hoveredShiftInfo;
      const loc = locations.find(l => l.id === shift.locationId);
      const isFull = shift.assignedOperatorIds.length >= shift.requiredStaff;
      
      const absentConflicts = shift.assignedOperatorIds
        .map(opId => {
            const conflict = getAbsenceConflict(opId, shift.date);
            if (conflict) {
                const op = operators.find(o => o.id === opId);
                const meta = ABSENCE_META[conflict.reason] || ABSENCE_META['Altro'];
                return { name: op?.lastName, reason: conflict.reason, meta };
            }
            return null;
        })
        .filter(Boolean) as {name: string, reason: string, meta: any}[];

      const hasConflicts = absentConflicts.length > 0;

      const screenW = window.innerWidth;
      const screenH = window.innerHeight;
      const tooltipW = 220; 
      
      let left = x + 15;
      let top = y + 15;
      
      if (left + tooltipW > screenW) left = x - tooltipW - 15;
      if (top + 150 > screenH) top = y - 150;

      return (
          <div 
            style={{ top, left }} 
            className="fixed z-[100] bg-white p-2 rounded-lg shadow-xl border border-slate-200 w-[220px] pointer-events-none animate-in fade-in zoom-in-95 duration-100"
          >
              <div className="border-b border-slate-100 pb-1 mb-1">
                  <h4 className="font-bold text-slate-800 text-xs truncate">{loc?.name || 'Unknown Location'}</h4>
                  <div className="text-[10px] text-slate-500 flex justify-between mt-0.5">
                      <span className="font-mono">{new Date(shift.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} - {new Date(shift.endTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                      {hasConflicts ? (
                           <span className="text-red-600 font-bold flex items-center gap-0.5"><AlertTriangle size={8}/> CONFLITTO!</span>
                      ) : isFull ? (
                          <span className="text-green-600 font-bold flex items-center gap-0.5"><CheckCircle size={8}/> Completo</span>
                      ) : (
                          <span className="text-amber-600 font-bold flex items-center gap-0.5"><AlertTriangle size={8}/> Incompleto</span>
                      )}
                  </div>
              </div>
              
              {hasConflicts && (
                  <div className="bg-red-50 border border-red-100 rounded p-1 mb-1">
                      <div className="text-[8px] font-bold text-red-500 uppercase mb-0.5">Conflitti Assenza:</div>
                      {absentConflicts.map((c, i) => (
                          <div key={i} className={`text-[9px] font-bold flex items-center gap-1 ${c.meta.twText}`}>
                              • {c.name}: <span className={`px-1 rounded border ${c.meta.twBorder} ${c.meta.twBg} text-[8px]`}>{c.reason}</span>
                          </div>
                      ))}
                  </div>
              )}

              <div>
                  <div className="text-[8px] uppercase font-bold text-slate-400 mb-0.5 flex justify-between">
                     <span>Personale ({shift.assignedOperatorIds.length}/{shift.requiredStaff})</span>
                  </div>
                  <div className="space-y-0.5">
                      {shift.assignedOperatorIds.length > 0 ? (
                          shift.assignedOperatorIds.map(opId => {
                              const op = operators.find(o => o.id === opId);
                              const conflict = getAbsenceConflict(opId, shift.date);
                              const meta = conflict ? (ABSENCE_META[conflict.reason] || ABSENCE_META['Altro']) : null;
                              
                              return (
                                  <div key={opId} className={`flex items-center gap-1.5 text-[10px] px-1 py-0.5 rounded border ${meta ? `${meta.twBg} ${meta.twBorder} ${meta.twText}` : 'bg-slate-50 border-slate-100 text-slate-700'}`}>
                                      <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-bold border ${meta ? 'bg-white' : 'bg-indigo-100 text-indigo-700 border-indigo-200'}`}>
                                          {op?.firstName[0]}{op?.lastName[0]}
                                      </div>
                                      <span className="truncate font-medium flex-1">{op?.firstName} {op?.lastName}</span>
                                      {conflict && <Ban size={8} />}
                                  </div>
                              )
                          })
                      ) : (
                          <div className="text-[10px] text-slate-400 italic">Nessun operatore</div>
                      )}
                  </div>
              </div>
          </div>
      );
  };

  return (
    <div className="h-full flex flex-col">
      {/* Compact Header */}
      <div className="flex justify-between items-center mb-2 shrink-0 bg-slate-50/50 p-2 rounded-lg border border-slate-200/50">
        <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <CalendarIcon className="text-blue-600" size={18} />
                Gestione Turni
            </h2>
            <div className="h-4 w-px bg-slate-300 mx-2"></div>
            <div className="flex items-center bg-white rounded-md border border-slate-200 shadow-sm">
                <button onClick={() => changeMonth(-1)} className="p-1 hover:bg-slate-100 text-slate-500 transition-colors"><ChevronLeft size={16}/></button>
                <span className="text-sm font-bold w-32 text-center capitalize text-slate-700">{currentDate.toLocaleString('it-IT', { month: 'long', year: 'numeric' })}</span>
                <button onClick={() => changeMonth(1)} className="p-1 hover:bg-slate-100 text-slate-500 transition-colors"><ChevronRight size={16}/></button>
            </div>
        </div>
      </div>
      
      {autoAssignMsg && (
          <div className={`mb-2 px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs font-medium animate-in slide-in-from-top-2 duration-300 ${autoAssignMsg.type === 'success' ? 'bg-green-100 text-green-800 border border-green-200' : autoAssignMsg.type === 'warning' ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-red-100 text-red-800 border border-red-200'}`}>
              {autoAssignMsg.type === 'success' ? <CheckCircle size={14} /> : autoAssignMsg.type === 'warning' ? <AlertTriangle size={14}/> : <Ban size={14} />}
              {autoAssignMsg.msg}
          </div>
      )}

      {renderTimeline()}
      {renderTooltip()}

      {/* HORIZONTAL LAYOUT MODAL */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingShiftId ? "Modifica Turno" : "Nuovo Turno"}>
        <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-hidden">
          
          {/* TOP STICKY HEADER: Actions & Configuration */}
          <div className="bg-slate-50 border-b border-slate-200 shrink-0 p-4">
             {/* Upper Actions Row (moved from bottom) */}
             <div className="flex justify-between items-center mb-4">
                 <div>
                     {editingShiftId && (
                        <button 
                            type="button"
                            onClick={handleDeleteShift}
                            className="px-3 py-1.5 bg-white border border-red-200 text-red-600 rounded-md hover:bg-red-50 flex items-center gap-2 text-xs font-bold transition-colors"
                        >
                            <Trash2 size={14} /> Elimina Turno
                        </button>
                    )}
                 </div>
                 <div className="flex gap-2">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 font-medium text-sm transition-colors">
                      Annulla
                    </button>
                    <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-bold text-sm shadow-sm transition-colors flex items-center gap-2">
                      <Check size={16} /> Salva Turno
                    </button>
                </div>
             </div>

             {/* Inputs Row */}
             <div className="flex flex-wrap items-end gap-3 p-3 bg-white rounded-lg border border-slate-200 shadow-sm">
                <div className="min-w-[200px] flex-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Postazione</label>
                    <select 
                        className="w-full text-sm font-bold text-slate-800 bg-white border border-slate-300 rounded px-2 py-1.5 focus:ring-1 focus:ring-blue-500 outline-none"
                        value={formData.locationId}
                        onChange={e => {
                            const loc = locations.find(l => l.id === e.target.value);
                            setFormData(prev => ({
                                ...prev, 
                                locationId: e.target.value,
                                requiredStaff: loc ? loc.capacity : 3 
                            }));
                        }}
                    >
                        <option value="" disabled>Seleziona Postazione</option>
                        {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                </div>

                <div className="w-32">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Data</label>
                    <input 
                        type="date" 
                        readOnly
                        className="w-full bg-slate-100 text-sm font-bold text-slate-600 border border-slate-300 rounded px-2 py-1.5 focus:outline-none cursor-not-allowed"
                        value={formData.date}
                    />
                </div>

                <div className="w-24">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Inizio</label>
                    <input 
                        type="time" 
                        className="w-full text-sm font-medium border border-slate-300 rounded px-2 py-1.5 focus:ring-1 focus:ring-blue-500 outline-none"
                        value={formData.startTime}
                        onChange={e => setFormData({...formData, startTime: e.target.value})}
                    />
                </div>

                <div className="w-24">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Fine</label>
                    <input 
                        type="time" 
                        className="w-full text-sm font-medium border border-slate-300 rounded px-2 py-1.5 focus:ring-1 focus:ring-blue-500 outline-none"
                        value={formData.endTime}
                        onChange={e => setFormData({...formData, endTime: e.target.value})}
                    />
                </div>

                <div className="w-20">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Staff</label>
                    <input 
                        type="number" 
                        min="1"
                        className="w-full text-sm font-medium border border-slate-300 rounded px-2 py-1.5 focus:ring-1 focus:ring-blue-500 outline-none"
                        value={formData.requiredStaff}
                        onChange={e => setFormData({...formData, requiredStaff: parseInt(e.target.value)})}
                    />
                </div>

                <div className="flex-1 min-w-[150px]">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Gruppo (Opz)</label>
                    <input 
                        type="text" 
                        placeholder="Es. Squadra A"
                        className="w-full text-sm font-medium border border-slate-300 rounded px-2 py-1.5 focus:ring-1 focus:ring-blue-500 outline-none"
                        value={formData.groupName}
                        onChange={e => setFormData({...formData, groupName: e.target.value})}
                    />
                </div>
             </div>
          </div>

          {/* SCROLLABLE CONTENT: OPERATOR SELECTION GRID */}
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-white">
             <div className="bg-slate-50 px-3 py-2 border border-slate-200 rounded-t-lg flex justify-between items-center sticky top-0 z-10 shadow-sm">
                  <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-700 text-sm">Seleziona Personale</h4>
                      {formData.assignedOperatorIds.length >= formData.requiredStaff ? (
                          <span className="px-2 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold rounded-full border border-green-200 flex items-center gap-1">
                              <CheckCircle size={10} /> COMPLETO
                          </span>
                      ) : (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full border border-amber-200">
                              Mancano {formData.requiredStaff - formData.assignedOperatorIds.length}
                          </span>
                      )}
                  </div>
                  
                  <button
                      type="button"
                      onClick={handleSingleShiftAutoFill}
                      className="text-[10px] bg-violet-100 hover:bg-violet-200 text-violet-700 px-3 py-1 rounded font-bold flex items-center gap-1 transition-colors border border-violet-200"
                  >
                      <Wand2 size={12} /> ✨ Auto-Fill AI
                  </button>
             </div>
             
             {modalError && (
                <div className="px-3 py-2 bg-red-50 text-red-600 text-xs border border-t-0 border-red-100 flex items-center gap-2 animate-in slide-in-from-top-1">
                    <AlertCircle size={14} /> {modalError}
                </div>
             )}

             <div className="p-2 border border-t-0 border-slate-200 rounded-b-lg bg-slate-50/30">
                 <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {operators.map(op => {
                        const isSelected = formData.assignedOperatorIds.includes(op.id);
                        const status = checkOperatorStatus(op.id, formData.startTime, formData.endTime, formData.date);
                        
                        let cardClass = "bg-white hover:border-slate-300";
                        let opacityClass = "opacity-100";
                        let statusIndicator = null;

                        if (formData.assignedOperatorIds.length >= formData.requiredStaff && !isSelected) {
                            opacityClass = "opacity-50";
                            cardClass = "bg-slate-50 border-transparent cursor-not-allowed";
                        } else if (status === 'busy_today') {
                            cardClass = isSelected ? "bg-red-50 border-red-300" : "bg-slate-100 opacity-60 grayscale cursor-not-allowed";
                            statusIndicator = <span className="text-[9px] text-red-500 font-bold ml-auto flex items-center gap-1"><Ban size={10}/></span>;
                        } else if (status === 'rest_violation') {
                            cardClass = isSelected ? "bg-orange-50 border-orange-300" : "bg-white opacity-80 border-orange-200 hover:bg-orange-50 cursor-pointer";
                            statusIndicator = <span className="text-[9px] text-orange-500 font-bold ml-auto flex items-center gap-1"><AlertTriangle size={10}/> Riposo</span>;
                        } else if (status.startsWith('absent:')) {
                            const reason = status.split(':')[1];
                            const meta = ABSENCE_META[reason] || ABSENCE_META['Altro'];
                            
                            // Color code the card based on absence type
                            cardClass = `${meta.twBg} opacity-60 ${meta.twBorder} cursor-not-allowed`;
                            statusIndicator = <span className={`text-[9px] ${meta.twText} font-bold ml-auto flex items-center gap-1 uppercase`}>{reason}</span>;
                        } else if (!op.available) {
                             cardClass = "bg-slate-100 opacity-50 cursor-not-allowed";
                        }

                        if (isSelected) {
                            cardClass = "bg-blue-50 border-blue-500 shadow-sm ring-1 ring-blue-500";
                            opacityClass = "opacity-100";
                        }

                        return (
                            <div 
                                key={op.id}
                                onClick={() => toggleOperatorAssignment(op.id)}
                                className={`flex items-center gap-2 p-2 rounded-lg border transition-all select-none ${cardClass} ${opacityClass}`}
                            >
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 border ${isSelected ? 'bg-blue-500 text-white border-blue-600' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                    {isSelected ? <Check size={12} /> : `${op.firstName[0]}${op.lastName[0]}`}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className={`text-xs font-bold truncate ${isSelected ? 'text-blue-800' : 'text-slate-700'}`}>
                                        {op.lastName} {op.firstName[0]}.
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-[9px] text-slate-400 truncate">{op.role}</span>
                                        {statusIndicator}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                 </div>
             </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
