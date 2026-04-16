
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { db } from '../DB/db';
import { Employee, TimeEntry, User } from '../types';

interface Props {
  employees: Employee[];
  entries: TimeEntry[];
  user: User;
  onUpdate: () => void;
}

const TimeLog: React.FC<Props> = ({ employees, entries, user, onUpdate }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<Partial<TimeEntry>>({
    date: new Date().toISOString().split('T')[0],
    clockIn: '08:00',
    clockOut: '17:00',
    employeeId: user.role === 'employee' ? user.employeeId : '',
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'new') {
      setShowForm(true);
      navigate('/logs', { replace: true });
    }
  }, [location, navigate]);

  const calculateHours = (cin: string, cout: string, date: string, notes: string = '') => {
    const [h1, m1] = cin.split(':').map(Number);
    const [h2, m2] = cout.split(':').map(Number);
    const totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
    const hoursPresence = totalMinutes / 60;
    const workHours = Math.max(0, hoursPresence - 1);
    
    const [y, m, d] = date.split('-').map(Number);
    const day = new Date(y, m - 1, d).getDay();
    const isWeekend = day === 0 || day === 6;
    const isHoliday = notes.toLowerCase().includes('festivo');
    const isSpecialDay = isWeekend || isHoliday;
    
    const overtime = isSpecialDay ? workHours : Math.max(0, workHours - 8);
    const weekendHours = isSpecialDay ? workHours : 0;
    
    return { workHours, overtime, weekendHours };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedEntry.employeeId || !selectedEntry.clockIn || !selectedEntry.clockOut || !selectedEntry.date) {
      setFormError("Por favor rellena todos los campos obligatorios");
      return;
    }

    const { workHours, overtime, weekendHours } = calculateHours(selectedEntry.clockIn, selectedEntry.clockOut, selectedEntry.date, selectedEntry.notes || '');

    const entry: TimeEntry = {
      id: selectedEntry.id || Date.now().toString(),
      employeeId: selectedEntry.employeeId,
      date: selectedEntry.date,
      clockIn: selectedEntry.clockIn,
      clockOut: selectedEntry.clockOut,
      totalWorkHours: workHours,
      overtimeHours: overtime,
      weekendHours: weekendHours,
      notes: selectedEntry.notes
    };

    if (navigator.vibrate) navigator.vibrate(30);
    db.saveEntry(entry);
    closeForm();
    onUpdate();
  };

  const closeForm = () => {
    setShowForm(false);
    setIsEditing(false);
    setFormError(null);
    setSelectedEntry({
      date: new Date().toISOString().split('T')[0],
      clockIn: '08:00',
      clockOut: '17:00',
      employeeId: user.role === 'employee' ? user.employeeId : '',
    });
  };

  const handleEdit = (entry: TimeEntry) => {
    setSelectedEntry(entry);
    setIsEditing(true);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
  };

  const confirmDelete = () => {
    if (deletingId) {
      if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
      db.deleteEntry(deletingId);
      onUpdate();
      setDeletingId(null);
      if (showForm && isEditing && selectedEntry.id === deletingId) {
        closeForm();
      }
    }
  };

  const sortedEntries = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {deletingId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200 text-center">
            <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-6">
              <i className="fas fa-trash-alt"></i>
            </div>
            <h3 className="text-xl font-black text-slate-800 mb-2">¿Eliminar registro?</h3>
            <p className="text-slate-500 text-sm mb-8">Esta acción no se puede deshacer y el registro desaparecerá de los informes.</p>
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => setDeletingId(null)}
                className="py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-colors"
              >
                CANCELAR
              </button>
              <button 
                onClick={confirmDelete}
                className="py-4 bg-rose-600 text-white rounded-2xl font-bold hover:bg-rose-700 shadow-lg shadow-rose-200 transition-all active:scale-95"
              >
                ELIMINAR
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Control de Jornadas</h2>
          <p className="text-slate-500 text-sm">Historial de registros y horas extras</p>
        </div>
        {!showForm && (
          <button 
            onClick={() => setShowForm(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-200 transition-all active:scale-95 text-sm font-bold"
          >
            <i className="fas fa-stopwatch"></i>
            <span>NUEVA JORNADA</span>
          </button>
        )}
      </header>

      {showForm && (
        <div className="bg-white p-6 rounded-2xl border border-indigo-100 shadow-xl animate-in slide-in-from-top duration-300">
          <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
            <i className={`fas ${isEditing ? 'fa-edit' : 'fa-plus-circle'} text-indigo-500`}></i>
            {isEditing ? 'EDITAR REGISTRO' : 'REGISTRAR NUEVA JORNADA'}
          </h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Empleado</label>
              <select required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50" value={selectedEntry.employeeId || ''} onChange={e => setSelectedEntry({...selectedEntry, employeeId: e.target.value})} disabled={isEditing || user.role === 'employee'}>
                <option value="">Selecciona...</option>
                {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Fecha</label>
              <input required type="date" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={selectedEntry.date || ''} onChange={e => setSelectedEntry({...selectedEntry, date: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Entrada</label>
                <input required type="time" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={selectedEntry.clockIn || ''} onChange={e => setSelectedEntry({...selectedEntry, clockIn: e.target.value})} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Salida</label>
                <input required type="time" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={selectedEntry.clockOut || ''} onChange={e => setSelectedEntry({...selectedEntry, clockOut: e.target.value})} />
              </div>
            </div>
            <div className="md:col-span-2 lg:col-span-1 space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Notas / Comentarios</label>
              <input type="text" placeholder="Ej: Trabajo remoto" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={selectedEntry.notes || ''} onChange={e => setSelectedEntry({...selectedEntry, notes: e.target.value})} />
            </div>
            
            {selectedEntry.clockIn && selectedEntry.clockOut && selectedEntry.date && (
              <div className="lg:col-span-3 bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 flex items-center justify-around animate-in zoom-in duration-300">
                <div className="text-center">
                  <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-tighter">Horas Jornada</p>
                  <p className="text-xl font-black text-indigo-700">{calculateHours(selectedEntry.clockIn, selectedEntry.clockOut, selectedEntry.date, selectedEntry.notes || '').workHours.toFixed(1)}h</p>
                </div>
                <div className="h-8 w-px bg-indigo-100"></div>
                <div className="text-center">
                  <p className="text-[10px] font-bold text-rose-400 uppercase tracking-tighter">Horas Extras</p>
                  <p className="text-xl font-black text-rose-600">{calculateHours(selectedEntry.clockIn, selectedEntry.clockOut, selectedEntry.date, selectedEntry.notes || '').overtime.toFixed(1)}h</p>
                </div>
              </div>
            )}

            {formError && (
              <div className="lg:col-span-3 bg-rose-50 text-rose-600 p-3 rounded-xl text-xs font-bold border border-rose-100 animate-in fade-in slide-in-from-top-2 duration-200">
                <i className="fas fa-exclamation-circle mr-2"></i>
                {formError}
              </div>
            )}

            <div className="lg:col-span-3 flex flex-col sm:flex-row justify-end gap-3 mt-4 pt-4 border-t border-slate-50">
              <button type="button" onClick={closeForm} className="px-6 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors order-3 sm:order-1">CANCELAR</button>
              {isEditing && (
                <button 
                  type="button" 
                  onClick={() => handleDelete(selectedEntry.id!)} 
                  className="px-6 py-3 bg-rose-50 text-rose-600 rounded-xl font-bold hover:bg-rose-100 transition-colors order-2 sm:order-2 flex items-center justify-center gap-2"
                >
                  <i className="fas fa-trash-alt"></i>
                  ELIMINAR
                </button>
              )}
              <button type="submit" className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95 order-1 sm:order-3">GUARDAR JORNADA</button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Fecha</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Empleado</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Horario</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">H. Trabajadas</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedEntries.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400"><i className="fas fa-history text-3xl mb-2"></i><p>Sin registros</p></td></tr>
              ) : (
                sortedEntries.map(entry => {
                  const emp = employees.find(e => e.id === entry.employeeId);
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap"><span className="font-bold text-slate-700 text-sm">{new Date(entry.date).toLocaleDateString()}</span></td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center text-xs font-bold shrink-0">{emp?.name.charAt(0)}</div>
                          <p className="text-sm font-bold text-slate-800 truncate">{emp?.name || '---'}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2 text-xs font-bold text-slate-600"><span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">{entry.clockIn}</span><span>→</span><span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded">{entry.clockOut}</span></div></td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-sm font-black text-slate-700">{entry.totalWorkHours.toFixed(1)}h</span>
                          {entry.overtimeHours > 0 && <span className="text-[10px] font-black text-rose-500 uppercase tracking-tighter">+{entry.overtimeHours.toFixed(1)}h EXTRAS</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end items-center gap-3">
                          <button onClick={() => handleEdit(entry)} className="text-slate-400 hover:text-indigo-600 p-2 rounded-xl transition-all" title="Editar"><i className="fas fa-edit"></i></button>
                          <button onClick={() => handleDelete(entry.id)} className="flex items-center gap-2 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white px-3 py-1.5 rounded-lg transition-all text-[10px] font-black whitespace-nowrap border border-rose-100">
                            <i className="fas fa-trash-alt"></i>
                            <span>BORRAR JORNADA</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TimeLog;
