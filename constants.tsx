
import { Location, Operator, Shift } from './types';
import { User, MapPin, Calendar, Activity, ShieldAlert } from 'lucide-react';

export const ROLES = ['Responsabile', 'Operatore A', 'Operatore B', 'Logistica'];
export const ABSENCE_REASONS = ['Ferie', 'Malattia', 'Permesso', 'Riposo Medico', 'Altro'];

export const ABSENCE_META: Record<string, { code: string, hex: string, twBorder: string, twBg: string, twText: string }> = {
  'Ferie': { 
      code: 'FE', 
      hex: '#10b981',
      twBorder: 'border-emerald-500', 
      twBg: 'bg-emerald-50', 
      twText: 'text-emerald-700' 
  },
  'Malattia': { 
      code: 'MA', 
      hex: '#ef4444',
      twBorder: 'border-red-500', 
      twBg: 'bg-red-50', 
      twText: 'text-red-700' 
  },
  'Permesso': { 
      code: 'PE', 
      hex: '#8b5cf6',
      twBorder: 'border-violet-500', 
      twBg: 'bg-violet-50', 
      twText: 'text-violet-700' 
  },
  'Riposo Medico': { 
      code: 'RM', 
      hex: '#f59e0b',
      twBorder: 'border-amber-500', 
      twBg: 'bg-amber-50', 
      twText: 'text-amber-700' 
  },
  'Altro': { 
      code: 'NA', 
      hex: '#64748b',
      twBorder: 'border-slate-500', 
      twBg: 'bg-slate-50', 
      twText: 'text-slate-700' 
  }
};

export const ITALIAN_HOLIDAYS = [
  '01-01', '06-01', '25-04', '01-05', '02-06', '15-08', '01-11', '08-12', '25-12', '26-12',
];

export const getDayType = (dateStr: string): 'feriale' | 'sabato' | 'festivo' => {
    const date = new Date(`${dateStr}T00:00:00`); 
    const dayOfWeek = date.getDay();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const holidayKey = `${day}-${month}`;

    if (dayOfWeek === 0 || ITALIAN_HOLIDAYS.includes(holidayKey)) return 'festivo';
    if (dayOfWeek === 6) return 'sabato';
    return 'feriale';
};

export const isHolidayOrWeekend = (dateStr: string): boolean => {
    const type = getDayType(dateStr);
    return type === 'festivo' || type === 'sabato';
};

export const INITIAL_LOCATIONS: Location[] = [
  { id: 'L1', name: 'Sede Centrale', address: 'Via Roma, 1', capacity: 5, active: true },
  { id: 'L2', name: 'Punto Operativo Alpha', address: 'Via Milano, 100', capacity: 8, active: true },
  { id: 'L3', name: 'Area Logistica', address: 'Zona Industriale Sud', capacity: 3, active: true },
  { id: 'L4', name: 'Presidio Esterno', address: 'Piazza della Libertà', capacity: 4, active: true },
];

export const INITIAL_OPERATORS: Operator[] = [
  { id: 'O1', firstName: 'Mario', lastName: 'Rossi', role: 'Responsabile', totalHours: 0, available: true, email: 'm.rossi@aziendasmart.it', unavailability: [] },
  { id: 'O2', firstName: 'Luigi', lastName: 'Verdi', role: 'Operatore A', totalHours: 0, available: true, email: 'l.verdi@aziendasmart.it', unavailability: [] },
  { id: 'O3', firstName: 'Giulia', lastName: 'Bianchi', role: 'Operatore B', totalHours: 0, available: true, email: 'g.bianchi@aziendasmart.it', unavailability: [] },
  { id: 'O4', firstName: 'Anna', lastName: 'Neri', role: 'Responsabile', totalHours: 0, available: true, email: 'a.neri@aziendasmart.it', unavailability: [] },
];

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const dateStr = tomorrow.toISOString().split('T')[0];

export const INITIAL_SHIFTS: Shift[] = [
  {
    id: 'S1',
    locationId: 'L1',
    date: dateStr,
    startTime: new Date(tomorrow.setHours(8, 0, 0, 0)).toISOString(),
    endTime: new Date(tomorrow.setHours(16, 0, 0, 0)).toISOString(),
    requiredStaff: 3,
    assignedOperatorIds: [],
    groupName: 'Squadra A'
  }
];
