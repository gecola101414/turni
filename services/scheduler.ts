import { Operator, Shift } from '../types';

/**
 * CORE LOGIC: Auto-Assign Operators to Shifts
 * 
 * Rules:
 * 1. Hard Constraint: 12 Hours Rest Rule.
 *    (NewShift.Start - PreviousShift.End) must be >= 12 hours.
 * 2. Optimization: Distribute hours fairly (Primary: Least Total Hours).
 * 3. Availability: Must be 'available'.
 * 4. No Overlap: Cannot be in two places at once.
 */

// Helper to calculate hours dynamically
const calculateCurrentLoad = (opId: string, allShifts: Shift[]): number => {
  let totalHours = 0;
  allShifts.forEach(shift => {
    if (shift.assignedOperatorIds.includes(opId)) {
       const start = new Date(shift.startTime).getTime();
       const end = new Date(shift.endTime).getTime();
       totalHours += (end - start) / (1000 * 60 * 60);
    }
  });
  return totalHours;
};

export const runAutoAssignment = (
  allShifts: Shift[],
  allOperators: Operator[]
): { updatedShifts: Shift[]; updatedOperators: Operator[]; assignmentsMade: number } => {
  
  // 1. Deep copy to avoid mutating state directly during calculation
  let shifts = JSON.parse(JSON.stringify(allShifts)) as Shift[];
  let operators = JSON.parse(JSON.stringify(allOperators)) as Operator[];
  let assignmentsMade = 0;

  // 1b. Initialize correct totalHours for all operators based on current schedule
  // This ensures fairness is based on REAL data, not a potentially stale counter.
  operators.forEach(op => {
    op.totalHours = calculateCurrentLoad(op.id, shifts);
  });

  // 2. Sort shifts chronologically. We must fill earliest shifts first to correctly calculate rest times.
  shifts.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  // 3. Helper to get operator's assigned shifts so far (including pre-existing ones)
  const getOperatorHistory = (opId: string, currentShifts: Shift[]) => {
    return currentShifts.filter(s => s.assignedOperatorIds.includes(opId));
  };

  // 4. Iterate through shifts
  for (const shift of shifts) {
    const slotsNeeded = shift.requiredStaff - shift.assignedOperatorIds.length;
    if (slotsNeeded <= 0) continue;

    const shiftStart = new Date(shift.startTime).getTime();
    const shiftEnd = new Date(shift.endTime).getTime();
    const shiftDurationHours = (shiftEnd - shiftStart) / (1000 * 60 * 60);

    // Filter Candidates
    const candidates = operators.filter(op => {
      // Rule A: Is Active/Available?
      if (!op.available) return false;

      // Rule B: Already assigned to this shift?
      if (shift.assignedOperatorIds.includes(op.id)) return false;

      // Rule C: Overlap check
      // Find if they are working another shift that overlaps with this one
      const history = getOperatorHistory(op.id, shifts);
      const hasOverlap = history.some(s => {
        const sStart = new Date(s.startTime).getTime();
        const sEnd = new Date(s.endTime).getTime();
        return (shiftStart < sEnd && shiftEnd > sStart); // Standard overlap formula
      });
      if (hasOverlap) return false;

      // Rule D: THE 12-HOUR REST RULE (CRITICAL)
      // Check all other shifts this operator is assigned to.
      // If there is a shift that ends within 12 hours BEFORE this shift starts.
      // OR if there is a shift that starts within 12 hours AFTER this shift ends.
      const violatesRest = history.some(s => {
        const sStart = new Date(s.startTime).getTime();
        const sEnd = new Date(s.endTime).getTime();
        
        // Scenario 1: Previous shift vs This shift
        if (sEnd <= shiftStart) {
          const hoursDiff = (shiftStart - sEnd) / (1000 * 60 * 60);
          if (hoursDiff < 12) return true;
        }

        // Scenario 2: This shift vs Future shift (if we are re-running logic on middle of schedule)
        if (shiftEnd <= sStart) {
          const hoursDiff = (sStart - shiftEnd) / (1000 * 60 * 60);
          if (hoursDiff < 12) return true;
        }

        return false;
      });

      if (violatesRest) return false;

      return true;
    });

    // Rule E: OPTIMIZATION - Fairness
    // Sort candidates by total hours accumulated so far (Ascending)
    candidates.sort((a, b) => a.totalHours - b.totalHours);

    // Assign up to slotsNeeded
    for (let i = 0; i < slotsNeeded; i++) {
      if (candidates[i]) {
        const selectedOp = candidates[i];
        
        // Update Shift
        shift.assignedOperatorIds.push(selectedOp.id);
        
        // Update Operator Stats (for the NEXT iteration of the loop)
        selectedOp.totalHours += shiftDurationHours;
        
        assignmentsMade++;
      }
    }
  }

  return { updatedShifts: shifts, updatedOperators: operators, assignmentsMade };
};