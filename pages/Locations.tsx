import React, { useState } from 'react';
import { useStore } from '../App';
import { Plus, Trash2, MapPin, Edit, Save } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Location } from '../types';

export const Locations = () => {
  const { locations, addLocation, removeLocation, updateLocation } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocId, setEditingLocId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<Partial<Location>>({
    name: '',
    address: '',
    capacity: 2,
    active: true
  });

  const openNewModal = () => {
      setEditingLocId(null);
      setFormData({ name: '', address: '', capacity: 2, active: true });
      setIsModalOpen(true);
  };

  const openEditModal = (loc: Location) => {
      setEditingLocId(loc.id);
      setFormData({ ...loc });
      setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.address) {
      if (editingLocId) {
          updateLocation({
              id: editingLocId,
              name: formData.name,
              address: formData.address,
              capacity: formData.capacity || 1,
              active: formData.active !== undefined ? formData.active : true
          });
      } else {
          addLocation({
            id: Math.random().toString(36).substr(2, 9),
            name: formData.name,
            address: formData.address,
            capacity: formData.capacity || 2,
            active: true
          });
      }
      setIsModalOpen(false);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Postazioni</h2>
          <p className="text-slate-500">Gestisci i punti di soccorso e le cliniche</p>
        </div>
        <button 
          onClick={openNewModal}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
        >
          <Plus size={18} /> Aggiungi Postazione
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {locations.map((loc) => (
          <div key={loc.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 flex justify-between items-center group">
             <div className="flex gap-4 items-center">
                 <div className="bg-indigo-50 p-3 rounded-full text-indigo-600">
                     <MapPin size={24} />
                 </div>
                 <div>
                     <h3 className="font-bold text-slate-800">{loc.name}</h3>
                     <p className="text-sm text-slate-500">{loc.address}</p>
                     <p className="text-xs text-slate-400 mt-1">Capacità Standard: <span className="font-bold text-slate-600">{loc.capacity} operatori</span></p>
                 </div>
             </div>
             <div className="flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                    onClick={() => openEditModal(loc)}
                    className="text-slate-400 hover:text-blue-500 p-2 hover:bg-blue-50 rounded"
                    title="Modifica"
                >
                    <Edit size={18} />
                </button>
                <button 
                    onClick={() => removeLocation(loc.id)}
                    className="text-slate-400 hover:text-red-500 p-2 hover:bg-red-50 rounded"
                    title="Elimina"
                >
                    <Trash2 size={18} />
                </button>
             </div>
          </div>
        ))}
      </div>

      {/* Horizontal Layout Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingLocId ? "Modifica Postazione" : "Nuova Postazione"}>
        <div className="p-6 overflow-y-auto custom-scrollbar h-full">
            <form onSubmit={handleSubmit}>
                <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome Postazione</label>
                            <input 
                                required
                                type="text" 
                                placeholder="Es. Stadio San Siro"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                value={formData.name}
                                onChange={e => setFormData({...formData, name: e.target.value})}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Capacità (Staff)</label>
                            <input 
                                required
                                type="number" 
                                min="1"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                value={formData.capacity}
                                onChange={e => setFormData({...formData, capacity: parseInt(e.target.value)})}
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Indirizzo / Coordinate</label>
                        <input 
                            required
                            type="text" 
                            placeholder="Es. Via dei Lavoratori, 15"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                            value={formData.address}
                            onChange={e => setFormData({...formData, address: e.target.value})}
                        />
                    </div>
                </div>

                <div className="mt-6 flex justify-end">
                    <button type="submit" className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 font-medium flex items-center gap-2">
                        <Save size={18} /> {editingLocId ? 'Salva Modifiche' : 'Crea Postazione'}
                    </button>
                </div>
            </form>
        </div>
      </Modal>
    </div>
  );
};