import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { db, syncFromServer } from './DB/db';
import { Employee, TimeEntry, User } from './types';
import Dashboard from './components/Dashboard';
import EmployeeList from './components/EmployeeList';
import TimeLog from './components/TimeLog';
import EmployeeMonthlyReport from './components/EmployeeMonthlyReport';
import ExportOptions from './components/ExportOptions';
import Login from './components/Login';
import { initAuth, logout } from './firebase';

const Sidebar = ({ user, onLogout }: { user: User; onLogout: () => void }) => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  const navItems = [
    { path: '/', icon: 'fa-chart-line', label: 'Dashboard' },
    ...(user.role === 'admin' ? [
      { path: '/employees', icon: 'fa-users', label: 'Empleados' },
      { path: '/export', icon: 'fa-file-export', label: 'Exportar' }
    ] : []),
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
      <div className="absolute bottom-6 left-6 right-6 space-y-4">
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Usuario</p>
          <p className="text-sm font-bold text-slate-700 truncate">{user.name}</p>
          <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest mt-1">{user.role === 'admin' ? 'Administrador' : 'Empleado'}</p>
        </div>
        <button 
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-colors text-sm font-bold"
        >
          <i className="fas fa-sign-out-alt"></i>
          <span>Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
};

const MobileNav = ({ user, onLogout }: { user: User; onLogout: () => void }) => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around p-3 z-40 pb-safe">
      <Link to="/" className={`flex flex-col items-center ${isActive('/') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-chart-line text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Dashboard</span>
      </Link>
      {user.role === 'admin' && (
        <Link to="/employees" className={`flex flex-col items-center ${isActive('/employees') ? 'text-indigo-600' : 'text-slate-400'}`}>
          <i className="fas fa-users text-lg"></i>
          <span className="text-[10px] mt-1 font-medium">Empleados</span>
        </Link>
      )}
      <div className="w-12"></div> {/* Espacio para el FAB */}
      <Link to="/logs" className={`flex flex-col items-center ${isActive('/logs') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-clock text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Jornada</span>
      </Link>
      <Link to="/reports" className={`flex flex-col items-center ${isActive('/reports') ? 'text-indigo-600' : 'text-slate-400'}`}>
        <i className="fas fa-file-invoice text-lg"></i>
        <span className="text-[10px] mt-1 font-medium">Informes</span>
      </Link>
      {user.role === 'admin' && (
        <Link to="/export" className={`flex flex-col items-center ${isActive('/export') ? 'text-indigo-600' : 'text-slate-400'}`}>
          <i className="fas fa-file-export text-lg"></i>
          <span className="text-[10px] mt-1 font-medium">Exportar</span>
        </Link>
      )}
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
  const [user, setUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);

  useEffect(() => {
    const initializeData = async () => {
      db.seedData();
      await syncFromServer();
      // Limpieza de Carlos Ruiz si existiera en localStorage de sesiones previas
      const currentEmployees = db.getEmployees();
      const carlos = currentEmployees.find(e => e.name.toLowerCase().includes('carlos ruiz'));
      if (carlos) {
        db.deleteEmployee(carlos.id);
      }
      refreshData();
    };

    initializeData();

    // Listen to Firebase Auth state for automatic Google sign-in restoration
    const unsubscribe = initAuth(
      (firebaseUser, token, idToken) => {
        const emailLower = firebaseUser.email?.toLowerCase();
        const isAdmin = emailLower === 'antonioyg@gmail.com' || emailLower === 'admin@example.com';
        const loggedInUser: User = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email || 'Usuario Google',
          email: firebaseUser.email || '',
          role: isAdmin ? 'admin' : 'employee',
          employeeId: isAdmin ? undefined : firebaseUser.uid,
        };
        setUser(loggedInUser);
        setGoogleAccessToken(token);
        localStorage.setItem('worklog_user', JSON.stringify(loggedInUser));
      },
      () => {
        // If not logged in with Google, see if we have a legacy user
        const savedUser = localStorage.getItem('worklog_user');
        if (savedUser) {
          const parsedUser = JSON.parse(savedUser);
          if (parsedUser.id.startsWith('entry-') || parsedUser.id === 'admin') {
            setUser(parsedUser);
          } else {
            // Google user needs active session
            setUser(null);
            setGoogleAccessToken(null);
          }
        }
      }
    );

    return () => unsubscribe();
  }, []);

  const refreshData = () => {
    const emps = db.getEmployees();
    const ents = db.getEntries();
    setEmployees(emps);
    setEntries(ents);
  };

  const handleLogin = (newUser: User, token?: string) => {
    setUser(newUser);
    if (token) {
      setGoogleAccessToken(token);
    }
    localStorage.setItem('worklog_user', JSON.stringify(newUser));
  };

  const handleLogout = async () => {
    setUser(null);
    setGoogleAccessToken(null);
    localStorage.removeItem('worklog_user');
    await logout();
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

  if (!user) {
    return <Login employees={employees} onLogin={handleLogin} />;
  }

  // Filter data based on user role
  const filteredEmployees = user.role === 'admin' ? employees : employees.filter(e => e.id === user.employeeId);
  const filteredEntries = user.role === 'admin' ? entries : entries.filter(e => e.employeeId === user.employeeId);

  return (
    <HashRouter>
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar user={user} onLogout={handleLogout} />
        <main className="flex-1 md:ml-64 p-4 md:p-8 pb-24 md:pb-8 max-w-7xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<Dashboard employees={filteredEmployees} entries={filteredEntries} user={user} onUpdate={refreshData} accessToken={googleAccessToken} />} />
            <Route path="/logs" element={<TimeLog employees={filteredEmployees} entries={filteredEntries} user={user} onUpdate={refreshData} />} />
            <Route path="/reports" element={<EmployeeMonthlyReport employees={filteredEmployees} entries={filteredEntries} />} />
            {user.role === 'admin' && (
              <>
                <Route path="/employees" element={<EmployeeList employees={employees} onUpdate={refreshData} />} />
                <Route path="/export" element={<ExportOptions employees={filteredEmployees} entries={filteredEntries} user={user} accessToken={googleAccessToken} onUpdate={refreshData} />} />
              </>
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <FloatingActionButton />
        <MobileNav user={user} onLogout={handleLogout} />
      </div>
    </HashRouter>
  );
}

export default App;
