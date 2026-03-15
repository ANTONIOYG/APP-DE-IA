
import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Employee, TimeEntry } from '../types';
import { getWorkInsights } from '../geminiService';
import { db } from '../DB/db';

interface Props {
  employees: Employee[];
  entries: TimeEntry[];
}

const Dashboard: React.FC<Props> = ({ employees, entries }) => {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [insights, setInsights] = useState<string>('');
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);

  const stats = useMemo(() => {
    const totalHours = entries.reduce((acc, curr) => acc + curr.totalWorkHours, 0);
    const totalOvertime = entries.reduce((acc, curr) => acc + curr.overtimeHours, 0);
    const avgOvertime = entries.length > 0 ? totalOvertime / entries.length : 0;
    
    const last7Days = Array.from(new Set(entries.map(e => e.date))).sort().slice(-7);
    const chartData = last7Days.map((date: string) => {
      const dayEntries = entries.filter(e => e.date === date);
      return {
        name: date.split('-').slice(1).join('/'),
        work: dayEntries.reduce((acc, curr) => acc + curr.totalWorkHours, 0),
        extra: dayEntries.reduce((acc, curr) => acc + curr.overtimeHours, 0),
      };
    });

    return { totalHours, totalOvertime, avgOvertime, chartData };
  }, [entries]);

  const monthlyStats = useMemo(() => {
    const grouped: Record<string, Record<string, { work: number; extra: number }>> = {};
    
    entries.forEach(entry => {
      const [year, month] = entry.date.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1);
      const monthName = date.toLocaleString('es-ES', { month: 'long' }).toUpperCase();
      const monthKey = `${monthName} ${year}`;
      
      const emp = employees.find(e => e.id === entry.employeeId);
      const empName = emp?.name || 'Desconocido';
      
      if (!grouped[monthKey]) grouped[monthKey] = {};
      if (!grouped[monthKey][empName]) grouped[monthKey][empName] = { work: 0, extra: 0 };
      
      grouped[monthKey][empName].work += entry.totalWorkHours;
      grouped[monthKey][empName].extra += entry.overtimeHours;
    });
    
    // Sort months descending
    return Object.entries(grouped).sort((a, b) => {
      const [monthA, yearA] = a[0].split(' ');
      const [monthB, yearB] = b[0].split(' ');
      if (yearA !== yearB) return parseInt(yearB) - parseInt(yearA);
      const months = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
      return months.indexOf(monthB) - months.indexOf(monthA);
    }) as [string, Record<string, { work: number; extra: number }>][];
  }, [entries, employees]);

  const handleFetchInsights = async () => {
    if (!selectedEmployeeId) return;
    setIsLoadingInsights(true);
    const employee = employees.find(e => e.id === selectedEmployeeId);
    const employeeEntries = entries.filter(e => e.employeeId === selectedEmployeeId);
    if (employee) {
      const text = await getWorkInsights(employee, employeeEntries);
      setInsights(text || "Sin insights disponibles.");
    }
    setIsLoadingInsights(false);
  };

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

  const sendWeeklyEmail = async (showSuccessAlert = false) => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diffToMonday = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    
    const monday = new Date(today.getFullYear(), today.getMonth(), diffToMonday);
    monday.setHours(0, 0, 0, 0);
    
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const weeklyEntries = entries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entryDate >= monday && entryDate <= sunday;
    });

    if (weeklyEntries.length === 0) {
      if (showSuccessAlert) alert('No hay registros para esta semana.');
      return false;
    }

    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const headers = ['Empleado', 'Día', 'Fecha', 'Entrada', 'Salida', 'Horas Jornada', 'Horas Extras', 'Notas'];
    const rows = weeklyEntries.map(entry => {
      const emp = employees.find(e => e.id === entry.employeeId);
      const entryDateObj = new Date(entry.date);
      const diaNombre = diasSemana[entryDateObj.getDay()];
      
      return [
        `"${emp?.name || 'Desconocido'}"`,
        `"${diaNombre}"`,
        `"${entry.date}"`,
        `"${entry.clockIn}"`,
        `"${entry.clockOut}"`,
        `"${entry.totalWorkHours.toFixed(2)}"`,
        `"${entry.overtimeHours.toFixed(2)}"`,
        `"${(entry.notes || '').replace(/"/g, '""')}"`
      ].join(';');
    });

    const csvContent = [headers.join(';'), ...rows].join('\n');
    const todayStr = today.toISOString().split('T')[0];
    
    setIsSendingEmail(true);
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'antonioyg@gmail.com',
          subject: `Reporte Semanal WorkLog Pro - ${monday.toISOString().split('T')[0]} al ${sunday.toISOString().split('T')[0]}`,
          text: 'Hola Antonio,\n\nAdjunto encontrarás el reporte semanal de horas trabajadas y horas extras de tus empleados.\n\nUn saludo,\nWorkLog Pro',
          filename: `reporte_semanal_${todayStr}.csv`,
          csvContent: csvContent
        })
      });

      const result = await response.json();
      if (result.success) {
        localStorage.setItem('lastWeeklyEmailSentDate', todayStr);
        if (showSuccessAlert) alert('¡El reporte ha sido enviado correctamente a antonioyg@gmail.com!');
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

  // Auto-send on Friday if not sent yet
  React.useEffect(() => {
    const today = new Date();
    if (today.getDay() === 5) { // 5 is Friday
      const todayStr = today.toISOString().split('T')[0];
      const lastSent = localStorage.getItem('lastWeeklyEmailSentDate');
      if (lastSent !== todayStr && entries.length > 0) {
        // Attempt to send automatically in the background
        sendWeeklyEmail(false);
      }
    }
  }, [entries]);

  const handleExportWeeklyExcel = () => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 is Sunday, 1 is Monday... 5 is Friday
    const diffToMonday = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    
    // Create a new date object for Monday to avoid mutating 'today'
    const monday = new Date(today.getFullYear(), today.getMonth(), diffToMonday);
    monday.setHours(0, 0, 0, 0);
    
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const weeklyEntries = entries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entryDate >= monday && entryDate <= sunday;
    });

    if (weeklyEntries.length === 0) {
      alert('No hay registros para esta semana.');
      return;
    }

    // Create CSV content
    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const headers = ['Empleado', 'Día', 'Fecha', 'Entrada', 'Salida', 'Horas Jornada', 'Horas Extras', 'Notas'];
    const rows = weeklyEntries.map(entry => {
      const emp = employees.find(e => e.id === entry.employeeId);
      const entryDateObj = new Date(entry.date);
      const diaNombre = diasSemana[entryDateObj.getDay()];
      
      return [
        `"${emp?.name || 'Desconocido'}"`,
        `"${diaNombre}"`,
        `"${entry.date}"`,
        `"${entry.clockIn}"`,
        `"${entry.clockOut}"`,
        `"${entry.totalWorkHours.toFixed(2)}"`,
        `"${entry.overtimeHours.toFixed(2)}"`,
        `"${(entry.notes || '').replace(/"/g, '""')}"`
      ].join(';'); // Use semicolon for Excel compatibility in some regions, or comma. Let's use semicolon as it's common in Spain/Europe
    });

    const csvContent = [headers.join(';'), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' }); // \uFEFF for BOM (Excel UTF-8)
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte_semanal_${monday.toISOString().split('T')[0]}_al_${sunday.toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isFriday = new Date().getDay() === 5;

  return (
    <div className="space-y-6">
      {isFriday && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 text-indigo-800">
            <div className="bg-indigo-100 p-2 rounded-full text-indigo-600">
              <i className="fas fa-bell text-xl"></i>
            </div>
            <div>
              <h4 className="font-bold">¡Hoy es Viernes!</h4>
              <p className="text-sm text-indigo-600">Recuerda generar el Excel con los días trabajados de esta semana.</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button 
              onClick={() => sendWeeklyEmail(true)}
              disabled={isSendingEmail}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-bold disabled:opacity-50"
            >
              <i className={`fas ${isSendingEmail ? 'fa-spinner fa-spin' : 'fa-envelope'}`}></i>
              <span>Enviar por Email</span>
            </button>
            <button 
              onClick={handleExportWeeklyExcel}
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
          <button 
            onClick={handleExportWeeklyExcel}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl shadow-sm transition-all active:scale-95 text-sm font-semibold"
            title="Descargar Excel Semanal"
          >
            <i className="fas fa-file-excel"></i>
            <span>Excel Semanal</span>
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
            <h3 className="text-3xl font-bold text-slate-800">{stats.totalOvertime.toFixed(1)}</h3>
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
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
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

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
          <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <i className="fas fa-brain text-purple-500"></i>
            IA Insights de Salud Laboral
          </h4>
          <div className="flex-1 overflow-y-auto space-y-4">
            <div className="space-y-3">
              <label className="text-sm font-medium text-slate-600">Seleccionar Empleado</label>
              <select 
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
              >
                <option value="">Seleccione...</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
              <button 
                onClick={handleFetchInsights}
                disabled={!selectedEmployeeId || isLoadingInsights}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoadingInsights ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i> Analizando...
                  </>
                ) : (
                  <>Generar Consejos</>
                )}
              </button>
            </div>
            
            <div className="p-4 bg-purple-50 rounded-xl border border-purple-100 min-h-[150px]">
              {insights ? (
                <p className="text-xs text-purple-900 leading-relaxed whitespace-pre-line">{insights}</p>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <i className="fas fa-lightbulb text-purple-300 text-3xl mb-2"></i>
                  <p className="text-xs text-purple-400">Selecciona un empleado para ver recomendaciones personalizadas sobre su jornada.</p>
                </div>
              )}
            </div>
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
