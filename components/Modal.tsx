import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      {/* Increased max-width to 7xl for horizontal layout preference */}
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl flex flex-col max-h-[95vh] animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-100 bg-slate-50 shrink-0 rounded-t-xl">
          <h3 className="font-bold text-lg text-slate-800">{title}</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-800 transition-colors p-1 hover:bg-slate-200 rounded-full">
            <X size={20} />
          </button>
        </div>
        {/* Content Area - No default padding/scroll to allow flex layouts */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {children}
        </div>
      </div>
    </div>
  );
};