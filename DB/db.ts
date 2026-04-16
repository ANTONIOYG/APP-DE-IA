
import { Employee, TimeEntry } from '../types';

const EMPLOYEES_KEY = 'worklog_employees';
const ENTRIES_KEY = 'worklog_entries';

// Helper to sync local data to server
const syncToServer = async () => {
  try {
    const employees = db.getEmployees();
    const entries = db.getEntries();
    await fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employees, entries })
    });
  } catch (err) {
    console.error('Error syncing to server:', err);
  }
};

// Helper to pull data from server on load
export const syncFromServer = async () => {
  try {
    const res = await fetch('/api/data');
    if (res.ok) {
      const data = await res.json();
      if (data.employees && data.entries) {
        localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(data.employees));
        localStorage.setItem(ENTRIES_KEY, JSON.stringify(data.entries));
      }
    }
  } catch (err) {
    console.error('Error syncing from server:', err);
  }
};

export const db = {
  getEmployees: (): Employee[] => {
    const data = localStorage.getItem(EMPLOYEES_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveEmployee: (employee: Employee) => {
    const employees = db.getEmployees();
    const index = employees.findIndex(e => e.id === employee.id);
    if (index >= 0) {
      employees[index] = employee;
    } else {
      employees.push(employee);
    }
    localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(employees));
    syncToServer();
  },

  deleteEmployee: (id: string) => {
    const employees = db.getEmployees().filter(e => e.id !== id);
    const entries = db.getEntries().filter(e => e.employeeId !== id);
    localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(employees));
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
    syncToServer();
  },

  getEntries: (): TimeEntry[] => {
    const data = localStorage.getItem(ENTRIES_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveEntry: (entry: TimeEntry) => {
    const entries = db.getEntries();
    const index = entries.findIndex(e => e.id === entry.id);
    if (index >= 0) {
      entries[index] = entry;
    } else {
      entries.push(entry);
    }
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
    syncToServer();
  },

  deleteEntry: (id: string) => {
    const entries = db.getEntries().filter(e => e.id !== id);
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
    syncToServer();
  },

  getEntriesByEmployee: (employeeId: string): TimeEntry[] => {
    return db.getEntries().filter(e => e.employeeId === employeeId);
  },

  generateMySQLDump: (): string => {
    const employees = db.getEmployees();
    const entries = db.getEntries();

    let sql = `-- WorkLog Pro MySQL Export\n`;
    sql += `-- Generated on: ${new Date().toLocaleString()}\n\n`;

    sql += `CREATE TABLE IF NOT EXISTS employees (\n`;
    sql += `  id VARCHAR(255) PRIMARY KEY,\n`;
    sql += `  name VARCHAR(255) NOT NULL,\n`;
    sql += `  position VARCHAR(255),\n`;
    sql += `  email VARCHAR(255),\n`;
    sql += `  join_date DATE\n`;
    sql += `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

    if (employees.length > 0) {
      sql += `INSERT INTO employees (id, name, position, email, join_date) VALUES\n`;
      sql += employees.map(emp => 
        `('${emp.id}', '${emp.name.replace(/'/g, "''")}', '${emp.position.replace(/'/g, "''")}', '${emp.email}', '${emp.joinDate}')`
      ).join(',\n') + ';\n\n';
    }

    sql += `CREATE TABLE IF NOT EXISTS time_entries (\n`;
    sql += `  id VARCHAR(255) PRIMARY KEY,\n`;
    sql += `  employee_id VARCHAR(255),\n`;
    sql += `  entry_date DATE,\n`;
    sql += `  clock_in TIME,\n`;
    sql += `  clock_out TIME,\n`;
    sql += `  total_work_hours DECIMAL(5,2),\n`;
    sql += `  overtime_hours DECIMAL(5,2),\n`;
    sql += `  weekend_hours DECIMAL(5,2),\n`;
    sql += `  notes TEXT,\n`;
    sql += `  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE\n`;
    sql += `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n`;

    if (entries.length > 0) {
      sql += `INSERT INTO time_entries (id, employee_id, entry_date, clock_in, clock_out, total_work_hours, overtime_hours, weekend_hours, notes) VALUES\n`;
      sql += entries.map(entry => 
        `('${entry.id}', '${entry.employeeId}', '${entry.date}', '${entry.clockIn}:00', '${entry.clockOut}:00', ${entry.totalWorkHours}, ${entry.overtimeHours}, ${entry.weekendHours || 0}, ${entry.notes ? `'${entry.notes.replace(/'/g, "''")}'` : 'NULL'})`
      ).join(',\n') + ';\n\n';
    }

    return sql;
  },

  importData: (jsonData: { employees: Employee[], entries: TimeEntry[] }) => {
    if (!jsonData.employees || !jsonData.entries) {
      throw new Error('Formato de archivo inválido');
    }
    
    const currentEmployees = db.getEmployees();
    const currentEntries = db.getEntries();
    
    // Merge or overwrite? Let's overwrite for simplicity or merge by ID.
    // Overwriting is safer for a "restore" functionality.
    localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(jsonData.employees));
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(jsonData.entries));
    syncToServer();
  },

  exportJSON: () => {
    const data = {
      employees: db.getEmployees(),
      entries: db.getEntries(),
      version: '1.0',
      exportedAt: new Date().toISOString()
    };
    return JSON.stringify(data, null, 2);
  },

  seedData: () => {
    const employees = db.getEmployees();
    if (employees.length > 0) return;

    const mockEmployees: Employee[] = [
      { id: '1', name: 'ANTONIO YAGÜE', position: 'CARPINTERO', email: 'ANTONIOYG@GMAIL.COM', joinDate: '2025-09-23' },
            
    ];

    const calculateHours = (cin: string, cout: string, date: string, notes: string = '') => {
      const [h1, m1] = cin.split(':').map(Number);
      const [h2, m2] = cout.split(':').map(Number);
      const totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
      const hoursPresence = totalMinutes / 60;
      const workHours = Math.max(0, hoursPresence - 1);
      
      const [y, m, d] = date.split('-').map(Number);
      const day = new Date(y, m - 1, d).getDay();
      const isWeekend = day === 0 || day === 6;
      const isHoliday = notes.toLowerCase().includes('festivo');
      const isSpecialDay = isWeekend || isHoliday;
      
      const overtime = isSpecialDay ? workHours : Math.max(0, workHours - 8);
      const weekendHours = isSpecialDay ? workHours : 0;
      
      return { workHours, overtime, weekendHours };
    };

    const mockEntries: TimeEntry[] = [];
    const today = new Date();
    
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      if (d.getDay() === 0 || d.getDay() === 6) continue;

      mockEmployees.forEach(emp => {
        let cin = '08:00';
        let cout = '17:00';
        if (emp.id === '1' && i % 3 === 0) cout = '20:30';
        if (emp.id === '3') { cin = '08:30'; cout = '18:15'; }
        const notes = i % 4 === 0 ? 'Reunión de equipo' : '';
        const { workHours, overtime, weekendHours } = calculateHours(cin, cout, dateStr, notes);
        mockEntries.push({
          id: `entry-${emp.id}-${dateStr}`,
          employeeId: emp.id,
          date: dateStr,
          clockIn: cin,
          clockOut: cout,
          totalWorkHours: workHours,
          overtimeHours: overtime,
          weekendHours: weekendHours,
          notes: notes
        });
      });
    }

    localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(mockEmployees));
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(mockEntries));
    syncToServer();
  }
};
