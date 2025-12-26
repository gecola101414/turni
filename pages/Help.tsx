
import React from 'react';
import { HelpCircle, CalendarClock, Users, MapPin, Wand2, MousePointerClick, Archive, ArrowRightLeft, Copy, Trash2, Siren, AlertTriangle, CheckCircle, Ban, Mic, RefreshCw } from 'lucide-react';

const MockShiftCard = ({ type }: { type: 'ok' | 'warning' | 'error' | 'conflict' }) => {
    let style = "bg-white border-slate-300 ring-1 ring-slate-100";
    let icon = null;
    let label = "08:00-16:00";
    let statusText = null;

    if (type === 'ok') {
        style = "bg-green-50 border-green-500 text-green-900";
        icon = <CheckCircle size={10} className="text-green-600" />;
    }
    if (type === 'warning') {
        style = "bg-amber-50 border-amber-500 text-amber-900";
        icon = <AlertTriangle size={10} className="text-amber-600" />;
        statusText = "Sotto-organico";
    }
    if (type === 'conflict') {
        style = "bg-red-50 border-red-500 text-red-900 ring-2 ring-red-200";
        icon = <Siren size={10} className="text-red-600 animate-pulse" />;
        statusText = "ASSENZA!";
    }

    return (
        <div className={`w-32 p-2 rounded border-l-4 shadow-sm text-xs font-mono relative select-none ${style}`}>
            <div className="flex justify-between items-center mb-1">
                <span className="font-bold">{label}</span>
                {icon}
            </div>
            {statusText && <div className="text-[9px] font-bold uppercase mb-1">{statusText}</div>}
            <div className="flex gap-0.5">
                <div className={`w-3 h-3 rounded-full ${type === 'ok' ? 'bg-green-500' : 'bg-slate-300'}`}></div>
                <div className={`w-3 h-3 rounded-full ${type === 'ok' ? 'bg-green-500' : 'bg-slate-300'}`}></div>
                <div className={`w-3 h-3 rounded-full ${type === 'conflict' ? 'bg-red-500 border border-red-700' : 'bg-slate-200'}`}></div>
            </div>
        </div>
    );
};

const HelpSection = ({ title, children }: { title: string, children?: React.ReactNode }) => (
    <div className="mb-12">
        <h3 className="text-xl font-bold text-slate-800 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
            {title}
        </h3>
        <div className="space-y-6">
            {children}
        </div>
    </div>
);

export const Help = () => {
    return (
        <div className="max-w-6xl mx-auto pb-20">
            <div className="bg-gradient-to-r from-indigo-900 to-slate-800 rounded-2xl p-8 mb-10 text-white shadow-xl relative overflow-hidden">
                <div className="relative z-10">
                    <h1 className="text-4xl font-extrabold mb-2 tracking-tight">Manuale Operativo TurnoSmart</h1>
                    <p className="text-indigo-200 text-lg">Ottimizza la tua pianificazione con precisione AI</p>
                </div>
                <RefreshCw className="absolute right-0 bottom-0 text-white opacity-5 transform translate-x-10 translate-y-10" size={200} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="lg:col-span-2">
                    <HelpSection title="1. Interpretazione Colori">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <MockShiftCard type="ok" />
                                <span className="text-xs font-bold text-slate-500 mt-2">Pieno Organico</span>
                            </div>
                            <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <MockShiftCard type="warning" />
                                <span className="text-xs font-bold text-slate-500 mt-2">Slot Mancanti</span>
                            </div>
                            <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <MockShiftCard type="conflict" />
                                <span className="text-xs font-bold text-slate-500 mt-2">Conflitto Grave</span>
                            </div>
                        </div>
                    </HelpSection>

                    <HelpSection title="2. Gestione Intelligente AI">
                        <div className="flex items-start gap-4 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                            <Mic className="text-indigo-600 mt-1" />
                            <div>
                                <h4 className="font-bold text-indigo-900">Interazione Vocale</h4>
                                <p className="text-sm text-indigo-800">
                                    Puoi interrogare l'intelligenza artificiale per sapere chi è in turno, chi ha fatto più ore o per trovare buchi nel calendario semplicemente parlando.
                                </p>
                            </div>
                        </div>
                    </HelpSection>

                    <HelpSection title="3. Drag & Drop Professionale">
                        <ul className="space-y-4 text-sm text-slate-600">
                            <li className="flex items-start gap-3">
                                <ArrowRightLeft size={18} className="text-indigo-500" />
                                <span><strong>Spostamento:</strong> Trascina un turno per cambiare giorno o sede.</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <Copy size={18} className="text-indigo-500" />
                                <span><strong>Copia Rapida:</strong> Tieni premuto <kbd className="px-1 border rounded bg-white">CTRL</kbd> mentre trascini per duplicare il turno.</span>
                            </li>
                        </ul>
                    </HelpSection>
                </div>

                <div className="space-y-6">
                    <div className="bg-slate-900 text-white p-6 rounded-xl shadow-lg border border-slate-800">
                        <h4 className="font-bold mb-4 flex items-center gap-2 border-b border-slate-700 pb-2">
                             Algoritmo di Controllo
                        </h4>
                        <ul className="text-xs space-y-3 opacity-90">
                            <li>• <strong>Riposo Obbligatorio:</strong> Controllo automatico di 12 ore tra turni consecutivi.</li>
                            <li>• <strong>Fairness:</strong> Suggerimenti basati sull'equità del carico di lavoro.</li>
                            <li>• <strong>Incompatibilità:</strong> Blocco immediato se l'operatore è in ferie o malattia.</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};
