
import React, { useState, useMemo } from 'react';
import { Employee, TimeEntry, isWeekendOrHoliday } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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
    const startYear = 2023;
    const currentYear = new Date().getFullYear();
    const yearsArr = [];
    for (let y = currentYear; y >= startYear; y--) {
      yearsArr.push(y);
    }
    return yearsArr;
  }, []);

  const filteredData = useMemo(() => {
    if (!selectedEmployeeId) return { monthlyEntries: [], totals: { work: 0, extra: 0, days: 0, weekdayExtra: 0, weekendWork: 0, weekdayExtraEuro: 0, weekendExtraEuro: 0, totalExtraEuro: 0 } };

    const monthlyEntries = entries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entry.employeeId === selectedEmployeeId && 
             entryDate.getMonth() === selectedMonth && 
             entryDate.getFullYear() === selectedYear;
    }).sort((a, b) => a.date.localeCompare(b.date));

    const totals = monthlyEntries.reduce((acc, curr) => {
      const isWeekend = isWeekendOrHoliday(curr.date, curr.notes);
      
      // Recalculate overtime for weekends to ensure consistency with new rules
      const effectiveOvertime = isWeekend ? curr.totalWorkHours : curr.overtimeHours;
      
      const weekdayExtra = !isWeekend ? curr.overtimeHours : 0;
      const weekendWork = isWeekend ? curr.totalWorkHours : 0;
      
      const weekdayEuro = weekdayExtra * 15;
      const weekendEuro = weekendWork * 17;

      return {
        work: acc.work + curr.totalWorkHours,
        extra: acc.extra + effectiveOvertime,
        days: acc.days + 1,
        weekdayExtra: acc.weekdayExtra + weekdayExtra,
        weekendWork: acc.weekendWork + weekendWork,
        weekdayExtraEuro: acc.weekdayExtraEuro + weekdayEuro,
        weekendExtraEuro: acc.weekendExtraEuro + weekendEuro,
        totalExtraEuro: acc.totalExtraEuro + weekdayEuro + weekendEuro
      };
    }, { work: 0, extra: 0, days: 0, weekdayExtra: 0, weekendWork: 0, weekdayExtraEuro: 0, weekendExtraEuro: 0, totalExtraEuro: 0 });

    return { monthlyEntries, totals };
  }, [selectedEmployeeId, selectedMonth, selectedYear, entries]);

  const selectedEmployee = employees.find(e => e.id === selectedEmployeeId);

  const handleExportPDF = () => {
    if (!selectedEmployee) return;

    const doc = new jsPDF();
    const monthName = months[selectedMonth];
    
    // Title
    doc.setFontSize(20);
    doc.text('Informe Mensual de Control Horario', 14, 22);
    
    // Employee Info
    doc.setFontSize(12);
    doc.text(`Empleado: ${selectedEmployee.name}`, 14, 32);
    doc.text(`Periodo: ${monthName} ${selectedYear}`, 14, 40);

    // Summary Box
    doc.setFontSize(10);
    doc.text(`Total Jornada: ${filteredData.totals.work.toFixed(1)} h`, 14, 50);
    doc.text(`Total Extras: ${filteredData.totals.extra.toFixed(1)} h`, 14, 56);
    doc.text(`Pago Total Extras: ${filteredData.totals.totalExtraEuro.toFixed(2)} €`, 14, 62);
    
    // Table
    const tableColumn = ["Fecha", "Entrada/Salida", "H. Jornada", "H. Extras", "Importe", "Notas"];
    const tableRows: any[] = [];

    filteredData.monthlyEntries.forEach(entry => {
      const [y, m, d] = entry.date.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      const isWeekend = isWeekendOrHoliday(entry.date, entry.notes);
      const effectiveOvertime = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
      const isRealWeekend = date.getDay() === 0 || date.getDay() === 6;
      const dateStr = date.toLocaleDateString('es-ES', { day: 'numeric', weekday: 'short' }) + (isWeekend ? (isRealWeekend ? ' (Fin de semana)' : ' (Festivo)') : '');
      const timeStr = `${entry.clockIn} - ${entry.clockOut}`;
      const importeStr = effectiveOvertime > 0 ? `${(effectiveOvertime * (isWeekend ? 17 : 15)).toFixed(2)} €` : '-';
      
      const rowData = [
        dateStr,
        timeStr,
        `${entry.totalWorkHours.toFixed(1)} h`,
        effectiveOvertime > 0 ? `+${effectiveOvertime.toFixed(1)} h` : '-',
        importeStr,
        entry.notes || '-'
      ];
      tableRows.push(rowData);
    });

    autoTable(doc, {
      startY: 70,
      head: [tableColumn],
      body: tableRows,
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [79, 70, 229] },
    });

    doc.save(`informe_${selectedEmployee.name.replace(/\s+/g, '_')}_${monthName}_${selectedYear}.pdf`);
  };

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
        <div className="flex gap-2">
          <button 
            onClick={() => window.print()}
            className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center w-10"
            title="Imprimir Informe"
          >
            <i className="fas fa-print"></i>
          </button>
          <button 
            onClick={handleExportPDF}
            className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 px-4 font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            title="Exportar a PDF"
            disabled={!selectedEmployee}
          >
            <i className="fas fa-file-pdf"></i>
            Exportar PDF
          </button>
        </div>
      </div>

      {selectedEmployeeId ? (
        <>
          {/* Monthly Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Total Jornada</p>
              <h3 className="text-xl font-bold text-indigo-600">{filteredData.totals.work.toFixed(1)} <span className="text-xs">h</span></h3>
              <p className="text-[10px] text-slate-400 mt-1">en {filteredData.totals.days} días</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Total Extras</p>
              <h3 className="text-xl font-bold text-rose-500">{filteredData.totals.extra.toFixed(1)} <span className="text-xs">h</span></h3>
              <p className="text-[10px] text-rose-400 font-bold mt-1">{filteredData.totals.totalExtraEuro.toFixed(2)} €</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 text-center bg-indigo-50/30 border-indigo-100/50">
              <p className="text-[10px] font-bold text-indigo-500 uppercase mb-1">Extras L-V</p>
              <h3 className="text-xl font-bold text-indigo-700">{filteredData.totals.weekdayExtra.toFixed(1)} <span className="text-xs">h</span></h3>
              <p className="text-[10px] text-indigo-400 font-bold mt-1">{filteredData.totals.weekdayExtraEuro.toFixed(2)} €</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 text-center bg-emerald-50/30 border-emerald-100/50">
              <p className="text-[10px] font-bold text-emerald-500 uppercase mb-1">Horas S-D</p>
              <h3 className="text-xl font-bold text-emerald-700">{filteredData.totals.weekendWork.toFixed(1)} <span className="text-xs">h</span></h3>
              <p className="text-[10px] text-emerald-400 font-bold mt-1">{filteredData.totals.weekendExtraEuro.toFixed(2)} €</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Pago Total Extras</p>
              <h3 className="text-xl font-black text-slate-800">{filteredData.totals.totalExtraEuro.toFixed(2)} <span className="text-xs">€</span></h3>
              <p className="text-[10px] text-slate-400 mt-1">L-V (15€) + S-D (17€)</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Media Diaria</p>
              <h3 className="text-xl font-bold text-slate-700">
                {filteredData.totals.days > 0 ? (filteredData.totals.work / filteredData.totals.days).toFixed(1) : '0'} <span className="text-xs">h</span>
              </h3>
              <p className="text-[10px] text-slate-400 mt-1">promedio</p>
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
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Importe</th>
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
                    filteredData.monthlyEntries.map(entry => {
                      const [y, m, d] = entry.date.split('-').map(Number);
                      const date = new Date(y, m - 1, d);
                      const isWeekend = isWeekendOrHoliday(entry.date, entry.notes);
                      const effectiveOvertime = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
                      const isRealWeekend = date.getDay() === 0 || date.getDay() === 6;
                      const label = isRealWeekend ? 'Fin de semana' : 'Festivo';
                      return (
                        <tr key={entry.id} className={`hover:bg-slate-50 transition-colors ${isWeekend ? 'bg-amber-50/30' : ''}`}>
                          <td className="px-6 py-4 font-medium text-slate-700">
                            <div className="flex flex-col">
                              <span>{date.toLocaleDateString('es-ES', { day: 'numeric', weekday: 'short' })}</span>
                              {isWeekend && <span className="text-[10px] font-bold text-amber-600 uppercase">{label}</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-xs font-mono bg-slate-100 px-2 py-1 rounded">{entry.clockIn} - {entry.clockOut}</span>
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-800">
                            {entry.totalWorkHours.toFixed(1)} h
                          </td>
                          <td className="px-6 py-4">
                            {effectiveOvertime > 0 ? (
                              <span className="text-rose-600 font-bold">+{effectiveOvertime.toFixed(1)} h</span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-700">
                            {effectiveOvertime > 0 ? (
                              <span>{(effectiveOvertime * (isWeekend ? 17 : 15)).toFixed(2)} €</span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-500 italic max-w-xs truncate">
                            {entry.notes || '-'}
                          </td>
                        </tr>
                      );
                    })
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
