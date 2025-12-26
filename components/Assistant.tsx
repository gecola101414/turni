
import React, { useState, useRef, useEffect } from 'react';
import { Send, X, Volume2, VolumeX, Bot, Sparkles, BrainCircuit, Loader2, AlertCircle, Mic, MicOff } from 'lucide-react';
import { useStore } from '../App';
import { GoogleGenAI } from "@google/genai";

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
}

export const Assistant = () => {
  const { operators, shifts, locations } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', text: "Ciao! Sono TurnoSmart AI 3.0. Sono qui per aiutarti a ottimizzare la tua pianificazione aziendale. Come posso esserti utile oggi?", sender: 'bot', timestamp: new Date() }
  ]);
  const [isTalking, setIsTalking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isListening, setIsListening] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadVoices = () => {
        const available = window.speechSynthesis.getVoices();
        setVoices(available);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, isThinking]);

  const speak = (text: string) => {
    if (!audioEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    utterance.rate = 1.05;
    utterance.pitch = 1.1;

    const itVoices = voices.filter(v => v.lang.includes('it'));
    const femaleVoice = itVoices.find(v => 
        v.name.includes('Google Italiano') || v.name.includes('Alice') || v.name.includes('Elsa')
    );

    if (femaleVoice) utterance.voice = femaleVoice;
    else if (itVoices.length > 0) utterance.voice = itVoices[0];

    utterance.onstart = () => setIsTalking(true);
    utterance.onend = () => setIsTalking(false);
    utterance.onerror = () => setIsTalking(false);
    window.speechSynthesis.speak(utterance);
  };

  const generateResponse = async (userQuery: string) => {
    setIsThinking(true);
    try {
        if (!process.env.API_KEY) throw new Error("API Key mancante.");
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const today = new Date().toISOString().split('T')[0];
        
        const contextData = {
            todayDate: today,
            locations: locations.map(l => ({ id: l.id, name: l.name, active: l.active })),
            operators: operators.map(o => ({ 
                id: o.id, 
                name: `${o.firstName} ${o.lastName}`, 
                role: o.role, 
                available: o.available,
                unavailability: o.unavailability 
            })),
            shifts: shifts.map(s => ({
                date: s.date,
                location: locations.find(l => l.id === s.locationId)?.name || s.locationId,
                start: s.startTime,
                end: s.endTime,
                assigned: s.assignedOperatorIds.map(id => {
                    const op = operators.find(o => o.id === id);
                    return op ? `${op.firstName} ${op.lastName}` : id;
                })
            }))
        };

        const systemInstruction = `
        Sei "TurnoSmart AI 3.0", l'Intelligenza Artificiale specializzata nella gestione delle risorse umane e turnistica professionale.
        
        OBIETTIVO:
        Fornire analisi precise su turni, personale e copertura aziendale basandoti sui dati forniti.
        
        STILE:
        - Voce femminile, brillante, efficiente.
        - Analitica e proattiva: suggerisci soluzioni a eventuali buchi di copertura.
        
        CONTESTO AZIENDALE:
        ${JSON.stringify(contextData)}
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-preview',
            contents: userQuery,
            config: {
                systemInstruction: systemInstruction,
                temperature: 0.7,
            }
        });

        return response.text || "Non sono riuscita a generare una risposta.";
    } catch (error) {
        return "Errore di connessione con TurnoSmart AI.";
    } finally {
        setIsThinking(false);
    }
  };

  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const textToSend = overrideText || input;
    if (!textToSend.trim() || isThinking) return;
    setInput('');
    const userMsg: Message = { id: Date.now().toString(), text: textToSend, sender: 'user', timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    const aiText = await generateResponse(textToSend);
    const botMsg: Message = { id: (Date.now() + 1).toString(), text: aiText, sender: 'bot', timestamp: new Date() };
    setMessages(prev => [...prev, botMsg]);
    speak(aiText);
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'it-IT';
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => handleSend(undefined, event.results[0][0].transcript);
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  return (
    <>
        <button 
            onClick={() => setIsOpen(!isOpen)}
            className={`fixed bottom-6 right-6 p-4 rounded-full shadow-2xl transition-all duration-300 z-50 flex items-center justify-center ${isOpen ? 'bg-slate-800 rotate-90' : 'bg-gradient-to-tr from-indigo-600 to-blue-600 hover:scale-110'}`}
        >
            {isOpen ? <X className="text-white" /> : <BrainCircuit className="text-white" size={28} />}
        </button>

        <div className={`fixed bottom-24 right-6 w-80 md:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 transition-all duration-300 origin-bottom-right ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`}>
            <div className="bg-gradient-to-r from-indigo-900 to-slate-900 p-4 flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-blue-500 flex items-center justify-center relative ${isTalking ? 'animate-pulse' : ''}`}>
                        <Bot className="text-white" size={20} />
                    </div>
                    <div>
                        <h3 className="font-bold text-white text-sm">TurnoSmart AI</h3>
                        <p className="text-[10px] text-slate-300 flex items-center gap-1">
                            <Sparkles size={10} className="text-yellow-400" /> Analisi Professionale
                        </p>
                    </div>
                </div>
                <button onClick={() => setAudioEnabled(!audioEnabled)} className="text-slate-400 hover:text-white">
                    {audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                </button>
            </div>

            <div className="h-80 overflow-y-auto p-4 bg-slate-50 space-y-3 custom-scrollbar flex flex-col">
                {messages.map(msg => (
                    <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm shadow-sm ${msg.sender === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-slate-700 border border-slate-200 rounded-tl-none'}`}>
                            {msg.text}
                        </div>
                    </div>
                ))}
                {isThinking && (
                    <div className="flex justify-start">
                        <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none px-4 py-3 shadow-sm flex items-center gap-2">
                            <Loader2 size={16} className="animate-spin text-indigo-500" />
                            <span className="text-xs text-slate-400 animate-pulse">Analisi dati in corso...</span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-100 flex gap-2 items-center">
                <button
                    type="button"
                    onClick={startListening}
                    className={`p-2 rounded-full transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                >
                    {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
                <input 
                    type="text" 
                    placeholder="Fai una domanda..."
                    className="flex-1 bg-slate-100 border-0 rounded-full px-4 text-sm focus:ring-2 focus:ring-indigo-500 outline-none h-9"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    disabled={isThinking || isListening}
                />
                <button type="submit" disabled={!input.trim() || isThinking} className={`p-2 rounded-full text-white ${!input.trim() || isThinking ? 'bg-slate-300' : 'bg-indigo-600 shadow-md'}`}>
                    <Send size={18} />
                </button>
            </form>
        </div>
    </>
  );
};
