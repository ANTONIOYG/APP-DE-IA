import React, { useState } from 'react';
import { Employee, User } from '../types';
import { googleSignIn } from '../firebase';

interface LoginProps {
  employees: Employee[];
  onLogin: (user: User, accessToken?: string) => void;
}

const Login: React.FC<LoginProps> = ({ employees, onLogin }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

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

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError('');
    try {
      const result = await googleSignIn();
      if (result) {
        const { user: firebaseUser, accessToken } = result;
        const emailLower = firebaseUser.email?.toLowerCase();
        // Antonioyg@gmail.com is the administrator
        const isAdmin = emailLower === 'antonioyg@gmail.com' || emailLower === 'admin@example.com';
        
        onLogin({
          id: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email || 'Usuario Google',
          email: firebaseUser.email || '',
          role: isAdmin ? 'admin' : 'employee',
          employeeId: isAdmin ? undefined : firebaseUser.uid,
        }, accessToken);
      }
    } catch (err: any) {
      console.error(err);
      setError('Error al iniciar sesión con Google: ' + (err.message || 'Inténtalo de nuevo.'));
    } finally {
      setIsLoading(false);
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
                placeholder="Tu nombre"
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
                placeholder="Tu email"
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

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-100"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-3 text-slate-400 font-bold tracking-widest">O</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold py-4 rounded-xl shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-3"
        >
          {isLoading ? (
            <i className="fas fa-spinner fa-spin text-indigo-600"></i>
          ) : (
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12 5.04c1.62 0 3.08.56 4.22 1.65l3.16-3.16C17.47 1.84 14.93 1 12 1 7.37 1 3.42 3.66 1.48 7.54l3.75 2.91C6.11 7.27 8.82 5.04 12 5.04z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.81-.07-1.59-.2-2.34H12v4.44h6.43c-.28 1.47-1.11 2.71-2.35 3.55l3.66 2.84c2.14-1.97 3.38-4.88 3.38-8.49z"
              />
              <path
                fill="#FBBC05"
                d="M5.23 14.59c-.24-.73-.38-1.51-.38-2.32s.14-1.59.38-2.32L1.48 7.04C.53 8.94 0 11.08 0 13.33s.53 4.39 1.48 6.29l3.75-2.91c-.24-.72-.38-1.5,-3.23-2.32z"
              />
              <path
                fill="#34A853"
                d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.66-2.84c-1.01.68-2.31 1.09-3.8 1.09-3.18 0-5.89-2.23-6.85-5.22L1.48 16.03C3.42 19.91 7.37 23 12 23z"
              />
            </svg>
          )}
          <span>Iniciar Sesión con Google</span>
        </button>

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
