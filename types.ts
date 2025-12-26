

// Fix: Included Italian roles found in constants.tsx and used in the UI
export type Role = 'Doctor' | 'Nurse' | 'BLSD Rescuer' | 'Logistics' | 'Responsabile' | 'Operatore A' | 'Operatore B' | 'Logistica';

export interface Unavailability {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  reason: string;    // 'Ferie', 'Malattia', 'Permesso', 'Altro'
}

export interface Location {
  id: string;
  name: string;
  address: string;
  capacity: number;
  active: boolean;
}

export interface Operator {
  id: string;
  firstName: string;
  lastName: string;
  role: Role;
  totalHours: number;
  available: boolean; // General toggle (Active/Inactive)
  email: string;
  unavailability: Unavailability[]; // List of specific absent periods
}

export interface Shift {
  id: string;
  locationId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // ISO String
  endTime: string; // ISO String
  requiredStaff: number;
  assignedOperatorIds: string[];
  groupName?: string; // Optional name for the team/squad assigned
}

export interface GlobalState {
  locations: Location[];
  operators: Operator[];
  shifts: Shift[];
}

export type AssignmentResult = {
  success: boolean;
  message: string;
  assignmentsMade: number;
};

// Interface for the backup file structure
export interface BackupData {
  version: string;
  timestamp: string;
  locations: Location[];
  operators: Operator[];
  shifts: Shift[];
}

// Context actions interface extension
export interface AppState extends GlobalState {
  addLocation: (loc: Location) => void;
  removeLocation: (id: string) => void;
  updateLocation: (loc: Location) => void;
  addOperator: (op: Operator) => void;
  removeOperator: (id: string) => void;
  
  // Absence Management
  addOperatorAbsence: (opId: string, absence: Unavailability) => void;
  removeOperatorAbsence: (opId: string, absenceId: string) => void;

  addShift: (shift: Shift) => void;
  removeShift: (id: string) => void;
  updateShift: (shift: Shift) => void;
  setShifts: (shifts: Shift[]) => void;
  resetShifts: () => void; // New Action: Clear shifts but keep operators
  setOperators: (ops: Operator[]) => void;
  
  // History
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  // Persistence
  importData: (data: BackupData) => void; // Legacy load (drag & drop or simple input)
  exportData: (filename: string) => void; // Legacy download
  
  // File System Access API (Professional)
  saveFileAs: () => Promise<void>;
  openFile: () => Promise<void>;
  currentFileName: string | null;
  isSaving: boolean;
  lastSaved: Date | null;
}