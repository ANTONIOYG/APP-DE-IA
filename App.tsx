
import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { db } from './DB/db';
import { Employee, TimeEntry } from './types';
import Dashboard from './components/Dashboard';
import EmployeeList from './components/EmployeeList';
import TimeLog from './components/TimeLog';
import EmployeeMonthlyReport from './components/EmployeeMonthlyReport';

const Sidebar = () => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  const navItems = [
    { path: '/', icon: 'fa-chart-line', label: 'Dashboard' },
    { path: '/employees', icon: 'fa-users', label: 'Empleados' },
    { path: '/logs', icon: 'fa-clock', label: 'Control Horario' },
    { path: '/reports', icon: 'fa-file-invoice', label: 'Informes' },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 h-screen fixed left-0 top-0 overflow-y-auto hidden md:block">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-indigo-600 flex items-center gap-2">
          <i className="fas fa-business-time"></i>
          <span>WorkLog Pro</span>
        </h1>
      </div>
      <nav className="mt-6 px-4 space-y-2">
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              isActive(item.path)
                ? 'bg-indigo-50 text-indigo-700 font-semibold'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <i className={`fas ${item.icon} w-5 text-center`}></i>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="absolute bottom-6 left-6 right-6">
        <div className="bg-indigo-600 rounded-xl p-4 text-white shadow-lg shadow-indigo-200">
          <p className="text-xs font-medium opacity-80 mb-1">Standard Shift</p>
          <p className="text-sm font-bold">8h Trabajo + 1h Comida</p>
        </div>
      </div>
    </aside>
  );
};

const MobileNav = () => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around p-3 z-40 pb-safe">
      <Link to="/" className={`flex flex-col items-center ${isActive('/') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-chart-line text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Dashboard</span>
      </Link>
      <Link to="/employees" className={`flex flex-col items-center ${isActive('/employees') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-users text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Empleados</span>
      </Link>
      <div className="w-12"></div> {/* Espacio para el FAB */}
      <Link to="/logs" className={`flex flex-col items-center ${isActive('/logs') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-clock text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Jornada</span>
      </Link>
      <Link to="/reports" className={`flex flex-col items-center ${isActive('/reports') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-file-invoice text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Informes</span>
      </Link>
    </nav>
  );
};

const FloatingActionButton = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = () => {
    if (navigator.vibrate) navigator.vibrate(50);
    navigate('/logs?action=new');
  };

  // No mostrar FAB si ya estamos en la pantalla de logs (donde ya hay botones de acción)
  if (location.pathname === '/logs') return null;

  return (
    <button 
      onClick={handleClick}
      className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-14 h-14 bg-indigo-600 text-white rounded-full flex items-center justify-center text-2xl fab-shadow active:scale-90 transition-transform"
      aria-label="Añadir registro"
    >
      <i className="fas fa-plus"></i>
    </button>
  );
};

function App() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [entries, setEntries] = useState<TimeEntry[]>([]);

  useEffect(() => {
    db.seedData();
    // Limpieza de Carlos Ruiz si existiera en localStorage de sesiones previas
    const currentEmployees = db.getEmployees();
    const carlos = currentEmployees.find(e => e.name.toLowerCase().includes('carlos ruiz'));
    if (carlos) {
      db.deleteEmployee(carlos.id);
    }
    refreshData();
  }, []);

  const refreshData = () => {
    const emps = db.getEmployees();
    const ents = db.getEntries();
    setEmployees(emps);
    setEntries(ents);
  };

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'worklog_employees' || e.key === 'worklog_entries') {
        refreshData();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return (
    <HashRouter>
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <main className="flex-1 md:ml-64 p-4 md:p-8 pb-24 md:pb-8 max-w-7xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<Dashboard employees={employees} entries={entries} onUpdate={refreshData} />} />
            <Route path="/employees" element={<EmployeeList employees={employees} onUpdate={refreshData} />} />
            <Route path="/logs" element={<TimeLog employees={employees} entries={entries} onUpdate={refreshData} />} />
            <Route path="/reports" element={<EmployeeMonthlyReport employees={employees} entries={entries} />} />
          </Routes>
        </main>
        <FloatingActionButton />
        <MobileNav />
      </div>
    </HashRouter>
  );
}

export default App;
