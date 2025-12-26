

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Operators } from './pages/Operators';
import { Locations } from './pages/Locations';
import { Shifts } from './pages/Shifts';
import { Help } from './pages/Help';
import { Export } from './pages/Export';
import { Location, Operator, Shift, AppState, BackupData, Unavailability } from './types';
import { INITIAL_LOCATIONS, INITIAL_OPERATORS, INITIAL_SHIFTS } from './constants';

const AppContext = createContext<AppState | undefined>(undefined);

export const useStore = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useStore must be used within AppProvider');
  return context;
};

// --- Main App Component ---

const App: React.FC = () => {
  // Initialize state from LocalStorage or Constants
  const [locations, setLocations] = useState<Location[]>(() => {
    const saved = localStorage.getItem('mc_locations');
    return saved ? JSON.parse(saved) : INITIAL_LOCATIONS;
  });

  const [operators, setOperatorsState] = useState<Operator[]>(() => {
    const saved = localStorage.getItem('mc_operators');
    if (saved) {
        // Migration check for older versions without unavailability
        const parsed = JSON.parse(saved);
        return parsed.map((op: any) => ({ ...op, unavailability: op.unavailability || [] }));
    }
    return INITIAL_OPERATORS;
  });

  // Shifts State
  const [shifts, setShiftsState] = useState<Shift[]>(() => {
    const saved = localStorage.getItem('mc_shifts');
    return saved ? JSON.parse(saved) : INITIAL_SHIFTS;
  });

  // History State for Undo/Redo
  const [history, setHistory] = useState<Shift[][]>([shifts]); // Stack of shift states
  const [historyIndex, setHistoryIndex] = useState(0);

  // Persistence State
  const [lastSaved, setLastSaved] = useState<Date | null>(new Date());
  
  // File System Access API State
  const [fileHandle, setFileHandle] = useState<any>(null); // FileSystemFileHandle
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  // Ref to track if initial load is done to prevent auto-save on startup
  const isLoaded = useRef(false);

  // --- LOCAL STORAGE BACKUP (Always active as fallback) ---
  useEffect(() => {
    localStorage.setItem('mc_locations', JSON.stringify(locations));
  }, [locations]);

  useEffect(() => {
    localStorage.setItem('mc_operators', JSON.stringify(operators));
  }, [operators]);
  
  // Shifts persistence handled in update logic

  // --- HELPER: GET DATA OBJECT ---
  const getBackupData = (): BackupData => ({
    version: '1.0',
    timestamp: new Date().toISOString(),
    locations,
    operators,
    shifts
  });

  // --- LEGACY EXPORT (Fallback) ---
  const exportData = (filename: string) => {
    const data = getBackupData();
    const finalName = filename.endsWith('.json') ? filename : `${filename}.json`;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = finalName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- FILE SYSTEM ACCESS API LOGIC ---

  // 1. SAVE AS (Professional -> Fallback to Legacy)
  const saveFileAs = async () => {
    const suggestedName = `Piano_Turni_${new Date().toISOString().split('T')[0]}.json`;

    // Check if browser supports the modern API
    // @ts-ignore
    if (!window.showSaveFilePicker) {
         // Fallback immediately for Firefox/Safari/Mobile
         exportData(suggestedName);
         return;
    }

    try {
      // @ts-ignore
      const handle = await window.showSaveFilePicker({
        suggestedName: suggestedName,
        types: [{
          description: 'JSON File',
          accept: { 'application/json': ['.json'] },
        }],
      });

      setFileHandle(handle);
      setCurrentFileName(handle.name);
      
      // Perform immediate write
      await writeToFile(handle);
      alert("File salvato e collegato. I salvataggi successivi saranno automatici.");
    } catch (err) {
      // User cancelled or error
      if ((err as Error).name !== 'AbortError') {
        console.error('Save As failed:', err);
        // If modern save fails unexpectedly, offer fallback
        if (confirm("Il salvataggio avanzato non è riuscito. Vuoi scaricare il file normalmente?")) {
            exportData(suggestedName);
        }
      }
    }
  };

  // 2. OPEN FILE (Professional -> Fallback Input)
  const openFile = async () => {
    // Check support
    // @ts-ignore
    if (!window.showOpenFilePicker) {
         // Create a hidden input for legacy load
         const input = document.createElement('input');
         input.type = 'file';
         input.accept = '.json';
         input.onchange = (e: any) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const json = JSON.parse(event.target?.result as string);
                    importData(json);
                } catch (error) {
                    alert("Errore nella lettura del file.");
                }
            };
            reader.readAsText(file);
         };
         input.click();
         return;
    }

    try {
      // @ts-ignore
      const [handle] = await window.showOpenFilePicker({
        types: [{
          description: 'JSON File',
          accept: { 'application/json': ['.json'] },
        }],
        multiple: false
      });

      const file = await handle.getFile();
      const contents = await file.text();
      const data = JSON.parse(contents);

      // Load data into state
      importData(data);

      // Set handle for future auto-saves
      setFileHandle(handle);
      setCurrentFileName(handle.name);
      
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
         console.error('Open file failed:', err);
         alert("Impossibile aprire il file.");
      }
    }
  };

  // 3. WRITE TO DISK HELPER
  const writeToFile = async (handle: any) => {
    if (!handle) return;
    setIsSaving(true);
    try {
      const data = getBackupData();
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();
      setLastSaved(new Date());
    } catch (err) {
      console.error('Failed to auto-save:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // 4. AUTO-SAVE EFFECT (Debounced)
  useEffect(() => {
    // Skip first render
    if (!isLoaded.current) {
        isLoaded.current = true;
        return;
    }

    if (!fileHandle) return;

    const timeoutId = setTimeout(() => {
        writeToFile(fileHandle);
    }, 2000); // 2 seconds debounce

    return () => clearTimeout(timeoutId);
  }, [locations, operators, shifts, fileHandle]); // Dependencies: whenever data changes


  // --- History Management Helper ---
  const updateShiftsWithHistory = (newShifts: Shift[]) => {
    const currentHistory = history.slice(0, historyIndex + 1);
    const newHistory = [...currentHistory, newShifts];
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setShiftsState(newShifts);
    localStorage.setItem('mc_shifts', JSON.stringify(newShifts));
  };

  const undo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setShiftsState(history[newIndex]);
      localStorage.setItem('mc_shifts', JSON.stringify(history[newIndex]));
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setShiftsState(history[newIndex]);
      localStorage.setItem('mc_shifts', JSON.stringify(history[newIndex]));
    }
  };

  // Actions
  const addLocation = (loc: Location) => setLocations([...locations, loc]);
  const removeLocation = (id: string) => setLocations(locations.filter(l => l.id !== id));
  const updateLocation = (updatedLoc: Location) => setLocations(locations.map(l => l.id === updatedLoc.id ? updatedLoc : l));

  const addOperator = (op: Operator) => setOperatorsState([...operators, op]);
  const removeOperator = (id: string) => setOperatorsState(operators.filter(o => o.id !== id));

  const addOperatorAbsence = (opId: string, absence: Unavailability) => {
      setOperatorsState(prevOps => prevOps.map(op => {
          if (op.id === opId) {
              return { ...op, unavailability: [...(op.unavailability || []), absence] };
          }
          return op;
      }));
  };

  const removeOperatorAbsence = (opId: string, absenceId: string) => {
      setOperatorsState(prevOps => prevOps.map(op => {
          if (op.id === opId) {
              return { ...op, unavailability: (op.unavailability || []).filter(u => u.id !== absenceId) };
          }
          return op;
      }));
  };

  // Wrapped Shift Actions
  const addShift = (shift: Shift) => updateShiftsWithHistory([...shifts, shift]);
  const removeShift = (id: string) => updateShiftsWithHistory(shifts.filter(s => s.id !== id));
  const updateShift = (updatedShift: Shift) => updateShiftsWithHistory(shifts.map(s => s.id === updatedShift.id ? updatedShift : s));
  const setShifts = (newShifts: Shift[]) => updateShiftsWithHistory(newShifts);
  const resetShifts = () => {
      // Clear shifts but keep operators/locations
      updateShiftsWithHistory([]);
      // Reset file handle to avoid overwriting the old file immediately
      setFileHandle(null);
      setCurrentFileName(null);
  };
  const setOperators = (newOps: Operator[]) => setOperatorsState(newOps);

  const importData = (data: BackupData) => {
    if (data.locations && Array.isArray(data.locations)) setLocations(data.locations);
    if (data.operators && Array.isArray(data.operators)) {
        // Migration during import
        setOperatorsState(data.operators.map(op => ({...op, unavailability: op.unavailability || []})));
    }
    if (data.shifts && Array.isArray(data.shifts)) {
        setShiftsState(data.shifts);
        setHistory([data.shifts]);
        setHistoryIndex(0);
        localStorage.setItem('mc_shifts', JSON.stringify(data.shifts));
    }
    setLastSaved(new Date());
  };

  const value: AppState = {
    locations,
    operators,
    shifts,
    addLocation,
    removeLocation,
    updateLocation,
    addOperator,
    removeOperator,
    addOperatorAbsence,
    removeOperatorAbsence,
    addShift,
    removeShift,
    updateShift,
    setShifts,
    resetShifts,
    setOperators,
    undo,
    redo,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    importData,
    exportData,
    // New API Props
    saveFileAs,
    openFile,
    currentFileName,
    isSaving,
    lastSaved
  };

  return (
    <AppContext.Provider value={value}>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/shifts" element={<Shifts />} />
            <Route path="/operators" element={<Operators />} />
            <Route path="/locations" element={<Locations />} />
            <Route path="/export" element={<Export />} />
            <Route path="/help" element={<Help />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </AppContext.Provider>
  );
};

export default App;