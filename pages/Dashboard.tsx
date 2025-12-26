import React from 'react';
import { useStore } from '../App';
import { Activity, Users, MapPin, Calendar, AlertTriangle } from 'lucide-react';

const StatCard = ({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: any; color: string }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4">
    <div className={`p-4 rounded-full ${color} text-white`}>
      <Icon size={24} />
    </div>
    <div>
      <p className="text-sm text-slate-500 font-medium">{label}</p>
      <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
    </div>
  </div>
);

export const Dashboard = () => {
  const { shifts, operators, locations } = useStore();

  const totalShifts = shifts.length;
  const filledShifts = shifts.filter(s => s.assignedOperatorIds.length >= s.requiredStaff).length;
  const coveragePercent = totalShifts === 0 ? 0 : Math.round((filledShifts / totalShifts) * 100);
  
  const unfilledSlots = shifts.reduce((acc, s) => acc + (s.requiredStaff - s.assignedOperatorIds.length), 0);
  const activeOperators = operators.filter(o => o.available).length;

  // Calculate Real-Time Hours
  const operatorsWithHours = operators.map(op => {
      let hours = 0;
      shifts.forEach(s => {
          if (s.assignedOperatorIds.includes(op.id)) {
              hours += (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000;
          }
      });
      return { ...op, realHours: hours };
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          label="Copertura Turni" 
          value={`${coveragePercent}%`} 
          icon={Activity} 
          color={coveragePercent === 100 ? 'bg-green-500' : 'bg-blue-500'} 
        />
        <StatCard 
          label="Slot Scoperti" 
          value={unfilledSlots} 
          icon={AlertTriangle} 
          color={unfilledSlots > 0 ? 'bg-amber-500' : 'bg-slate-400'} 
        />
        <StatCard 
          label="Operatori Attivi" 
          value={activeOperators} 
          icon={Users} 
          color="bg-cyan-600" 
        />
        <StatCard 
          label="Siti Operativi" 
          value={locations.filter(l => l.active).length} 
          icon={MapPin} 
          color="bg-indigo-500" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-lg text-slate-800">Urgenze: Turni Scoperti</h3>
            <span className="text-xs font-semibold px-2 py-1 bg-amber-100 text-amber-700 rounded-full">{shifts.filter(s => s.assignedOperatorIds.length < s.requiredStaff).length} Pendenti</span>
          </div>
          
          <div className="space-y-3">
            {shifts
              .filter(s => s.assignedOperatorIds.length < s.requiredStaff)
              .slice(0, 5)
              .map(shift => {
                const loc = locations.find(l => l.id === shift.locationId);
                const missing = shift.requiredStaff - shift.assignedOperatorIds.length;
                return (
                  <div key={shift.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border-l-4 border-amber-400">
                    <div>
                      <p className="font-medium text-slate-800">{loc?.name || 'Unknown Location'}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(shift.startTime).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute:'2-digit' })}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-amber-600">Mancano {missing}</span>
                    </div>
                  </div>
                )
              })}
             {shifts.filter(s => s.assignedOperatorIds.length < s.requiredStaff).length === 0 && (
                 <div className="text-center py-8 text-slate-400">Tutti i turni sono coperti. Ottimo lavoro!</div>
             )} 
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
             <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-lg text-slate-800">Carico Lavoro (Top 5)</h3>
            </div>
            <div className="space-y-4">
                {operatorsWithHours.sort((a,b) => b.realHours - a.realHours).slice(0, 5).map((op, idx) => (
                    <div key={op.id} className="flex items-center gap-4">
                        <span className="w-6 text-center font-mono text-slate-400 text-sm">{idx + 1}</span>
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                            {op.firstName[0]}{op.lastName[0]}
                        </div>
                        <div className="flex-1">
                            <div className="flex justify-between text-sm mb-1">
                                <span className="font-medium text-slate-700">{op.firstName} {op.lastName}</span>
                                <span className="text-slate-500">{op.realHours.toFixed(1)} hrs</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-blue-500 rounded-full" 
                                    style={{ width: `${Math.min((op.realHours / 40) * 100, 100)}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      </div>
    </div>
  );
};