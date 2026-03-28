
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import * as XLSX from 'xlsx';
import { Employee, TimeEntry } from '../types';
import { db } from '../DB/db';

interface Props {
  employees: Employee[];
  entries: TimeEntry[];
  onUpdate?: () => void;
}

const Dashboard: React.FC<Props> = ({ employees, entries, onUpdate }) => {
  const stats = useMemo(() => {
    const totalHours = entries.reduce((acc, curr) => acc + curr.totalWorkHours, 0);
    let totalOvertimeEuro = 0;
    const totalOvertime = entries.reduce((acc, curr) => {
      const [y, m, d] = curr.date.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      const effectiveOvertime = isWeekend ? curr.totalWorkHours : curr.overtimeHours;
      
      totalOvertimeEuro += effectiveOvertime * (isWeekend ? 17 : 15);
      
      return acc + effectiveOvertime;
    }, 0);
    const avgOvertime = entries.length > 0 ? totalOvertime / entries.length : 0;
    
    const last7Days = Array.from(new Set(entries.map(e => e.date))).sort().slice(-7);
    const chartData = last7Days.map((date: string) => {
      const dayEntries = entries.filter(e => e.date === date);
      const [y, m, d] = date.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
      
      return {
        name: date.split('-').slice(1).join('/'),
        work: dayEntries.reduce((acc, curr) => acc + curr.totalWorkHours, 0),
        extra: dayEntries.reduce((acc, curr) => {
          return acc + (isWeekend ? curr.totalWorkHours : curr.overtimeHours);
        }, 0),
      };
    });

    return { totalHours, totalOvertime, totalOvertimeEuro, avgOvertime, chartData };
  }, [entries]);

  const monthlyStats = useMemo(() => {
    const grouped: Record<string, Record<string, { work: number; extra: number; extraEuro: number }>> = {};
    
    entries.forEach(entry => {
      const [yearStr, monthStr, dayStr] = entry.date.split('-');
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      const dateObj = new Date(year, month - 1, parseInt(dayStr));
      const monthName = dateObj.toLocaleString('es-ES', { month: 'long' }).toUpperCase();
      const monthKey = `${monthName} ${year}`;
      
      const emp = employees.find(e => e.id === entry.employeeId);
      const empName = emp?.name || 'Desconocido';
      
      if (!grouped[monthKey]) grouped[monthKey] = {};
      if (!grouped[monthKey][empName]) grouped[monthKey][empName] = { work: 0, extra: 0, extraEuro: 0 };
      
      const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
      const effectiveOvertime = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
      
      grouped[monthKey][empName].work += entry.totalWorkHours;
      grouped[monthKey][empName].extra += effectiveOvertime;
      grouped[monthKey][empName].extraEuro += effectiveOvertime * (isWeekend ? 17 : 15);
    });
    
    // Sort months descending
    return Object.entries(grouped).sort((a, b) => {
      const [monthA, yearA] = a[0].split(' ');
      const [monthB, yearB] = b[0].split(' ');
      if (yearA !== yearB) return parseInt(yearB) - parseInt(yearA);
      const months = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
      return months.indexOf(monthB) - months.indexOf(monthA);
    }) as [string, Record<string, { work: number; extra: number; extraEuro: number }>][];
  }, [entries, employees]);

  const handleExportSQL = () => {
    const sqlContent = db.generateMySQLDump();
    const blob = new Blob([sqlContent], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `worklog_backup_${new Date().toISOString().split('T')[0]}.sql`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const jsonContent = db.exportJSON();
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `worklog_data_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (confirm('¿Estás seguro de importar estos datos? Se sobrescribirán los datos actuales.')) {
          db.importData(json);
          window.location.reload(); // Reload to refresh all data
        }
      } catch (err) {
        alert('Error al importar el archivo. Asegúrate de que sea un JSON válido.');
      }
    };
    reader.readAsText(file);
  };

  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const sendMonthlyEmail = async (showSuccessAlert = false) => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    firstDay.setHours(0, 0, 0, 0);
    
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    lastDay.setHours(23, 59, 59, 999);

    const monthlyEntries = entries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entryDate >= firstDay && entryDate <= lastDay;
    });

    if (monthlyEntries.length === 0) {
      if (showSuccessAlert) alert('No hay registros para este mes.');
      return false;
    }

    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const data = monthlyEntries.map(entry => {
      const emp = employees.find(e => e.id === entry.employeeId);
      const [y, m, d] = entry.date.split('-').map(Number);
      const entryDateObj = new Date(y, m - 1, d);
      const diaNombre = diasSemana[entryDateObj.getDay()];
      const isWeekend = entryDateObj.getDay() === 0 || entryDateObj.getDay() === 6;
      const effectiveOvertime = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
      const euro = effectiveOvertime * (isWeekend ? 17 : 15);
      
      return {
        'Empleado': emp?.name || 'Desconocido',
        'Día': diaNombre,
        'Fecha': entry.date,
        'Entrada': entry.clockIn,
        'Salida': entry.clockOut,
        'Horas Jornada': entry.totalWorkHours,
        'Horas Extras': effectiveOvertime,
        'Importe Extras (€)': euro,
        'Notas': entry.notes || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Reporte Mensual");
    
    // Generate base64 string
    const excelBase64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
    
    const monthName = today.toLocaleString('es-ES', { month: 'long' });
    const year = today.getFullYear();
    
    setIsSendingEmail(true);
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'antonioyg@gmail.com',
          subject: `Reporte Mensual WorkLog Pro - ${monthName} ${year}`,
          text: `Hola Antonio,\n\nAdjunto encontrarás el reporte mensual (${monthName} ${year}) de horas trabajadas y horas extras de tus empleados.\n\nUn saludo,\nWorkLog Pro`,
          filename: `reporte_mensual_${monthName}_${year}.xlsx`,
          content: excelBase64,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          encoding: 'base64'
        })
      });

      const result = await response.json();
      if (result.success) {
        localStorage.setItem('lastMonthlyEmailSentMonth', `${year}-${today.getMonth()}`);
        if (showSuccessAlert) alert('¡El reporte mensual ha sido enviado correctamente a antonioyg@gmail.com!');
        return true;
      } else {
        if (showSuccessAlert) alert(`No se pudo enviar el email: ${result.error}\n\nPor favor, configura las variables de entorno SMTP_HOST, SMTP_USER y SMTP_PASS.`);
        return false;
      }
    } catch (error) {
      if (showSuccessAlert) alert('Error de conexión al intentar enviar el email.');
      return false;
    } finally {
      setIsSendingEmail(false);
    }
  };

  // Auto-send on the last day of the month if not sent yet
  React.useEffect(() => {
    const today = new Date();
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    
    if (today.getDate() === lastDayOfMonth) {
      const monthKey = `${today.getFullYear()}-${today.getMonth()}`;
      const lastSent = localStorage.getItem('lastMonthlyEmailSentMonth');
      if (lastSent !== monthKey && entries.length > 0) {
        sendMonthlyEmail(false);
      }
    }
  }, [entries]);

  const handleExportMonthlyExcel = () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    firstDay.setHours(0, 0, 0, 0);
    
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    lastDay.setHours(23, 59, 59, 999);

    const monthlyEntries = entries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entryDate >= firstDay && entryDate <= lastDay;
    });

    if (monthlyEntries.length === 0) {
      alert('No hay registros para este mes.');
      return;
    }

    // Create Excel content using xlsx
    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const data = monthlyEntries.map(entry => {
      const emp = employees.find(e => e.id === entry.employeeId);
      const [y, m, d] = entry.date.split('-').map(Number);
      const entryDateObj = new Date(y, m - 1, d);
      const diaNombre = diasSemana[entryDateObj.getDay()];
      const isWeekend = entryDateObj.getDay() === 0 || entryDateObj.getDay() === 6;
      const effectiveOvertime = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
      const euro = effectiveOvertime * (isWeekend ? 17 : 15);
      
      return {
        'Empleado': emp?.name || 'Desconocido',
        'Día': diaNombre,
        'Fecha': entry.date,
        'Entrada': entry.clockIn,
        'Salida': entry.clockOut,
        'Horas Jornada': entry.totalWorkHours,
        'Horas Extras': effectiveOvertime,
        'Importe Extras (€)': euro,
        'Notas': entry.notes || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Reporte Mensual");
    
    const monthName = today.toLocaleString('es-ES', { month: 'long' });
    XLSX.writeFile(workbook, `reporte_mensual_${monthName}_${today.getFullYear()}.xlsx`);
  };

  const isLastDayOfMonth = () => {
    const today = new Date();
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    return today.getDate() === lastDay;
  };

  return (
    <div className="space-y-6">
      {isLastDayOfMonth() && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 text-indigo-800">
            <div className="bg-indigo-100 p-2 rounded-full text-indigo-600">
              <i className="fas fa-bell text-xl"></i>
            </div>
            <div>
              <h4 className="font-bold">¡Fin de Mes!</h4>
              <p className="text-sm text-indigo-600">Recuerda generar el Excel con los días trabajados de este mes.</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button 
              onClick={() => sendMonthlyEmail(true)}
              disabled={isSendingEmail}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-bold disabled:opacity-50"
            >
              <i className={`fas ${isSendingEmail ? 'fa-spinner fa-spin' : 'fa-envelope'}`}></i>
              <span>Enviar por Email</span>
            </button>
            <button 
              onClick={handleExportMonthlyExcel}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 px-5 py-2.5 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-bold"
            >
              <i className="fas fa-file-excel"></i>
              <span>Descargar Excel</span>
            </button>
          </div>
        </div>
      )}

      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Panel de Control</h2>
          <p className="text-slate-500">Resumen general de actividad y horas extras</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link 
            to="/logs?action=new"
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl shadow-lg shadow-indigo-200 transition-all active:scale-95 text-sm font-bold"
          >
            <i className="fas fa-stopwatch"></i>
            <span>NUEVA JORNADA</span>
          </Link>
          <button 
            onClick={handleExportMonthlyExcel}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-semibold"
            title="Descargar Excel Mensual"
          >
            <i className="fas fa-file-excel"></i>
            <span>Excel Mensual</span>
          </button>
          <label className="flex items-center gap-2 bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-semibold cursor-pointer">
            <i className="fas fa-file-import"></i>
            <span>Importar JSON</span>
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>
          <button 
            onClick={handleExportJSON}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-semibold"
            title="Exportar datos a JSON para backup"
          >
            <i className="fas fa-file-download"></i>
            <span>Exportar JSON</span>
          </button>
          <button 
            onClick={handleExportSQL}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-semibold"
            title="Exportar base de datos a script MySQL"
          >
            <i className="fas fa-database text-amber-400"></i>
            <span>Exportar SQL</span>
          </button>
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl shadow-sm border border-slate-200">
            <i className="fas fa-calendar-alt text-indigo-500"></i>
            <span className="text-sm font-medium">{new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 border-b-4 border-b-indigo-500">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Total Horas</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-slate-800">{stats.totalHours.toFixed(1)}</h3>
            <div className="bg-indigo-100 text-indigo-700 p-2 rounded-lg"><i className="fas fa-clock"></i></div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 border-b-4 border-b-rose-500">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Horas Extras</p>
          <div className="flex items-end justify-between">
            <div>
              <h3 className="text-3xl font-bold text-slate-800">{stats.totalOvertime.toFixed(1)}</h3>
              <p className="text-xs font-bold text-rose-500 mt-1">{stats.totalOvertimeEuro.toFixed(2)} €</p>
            </div>
            <div className="bg-rose-100 text-rose-700 p-2 rounded-lg"><i className="fas fa-fire"></i></div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 border-b-4 border-b-emerald-500">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Empleados</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-slate-800">{employees.length}</h3>
            <div className="bg-emerald-100 text-emerald-700 p-2 rounded-lg"><i className="fas fa-user-friends"></i></div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 border-b-4 border-b-amber-500">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Media Extras/Día</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-slate-800">{stats.avgOvertime.toFixed(1)}</h3>
            <div className="bg-amber-100 text-amber-700 p-2 rounded-lg"><i className="fas fa-calculator"></i></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <h4 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
              <i className="fas fa-chart-bar text-indigo-500"></i>
              Actividad Reciente (Últimos 7 días con registros)
            </h4>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                  <Tooltip 
                    cursor={{fill: '#f8fafc'}} 
                    contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                  />
                  <Bar dataKey="work" name="Horas Jornada" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={32} />
                  <Bar dataKey="extra" name="Horas Extras" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 space-y-6">
          {/* Fichaje Rápido */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-fit">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-bolt"></i>
              </div>
              <div>
                <h3 className="font-bold text-slate-800">Fichaje Rápido</h3>
                <p className="text-xs text-slate-500">Registra una jornada al instante</p>
              </div>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const employeeId = formData.get('employeeId') as string;
              const date = formData.get('date') as string;
              const clockIn = formData.get('clockIn') as string;
              const clockOut = formData.get('clockOut') as string;

              if (!employeeId || !date || !clockIn || !clockOut) {
                alert("Por favor rellena todos los campos");
                return;
              }

              const [h1, m1] = clockIn.split(':').map(Number);
              const [h2, m2] = clockOut.split(':').map(Number);
              const totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
              const hoursPresence = totalMinutes / 60;
              const workHours = Math.max(0, hoursPresence - 1);
              
              const [y, m, d] = date.split('-').map(Number);
              const day = new Date(y, m - 1, d).getDay();
              const isWeekend = day === 0 || day === 6;
              
              const overtime = isWeekend ? workHours : Math.max(0, workHours - 8);
              const weekendHours = isWeekend ? workHours : 0;

              const entry: TimeEntry = {
                id: Date.now().toString(),
                employeeId,
                date,
                clockIn,
                clockOut,
                totalWorkHours: workHours,
                overtimeHours: overtime,
                weekendHours: weekendHours,
                notes: ''
              };

              db.saveEntry(entry);
              alert("¡Jornada registrada correctamente!");
              if (onUpdate) {
                onUpdate();
              } else {
                window.location.reload();
              }
              e.currentTarget.reset();
            }} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Empleado</label>
                <select name="employeeId" className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all">
                  <option value="">Seleccionar...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Fecha</label>
                <input type="date" name="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Entrada</label>
                  <input type="time" name="clockIn" defaultValue="08:00" className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Salida</label>
                  <input type="time" name="clockOut" defaultValue="17:00" className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none transition-all" />
                </div>
              </div>
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-indigo-100 transition-all active:scale-95 text-sm">
                REGISTRAR AHORA
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <h4 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
          <i className="fas fa-calendar-check text-emerald-500"></i>
          Resumen Mensual por Empleado
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Mes / Año</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Empleado</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">H. Ordinarias</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">H. Extras</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Importe Extras</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Mes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyStats.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400 italic">No hay datos suficientes para generar el resumen mensual.</td>
                </tr>
              ) : (
                monthlyStats.map(([month, emps]: [string, any]) => (
                  Object.entries(emps as Record<string, any>).map(([empName, data]: [string, any], idx) => (
                    <tr key={`${month}-${empName}`} className="hover:bg-slate-50/50 transition-colors">
                      {idx === 0 && (
                        <td className="px-6 py-4 whitespace-nowrap font-black text-indigo-600 text-xs" rowSpan={Object.keys(emps).length}>
                          {month}
                        </td>
                      )}
                      <td className="px-6 py-4 text-sm font-bold text-slate-700">{empName}</td>
                      <td className="px-6 py-4 text-sm text-slate-600 font-medium">{(data.work as number).toFixed(1)}h</td>
                      <td className="px-6 py-4">
                        <span className={`text-sm font-bold ${(data.extra as number) > 0 ? 'text-rose-500' : 'text-slate-400'}`}>
                          {(data.extra as number) > 0 ? `+${(data.extra as number).toFixed(1)}h` : '0.0h'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-sm font-bold ${(data.extraEuro as number) > 0 ? 'text-slate-700' : 'text-slate-400'}`}>
                          {(data.extraEuro as number).toFixed(2)}€
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-lg text-xs font-black">
                          {((data.work as number) + (data.extra as number)).toFixed(1)}h
                        </span>
                      </td>
                    </tr>
                  ))
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
