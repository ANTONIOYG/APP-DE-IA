
import React, { useState, useMemo } from 'react';
import { Employee, TimeEntry } from '../types';

interface Props {
  employees: Employee[];
  entries: TimeEntry[];
}

const EmployeeMonthlyReport: React.FC<Props> = ({ employees, entries }) => {
  const now = new Date();
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(employees[0]?.id || '');
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const months = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];

  const years = useMemo(() => {
    const startYear = 2026;
    const currentYear = new Date().getFullYear();
    const yearsArr = [];
    for (let y = currentYear; y >= startYear; y--) {
      yearsArr.push(y);
    }
    return yearsArr;
  }, []);

  const filteredData = useMemo(() => {
    if (!selectedEmployeeId) return { monthlyEntries: [], totals: { work: 0, extra: 0, days: 0 } };

    const monthlyEntries = entries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entry.employeeId === selectedEmployeeId && 
             entryDate.getMonth() === selectedMonth && 
             entryDate.getFullYear() === selectedYear;
    }).sort((a, b) => a.date.localeCompare(b.date));

    const totals = monthlyEntries.reduce((acc, curr) => ({
      work: acc.work + curr.totalWorkHours,
      extra: acc.extra + curr.overtimeHours,
      days: acc.days + 1
    }), { work: 0, extra: 0, days: 0 });

    return { monthlyEntries, totals };
  }, [selectedEmployeeId, selectedMonth, selectedYear, entries]);

  const selectedEmployee = employees.find(e => e.id === selectedEmployeeId);

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Informes Mensuales</h2>
          <p className="text-slate-500">Consulta el desglose de horas por empleado y mes</p>
        </div>
      </header>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-wrap gap-4 items-end">
        <div className="flex-1 min-w-[200px] space-y-1">
          <label className="text-xs font-bold text-slate-400 uppercase">Empleado</label>
          <select 
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
          >
            <option value="">Selecciona un empleado...</option>
            {employees.map(emp => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </div>
        <div className="w-full sm:w-40 space-y-1">
          <label className="text-xs font-bold text-slate-400 uppercase">Mes</label>
          <select 
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
          >
            {months.map((name, idx) => (
              <option key={name} value={idx}>{name}</option>
            ))}
          </select>
        </div>
        <div className="w-full sm:w-32 space-y-1">
          <label className="text-xs font-bold text-slate-400 uppercase">Año</label>
          <select 
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value))}
          >
            {years.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <button 
          onClick={() => window.print()}
          className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors"
          title="Imprimir Informe"
        >
          <i className="fas fa-print"></i>
        </button>
      </div>

      {selectedEmployeeId ? (
        <>
          {/* Monthly Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-xs font-bold text-slate-400 uppercase mb-2">Total Jornada</p>
              <h3 className="text-3xl font-bold text-indigo-600">{filteredData.totals.work.toFixed(1)} <span className="text-lg">h</span></h3>
              <p className="text-xs text-slate-400 mt-1">en {filteredData.totals.days} días trabajados</p>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-xs font-bold text-slate-400 uppercase mb-2">Total Extras</p>
              <h3 className="text-3xl font-bold text-rose-500">{filteredData.totals.extra.toFixed(1)} <span className="text-lg">h</span></h3>
              <p className="text-xs text-slate-400 mt-1">acumuladas este mes</p>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-xs font-bold text-slate-400 uppercase mb-2">Media Diaria</p>
              <h3 className="text-3xl font-bold text-emerald-600">
                {filteredData.totals.days > 0 ? (filteredData.totals.work / filteredData.totals.days).toFixed(1) : '0'} <span className="text-lg">h</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">promedio por jornada</p>
            </div>
          </div>

          {/* Details Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
              <h4 className="font-bold text-slate-800">Desglose Diario - {months[selectedMonth]} {selectedYear}</h4>
              <span className="text-xs font-medium text-slate-500">{selectedEmployee?.name}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Fecha</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Entrada / Salida</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">H. Jornada</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">H. Extras</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Notas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredData.monthlyEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                        No hay registros para este periodo.
                      </td>
                    </tr>
                  ) : (
                    filteredData.monthlyEntries.map(entry => (
                      <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-700">
                          {new Date(entry.date).toLocaleDateString('es-ES', { day: 'numeric', weekday: 'short' })}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-xs font-mono bg-slate-100 px-2 py-1 rounded">{entry.clockIn} - {entry.clockOut}</span>
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-800">
                          {entry.totalWorkHours.toFixed(1)} h
                        </td>
                        <td className="px-6 py-4">
                          {entry.overtimeHours > 0 ? (
                            <span className="text-rose-600 font-bold">+{entry.overtimeHours.toFixed(1)} h</span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500 italic max-w-xs truncate">
                          {entry.notes || '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="py-20 bg-white border border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-slate-400">
          <i className="fas fa-file-invoice text-5xl mb-4"></i>
          <p>Selecciona un empleado para generar el informe</p>
        </div>
      )}
    </div>
  );
};

export default EmployeeMonthlyReport;
