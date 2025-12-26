
import React, { useState } from 'react';
import { useStore } from '../App';
import { Printer, Download, FileText } from 'lucide-react';
import { Location, Operator } from '../types';
import { ABSENCE_META } from '../constants';

const LOCATION_COLORS = [
  'bg-blue-100 text-blue-800 border-blue-200',
  'bg-emerald-100 text-emerald-800 border-emerald-200',
  'bg-amber-100 text-amber-800 border-amber-200',
  'bg-purple-100 text-purple-800 border-purple-200',
  'bg-rose-100 text-rose-800 border-rose-200',
  'bg-cyan-100 text-cyan-800 border-cyan-200',
  'bg-indigo-100 text-indigo-800 border-indigo-200',
  'bg-lime-100 text-lime-800 border-lime-200',
];

const LOCATION_HEX = [
    { fill: '#dbeafe', text: '#1e40af' },
    { fill: '#d1fae5', text: '#065f46' },
    { fill: '#fef3c7', text: '#92400e' },
    { fill: '#f3e8ff', text: '#6b21a8' },
    { fill: '#ffe4e6', text: '#9f1239' },
    { fill: '#cffafe', text: '#155e75' },
    { fill: '#e0e7ff', text: '#3730a3' },
    { fill: '#ecfccb', text: '#3f6212' },
];

export const Export = () => {
    const { shifts, locations, operators } = useStore();
    const today = new Date();
    const defaultStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const defaultEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];

    const [startDate, setStartDate] = useState(defaultStart);
    const [endDate, setEndDate] = useState(defaultEnd);

    const getDatesInRange = (startStr: string, endStr: string) => {
        const dates = [];
        const current = new Date(startStr);
        const end = new Date(endStr);
        while (current <= end) {
            dates.push(new Date(current));
            current.setDate(current.getDate() + 1);
        }
        return dates;
    };

    const dateRange = getDatesInRange(startDate, endDate);

    const getLocationMeta = (locId: string) => {
        const index = locations.findIndex(l => l.id === locId);
        const loc = locations[index];
        if (!loc) return null;
        const symbol = loc.name.substring(0, 2).toUpperCase();
        const colorClass = LOCATION_COLORS[index % LOCATION_COLORS.length];
        const hexColor = LOCATION_HEX[index % LOCATION_HEX.length];
        return { ...loc, symbol, colorClass, hexColor };
    };

    const getCellContent = (opId: string, dateObj: Date) => {
        const dateStr = dateObj.toISOString().split('T')[0];
        const op = operators.find(o => o.id === opId);
        if (op && op.unavailability && op.unavailability.length > 0) {
            const absence = op.unavailability.find(u => dateStr >= u.startDate && dateStr <= u.endDate);
            if (absence) {
                const meta = ABSENCE_META[absence.reason] || ABSENCE_META['Altro'];
                return { type: 'absence', meta, reason: absence.reason };
            }
        }
        const shift = shifts.find(s => s.date === dateStr && s.assignedOperatorIds.includes(opId));
        if (shift) return { type: 'shift', meta: getLocationMeta(shift.locationId) };
        return null;
    };

    const handleGeneratePDF = () => {
        const { jsPDF } = (window as any).jspdf;
        const doc = new jsPDF({ orientation: 'landscape' });
        doc.setFontSize(16);
        doc.text("Prospetto Presenze Aziendali - TurnoSmart 3.0", 14, 15);
        doc.setFontSize(10);
        doc.text(`Periodo: ${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}`, 14, 22);

        const headRow = ['Personale', ...dateRange.map(d => `${d.getDate()}/${d.getMonth()+1}`)];
        const bodyRows = operators.sort((a,b) => a.lastName.localeCompare(b.lastName)).map(op => {
            const row = [`${op.lastName} ${op.firstName}`];
            dateRange.forEach(date => {
                const content = getCellContent(op.id, date);
                if (!content) row.push('');
                else if (content.type === 'absence') row.push(content.meta?.code || '');
                else if (content.type === 'shift') row.push(content.meta?.symbol || '');
            });
            return row;
        });

        (doc as any).autoTable({
            startY: 30,
            head: [headRow],
            body: bodyRows,
            theme: 'grid',
            styles: { fontSize: 7, cellPadding: 1, halign: 'center' },
            headStyles: { fillColor: [79, 70, 229] }
        });

        doc.save(`Report_Turni_${startDate}_${endDate}.pdf`);
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-200 mb-4 shrink-0 flex flex-wrap items-center justify-between gap-4">
                 <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-slate-500 uppercase">Dal:</label>
                        <input type="date" className="bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-slate-500 uppercase">Al:</label>
                        <input type="date" className="bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                    </div>
                 </div>
                 <button onClick={handleGeneratePDF} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium text-sm">
                    <FileText size={16} /> Genera Report PDF
                </button>
            </div>

            <div className="flex-1 bg-white shadow-lg flex flex-col overflow-hidden border border-slate-200 rounded-xl">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <h1 className="text-lg font-bold text-indigo-900 uppercase">Anteprima TurnoSmart</h1>
                </div>
                <div className="flex-1 overflow-auto p-4">
                    <table className="w-full border-collapse text-[10px]">
                        <thead>
                            <tr>
                                <th className="sticky left-0 bg-slate-100 p-2 border border-slate-300 text-left min-w-[150px]">Dipendente</th>
                                {dateRange.map(d => (
                                    <th key={d.toISOString()} className="border border-slate-300 p-1 text-center bg-slate-50">
                                        {d.getDate()}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {operators.sort((a,b) => a.lastName.localeCompare(b.lastName)).map(op => (
                                <tr key={op.id}>
                                    <td className="sticky left-0 bg-white border border-slate-300 p-2 font-bold">{op.lastName} {op.firstName}</td>
                                    {dateRange.map(date => {
                                        const content = getCellContent(op.id, date);
                                        return (
                                            <td key={date.toISOString()} className="border border-slate-200 text-center h-8">
                                                {content?.type === 'shift' && (
                                                    <span className={`px-1 rounded border text-[8px] font-bold ${content.meta?.colorClass}`}>{content.meta?.symbol}</span>
                                                )}
                                                {content?.type === 'absence' && (
                                                    <span className={`px-1 rounded border-2 font-bold ${content.meta?.twBorder} ${content.meta?.twText}`}>{content.meta?.code}</span>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
