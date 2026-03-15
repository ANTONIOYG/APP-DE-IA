
import React, { useState } from 'react';
import { db } from '../DB/db';
import { Employee } from '../types';

interface Props {
  employees: Employee[];
  onUpdate: () => void;
}

const EmployeeList: React.FC<Props> = ({ employees, onUpdate }) => {
  const [showModal, setShowModal] = useState(false);
  const [currentEmployee, setCurrentEmployee] = useState<Partial<Employee>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee.name || !currentEmployee.email) return;

    const employee: Employee = {
      id: currentEmployee.id || Date.now().toString(),
      name: currentEmployee.name,
      position: currentEmployee.position || 'Empleado',
      email: currentEmployee.email,
      joinDate: currentEmployee.joinDate || new Date().toISOString().split('T')[0],
    };

    if (navigator.vibrate) navigator.vibrate(30);
    db.saveEmployee(employee);
    setShowModal(false);
    setCurrentEmployee({});
    onUpdate();
  };

  const handleDelete = (id: string) => {
    if (confirm('¿Estás seguro de eliminar a este empleado de la base de datos? Se borrarán permanentemente todos sus registros.')) {
      if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
      db.deleteEmployee(id);
      onUpdate();
    }
  };

  const openModal = (emp?: Employee) => {
    setCurrentEmployee(emp || {});
    setShowModal(true);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Base de Datos de Empleados</h2>
          <p className="text-slate-500 text-sm">Gestión centralizada de personal</p>
        </div>
        <button 
          onClick={() => openModal()}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-200 transition-all active:scale-95 text-sm font-bold"
        >
          <i className="fas fa-plus"></i>
          <span className="hidden sm:inline">NUEVO EMPLEADO</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {employees.length === 0 ? (
          <div className="col-span-full py-20 bg-white border border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-slate-400">
            <i className="fas fa-user-tie text-5xl mb-4"></i>
            <p className="font-medium">No hay empleados en la base de datos</p>
          </div>
        ) : (
          employees.map(emp => (
            <div key={emp.id} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 hover:border-indigo-200 hover:shadow-md transition-all group flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-xl font-bold">
                  {emp.name.charAt(0)}
                </div>
                <div className="flex flex-col gap-2 items-end">
                  <button onClick={() => openModal(emp)} className="text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-all text-[10px] font-bold border border-transparent hover:border-indigo-100">
                    <i className="fas fa-edit mr-1"></i>
                    <span>EDITAR</span>
                  </button>
                  <button 
                    onClick={() => handleDelete(emp.id)} 
                    className="flex items-center gap-2 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white px-3 py-1.5 rounded-lg transition-all text-[10px] font-black border border-rose-100 uppercase"
                  >
                    <i className="fas fa-trash-alt"></i>
                    <span>BORRAR EMPLEADO</span>
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-slate-800">{emp.name}</h3>
              <p className="text-xs text-indigo-600 font-bold mb-4 uppercase tracking-widest bg-indigo-50 w-fit px-2 py-0.5 rounded">{emp.position}</p>
              
              <div className="space-y-2 border-t border-slate-50 pt-4 mt-auto">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <i className="fas fa-envelope w-4 text-slate-300"></i>
                  <span className="truncate">{emp.email}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <i className="fas fa-calendar-alt w-4 text-slate-300"></i>
                  <span>Alta: {new Date(emp.joinDate).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in slide-in-from-bottom sm:zoom-in duration-300">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800">{currentEmployee.id ? 'EDITAR EMPLEADO' : 'NUEVO EMPLEADO'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 p-2"><i className="fas fa-times"></i></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4 pb-10 sm:pb-6">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1 tracking-widest">Nombre Completo</label>
                <input required type="text" value={currentEmployee.name || ''} onChange={e => setCurrentEmployee({...currentEmployee, name: e.target.value})} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1 tracking-widest">Puesto / Cargo</label>
                <input type="text" value={currentEmployee.position || ''} onChange={e => setCurrentEmployee({...currentEmployee, position: e.target.value})} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1 tracking-widest">Email Corporativo</label>
                <input required type="email" value={currentEmployee.email || ''} onChange={e => setCurrentEmployee({...currentEmployee, email: e.target.value})} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1 tracking-widest">Fecha de Alta</label>
                <input type="date" value={currentEmployee.joinDate || ''} onChange={e => setCurrentEmployee({...currentEmployee, joinDate: e.target.value})} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
              </div>
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-colors">CANCELAR</button>
                <button type="submit" className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all active:scale-95">GUARDAR</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeList;
