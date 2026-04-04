
import React, { useState } from 'react';
import { Employee, User } from '../types';

interface LoginProps {
  employees: Employee[];
  onLogin: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ employees, onLogin }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.toLowerCase() === 'admin' && email.toLowerCase() === 'admin') {
      onLogin({
        id: 'admin',
        name: 'Administrador',
        email: 'admin',
        role: 'admin'
      });
      return;
    }

    const employee = employees.find(
      emp => emp.name.toLowerCase() === name.toLowerCase() && emp.email.toLowerCase() === email.toLowerCase()
    );

    if (employee) {
      onLogin({
        id: employee.id,
        name: employee.name,
        email: employee.email,
        role: 'employee',
        employeeId: employee.id
      });
    } else {
      setError('Credenciales incorrectas. Por favor, verifica tu nombre y email.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-8 border border-slate-100">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white text-3xl mx-auto mb-4 shadow-lg shadow-indigo-200">
            <i className="fas fa-business-time"></i>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">WorkLog Pro</h1>
          <p className="text-slate-500 mt-2">Inicia sesión para continuar</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Nombre / Usuario</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                <i className="fas fa-user"></i>
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-11 pr-4 py-3 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="Tu nombre o 'admin'"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Email / Contraseña</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                <i className="fas fa-envelope"></i>
              </span>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-11 pr-4 py-3 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="Tu email o 'admin'"
                required
              />
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-100 text-rose-600 text-xs font-bold p-3 rounded-xl flex items-center gap-2">
              <i className="fas fa-exclamation-circle"></i>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-100 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <span>ENTRAR</span>
            <i className="fas fa-arrow-right text-xs"></i>
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-slate-50 text-center">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
            Control de Horas y Jornada Laboral
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
