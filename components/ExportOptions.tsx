import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Employee, TimeEntry, User, isWeekendOrHoliday } from '../types';
import { db } from '../DB/db';

interface Props {
  employees: Employee[];
  entries: TimeEntry[];
  user: User;
  accessToken?: string | null;
  onUpdate?: () => void;
}

const ExportOptions: React.FC<Props> = ({ employees, entries, user, accessToken, onUpdate }) => {
  if (user.role !== 'admin') {
    return (
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 text-center max-w-lg mx-auto my-12 space-y-4">
        <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center text-2xl mx-auto">
          <i className="fas fa-lock"></i>
        </div>
        <h3 className="text-xl font-bold text-slate-800">Acceso Restringido</h3>
        <p className="text-slate-500 text-sm">La sección de exportación e informes avanzados está reservada exclusivamente para administradores.</p>
        <div>
          <Link to="/" className="inline-block bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all">
            Volver al Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('all');
  const [targetEmail, setTargetEmail] = useState<string>('antonioyg@gmail.com');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const months = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list = [];
    for (let y = currentYear; y >= 2023; y--) list.push(y);
    return list;
  }, []);

  // Filter entries based on month, year, employee
  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      const [y, m] = entry.date.split('-').map(Number);
      const matchesMonth = (m - 1) === selectedMonth;
      const matchesYear = y === selectedYear;
      const matchesEmployee = selectedEmployeeId === 'all' || entry.employeeId === selectedEmployeeId;
      return matchesMonth && matchesYear && matchesEmployee;
    }).sort((a, b) => a.date.localeCompare(b.date));
  }, [entries, selectedMonth, selectedYear, selectedEmployeeId]);

  // Statistics for selected filter
  const filterStats = useMemo(() => {
    let totalWork = 0;
    let totalExtra = 0;
    let totalExtraEuro = 0;

    filteredEntries.forEach(entry => {
      const isWeekend = isWeekendOrHoliday(entry.date, entry.notes);
      const effectiveExtra = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
      const euro = effectiveExtra * (isWeekend ? 17 : 15);

      totalWork += entry.totalWorkHours;
      totalExtra += effectiveExtra;
      totalExtraEuro += euro;
    });

    return {
      count: filteredEntries.length,
      totalWork,
      totalExtra,
      totalExtraEuro
    };
  }, [filteredEntries]);

  // Helper function to prepare rows for Excel / CSV
  const getFormattedDataForExport = (entriesToExport: TimeEntry[]) => {
    const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    return entriesToExport.map(entry => {
      const emp = employees.find(e => e.id === entry.employeeId);
      const [y, m, d] = entry.date.split('-').map(Number);
      const entryDateObj = new Date(y, m - 1, d);
      const diaNombre = diasSemana[entryDateObj.getDay()];
      const isWeekend = isWeekendOrHoliday(entry.date, entry.notes);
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
  };

  // 1. Export Monthly Excel
  const handleExportMonthlyExcel = () => {
    if (filteredEntries.length === 0) {
      alert('No hay registros para exportar en el periodo seleccionado.');
      return;
    }

    const data = getFormattedDataForExport(filteredEntries);
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    const monthName = months[selectedMonth];
    XLSX.utils.book_append_sheet(workbook, worksheet, `Reporte ${monthName}`);
    
    XLSX.writeFile(workbook, `worklog_${monthName.toLowerCase()}_${selectedYear}.xlsx`);
    setStatusMessage({ type: 'success', text: `Descargado archivo Excel para ${monthName} ${selectedYear}` });
  };

  // 2. Export All Excel
  const handleExportAllExcel = () => {
    if (entries.length === 0) {
      alert('No hay ningún registro almacenado.');
      return;
    }

    const data = getFormattedDataForExport(entries);
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Todos los Registros");
    
    XLSX.writeFile(workbook, `worklog_completo_${new Date().toISOString().split('T')[0]}.xlsx`);
    setStatusMessage({ type: 'success', text: 'Descargado archivo Excel completo con todos los registros' });
  };

  // 3. Export CSV
  const handleExportCSV = () => {
    if (filteredEntries.length === 0) {
      alert('No hay registros para el periodo seleccionado.');
      return;
    }

    const data = getFormattedDataForExport(filteredEntries);
    const worksheet = XLSX.utils.json_to_sheet(data);
    const csvContent = XLSX.utils.sheet_to_csv(worksheet);
    const monthName = months[selectedMonth];

    // Add BOM for UTF-8 in Excel
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `worklog_${monthName.toLowerCase()}_${selectedYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setStatusMessage({ type: 'success', text: `Descargado archivo CSV para ${monthName} ${selectedYear}` });
  };

  // 4. Export PDF
  const handleExportPDF = () => {
    if (filteredEntries.length === 0) {
      alert('No hay registros en el periodo seleccionado para generar el PDF.');
      return;
    }

    const doc = new jsPDF();
    const monthName = months[selectedMonth];
    const empName = selectedEmployeeId === 'all' ? 'Todos los empleados' : employees.find(e => e.id === selectedEmployeeId)?.name;

    // Document Header
    doc.setFontSize(20);
    doc.setTextColor(30, 41, 59); // Slate-800
    doc.text('Informe de Control Horario y Jornada', 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // Slate-500
    doc.text(`Generado el: ${new Date().toLocaleDateString('es-ES')} | WorkLog Pro`, 14, 28);

    doc.setFontSize(11);
    doc.setTextColor(51, 65, 85);
    doc.text(`Periodo: ${monthName} ${selectedYear}`, 14, 38);
    doc.text(`Empleado: ${empName}`, 14, 44);

    // Summary Totals
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 50, 182, 22, 3, 3, 'F');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`Total Jornada: ${filterStats.totalWork.toFixed(1)} hrs`, 20, 60);
    doc.text(`Total Horas Extras: ${filterStats.totalExtra.toFixed(1)} hrs`, 80, 60);
    doc.text(`Importe Extras: ${filterStats.totalExtraEuro.toFixed(2)} €`, 140, 60);

    // Table
    const tableColumn = ["Fecha", "Empleado", "Entrada/Salida", "H. Jornada", "H. Extras", "Importe (€)", "Notas"];
    const tableRows: any[] = [];

    filteredEntries.forEach(entry => {
      const emp = employees.find(e => e.id === entry.employeeId);
      const isWeekend = isWeekendOrHoliday(entry.date, entry.notes);
      const effectiveExtra = isWeekend ? entry.totalWorkHours : entry.overtimeHours;
      const euro = effectiveExtra * (isWeekend ? 17 : 15);

      tableRows.push([
        entry.date,
        emp?.name || 'N/A',
        `${entry.clockIn} - ${entry.clockOut}`,
        `${entry.totalWorkHours}h`,
        effectiveExtra > 0 ? `+${effectiveExtra}h` : '0h',
        `${euro.toFixed(2)}€`,
        entry.notes || '-'
      ]);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 78,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 3 },
      alternateRowStyles: { fillColor: [249, 250, 251] }
    });

    doc.save(`reporte_${monthName.toLowerCase()}_${selectedYear}.pdf`);
    setStatusMessage({ type: 'success', text: `Documento PDF generado para ${monthName} ${selectedYear}` });
  };

  // 5. Send Monthly Email (Gmail API / SMTP)
  const handleSendEmail = async () => {
    if (filteredEntries.length === 0) {
      alert('No hay registros en el periodo seleccionado para enviar por email.');
      return;
    }

    setIsSendingEmail(true);
    setStatusMessage({ type: 'info', text: 'Generando reporte y conectando con el servidor de correo...' });

    try {
      const data = getFormattedDataForExport(filteredEntries);
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      const monthName = months[selectedMonth];
      XLSX.utils.book_append_sheet(workbook, worksheet, "Reporte Mensual");

      const excelBase64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });

      const isGmail = !!accessToken;
      const endpoint = isGmail ? '/api/send-gmail' : '/api/send-email';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isGmail) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: targetEmail,
          subject: `Reporte WorkLog Pro - ${monthName} ${selectedYear}`,
          text: `Hola,\n\nAdjunto encontrarás el reporte de horas trabajadas y extras correspondiente a ${monthName} ${selectedYear}.\n\nResumen:\n- Registros: ${filterStats.count}\n- Horas Totales: ${filterStats.totalWork.toFixed(1)} h\n- Horas Extras: ${filterStats.totalExtra.toFixed(1)} h\n- Importe Extras: ${filterStats.totalExtraEuro.toFixed(2)} €\n\nSaludos,\nWorkLog Pro`,
          filename: `reporte_${monthName.toLowerCase()}_${selectedYear}.xlsx`,
          content: excelBase64,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          encoding: 'base64'
        })
      });

      const result = await response.json();
      if (result.success) {
        setStatusMessage({
          type: 'success',
          text: `¡Reporte enviado con éxito vía ${isGmail ? 'Gmail' : 'Email SMTP'} a ${targetEmail}!`
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: `Error al enviar correo: ${result.error || 'Verifica la configuración de email.'}`
        });
      }
    } catch (err: any) {
      console.error(err);
      setStatusMessage({ type: 'error', text: 'Error de red o conexión al intentar enviar el email.' });
    } finally {
      setIsSendingEmail(false);
    }
  };

  // 6. Send WhatsApp Summary
  const handleSendWhatsApp = async () => {
    if (filteredEntries.length === 0) {
      alert('No hay registros para el periodo seleccionado.');
      return;
    }

    setIsSendingWhatsApp(true);
    setStatusMessage({ type: 'info', text: 'Enviando resumen por WhatsApp...' });

    try {
      const monthName = months[selectedMonth];
      const messageText = `📊 *WorkLog Pro - Resumen ${monthName} ${selectedYear}*\n\n` +
        `👤 *Empleado/s:* ${selectedEmployeeId === 'all' ? 'Todos' : employees.find(e => e.id === selectedEmployeeId)?.name}\n` +
        `⏱️ *Total Horas:* ${filterStats.totalWork.toFixed(1)} hrs\n` +
        `🔥 *Horas Extras:* ${filterStats.totalExtra.toFixed(1)} hrs\n` +
        `💶 *Importe Extras:* ${filterStats.totalExtraEuro.toFixed(2)} €\n` +
        `📝 *Registros:* ${filterStats.count} días`;

      const response = await fetch('/api/send-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText })
      });

      const result = await response.json();
      if (result.success) {
        setStatusMessage({ type: 'success', text: '¡Notificación de WhatsApp enviada correctamente!' });
      } else {
        setStatusMessage({ type: 'error', text: `Twilio Error: ${result.error}` });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: 'Error al conectar con la API de WhatsApp.' });
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  // 7. Backup Options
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
    setStatusMessage({ type: 'success', text: 'Backup en formato JSON generado y descargado' });
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (confirm('¿Estás seguro de importar estos datos? Se restaurarán los empleados y jornadas en el sistema.')) {
          db.importData(json);
          if (onUpdate) onUpdate();
          setStatusMessage({ type: 'success', text: '¡Datos importados correctamente en el sistema!' });
        }
      } catch (err) {
        setStatusMessage({ type: 'error', text: 'Error al importar el archivo JSON. Verifica el formato.' });
      }
    };
    reader.readAsText(file);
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
    setStatusMessage({ type: 'success', text: 'Volcado SQL generado y descargado para servidor MySQL/CloudSQL' });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
        <div>
          <div className="flex items-center gap-2 text-xs font-black text-indigo-600 uppercase tracking-widest mb-1">
            <Link to="/" className="hover:underline flex items-center gap-1">
              <i className="fas fa-arrow-left"></i> Dashboard
            </Link>
            <span>/</span>
            <span>Centro de Exportación</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
              <i className="fas fa-file-export text-xl"></i>
            </div>
            <span>Opciones de Exportación e Informes</span>
          </h2>
          <p className="text-slate-500 text-sm mt-1">
            Genera hojas de cálculo Excel, informes en PDF, envía reportes por correo/WhatsApp y gestiona copias de seguridad.
          </p>
        </div>

        <Link
          to="/"
          className="self-start md:self-auto flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95"
        >
          <i className="fas fa-columns"></i>
          <span>Volver al Dashboard</span>
        </Link>
      </header>

      {/* Notifications / Alert Banner */}
      {statusMessage && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm font-semibold transition-all ${
          statusMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
          statusMessage.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' :
          'bg-indigo-50 border-indigo-200 text-indigo-800'
        }`}>
          <div className="flex items-center gap-2">
            <i className={`fas ${
              statusMessage.type === 'success' ? 'fa-check-circle text-emerald-600' :
              statusMessage.type === 'error' ? 'fa-exclamation-circle text-rose-600' :
              'fa-info-circle text-indigo-600'
            } text-lg`}></i>
            <span>{statusMessage.text}</span>
          </div>
          <button 
            onClick={() => setStatusMessage(null)} 
            className="text-slate-400 hover:text-slate-600 text-sm"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Filter Panel */}
      <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
            <i className="fas fa-filter text-indigo-500"></i>
            <span>Filtros de Datos para la Exportación</span>
          </h3>
          <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-bold">
            {filterStats.count} registros encontrados
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
              Mes
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              {months.map((m, idx) => (
                <option key={m} value={idx}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
              Año
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              {years.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
              Empleado
            </label>
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="all">Todos los Empleados</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Filter Indicator Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-bold">Total Horas Jornada</span>
            <span className="text-sm font-black text-slate-800">{filterStats.totalWork.toFixed(1)} h</span>
          </div>
          <div className="bg-rose-50/60 p-3 rounded-2xl border border-rose-100 flex items-center justify-between">
            <span className="text-xs text-rose-600 font-bold">Horas Extras</span>
            <span className="text-sm font-black text-rose-700">{filterStats.totalExtra.toFixed(1)} h</span>
          </div>
          <div className="bg-emerald-50/60 p-3 rounded-2xl border border-emerald-100 flex items-center justify-between">
            <span className="text-xs text-emerald-600 font-bold">Importe Extras</span>
            <span className="text-sm font-black text-emerald-700">{filterStats.totalExtraEuro.toFixed(2)} €</span>
          </div>
        </div>
      </section>

      {/* Grid of Menu Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Card 1: Excel & CSV */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center text-xl font-bold">
                <i className="fas fa-file-excel"></i>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-lg">Excel & CSV</h4>
                <p className="text-xs text-slate-500">Hojas de cálculo para análisis de horas y nóminas</p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleExportMonthlyExcel}
                className="w-full flex items-center justify-between p-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-2xl border border-emerald-200 transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-download text-emerald-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Descargar Excel Mensual</div>
                    <div className="text-xs text-emerald-700">Para {months[selectedMonth]} {selectedYear}</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-emerald-500 text-xs"></i>
              </button>

              <button
                onClick={handleExportCSV}
                className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-slate-100 text-slate-800 rounded-2xl border border-slate-200 transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-file-csv text-slate-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Exportar Archivo CSV</div>
                    <div className="text-xs text-slate-500">Formato plano compatible con UTF-8</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-slate-400 text-xs"></i>
              </button>

              <button
                onClick={handleExportAllExcel}
                className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-slate-100 text-slate-800 rounded-2xl border border-slate-200 transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-database text-slate-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Exportar Registro Completo</div>
                    <div className="text-xs text-slate-500">Histórico de todas las jornadas registradas</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-slate-400 text-xs"></i>
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Documents & PDF */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center text-xl font-bold">
                <i className="fas fa-file-pdf"></i>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-lg">Informes en PDF</h4>
                <p className="text-xs text-slate-500">Documentos oficiales de control horario para firma</p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleExportPDF}
                className="w-full flex items-center justify-between p-3.5 bg-rose-50 hover:bg-rose-100 text-rose-900 rounded-2xl border border-rose-200 transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-file-pdf text-rose-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Descargar Documento PDF</div>
                    <div className="text-xs text-rose-700">Informe estructurado listo para guardar o imprimir</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-rose-500 text-xs"></i>
              </button>

              <Link
                to="/reports"
                className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-slate-100 text-slate-800 rounded-2xl border border-slate-200 transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-print text-slate-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Vista Previa de Informes Individuales</div>
                    <div className="text-xs text-slate-500">Ver desgloses detallados por empleado</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-slate-400 text-xs"></i>
              </Link>
            </div>
          </div>
        </div>

        {/* Card 3: Communications (Email & WhatsApp) */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center text-xl font-bold">
                <i className="fas fa-paper-plane"></i>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-lg">Envío Directo</h4>
                <p className="text-xs text-slate-500">Envía reportes automáticamente por Gmail o WhatsApp</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">
                  Email de Destino
                </label>
                <input
                  type="email"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="ejemplo@correo.com"
                />
              </div>

              <button
                onClick={handleSendEmail}
                disabled={isSendingEmail}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-2xl shadow-md shadow-indigo-100 transition-all active:scale-95 text-sm disabled:opacity-50"
              >
                <i className={`fas ${isSendingEmail ? 'fa-spinner fa-spin' : 'fa-envelope'}`}></i>
                <span>{isSendingEmail ? 'Enviando Correo...' : `Enviar Excel a ${targetEmail}`}</span>
              </button>

              <button
                onClick={handleSendWhatsApp}
                disabled={isSendingWhatsApp}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-2xl shadow-md shadow-emerald-100 transition-all active:scale-95 text-sm disabled:opacity-50"
              >
                <i className={`fab ${isSendingWhatsApp ? 'fa-spinner fa-spin' : 'fa-whatsapp'} text-lg`}></i>
                <span>{isSendingWhatsApp ? 'Enviando WhatsApp...' : 'Enviar Resumen por WhatsApp'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Card 4: Backup & Database */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center text-xl font-bold">
                <i className="fas fa-shield-alt"></i>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-lg">Copias de Seguridad (Backup)</h4>
                <p className="text-xs text-slate-500">Respaldo y restauración de datos del sistema</p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleExportJSON}
                className="w-full flex items-center justify-between p-3.5 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-2xl border border-amber-200 transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-download text-amber-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Exportar Backup JSON</div>
                    <div className="text-xs text-amber-700">Copia de respaldo en formato JSON</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-amber-500 text-xs"></i>
              </button>

              <label className="w-full flex items-center justify-between p-3.5 bg-slate-50 hover:bg-slate-100 text-slate-800 rounded-2xl border border-slate-200 transition-all text-left cursor-pointer group">
                <div className="flex items-center gap-3">
                  <i className="fas fa-upload text-slate-600 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Importar Backup JSON</div>
                    <div className="text-xs text-slate-500">Restaurar base de datos desde un archivo .json</div>
                  </div>
                </div>
                <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
                <i className="fas fa-chevron-right text-slate-400 text-xs"></i>
              </label>

              <button
                onClick={handleExportSQL}
                className="w-full flex items-center justify-between p-3.5 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl transition-all text-left group"
              >
                <div className="flex items-center gap-3">
                  <i className="fas fa-database text-amber-400 text-lg group-hover:scale-110 transition-transform"></i>
                  <div>
                    <div className="font-bold text-sm">Exportar Script SQL</div>
                    <div className="text-xs text-slate-400">Volcado para PostgreSQL/Cloud SQL o MySQL</div>
                  </div>
                </div>
                <i className="fas fa-chevron-right text-slate-400 text-xs"></i>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ExportOptions;
