
export interface Employee {
  id: string;
  name: string;
  position: string;
  email: string;
  joinDate: string;
}

export interface TimeEntry {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  clockIn: string; // HH:mm
  clockOut: string; // HH:mm
  totalWorkHours: number;
  overtimeHours: number;
  weekendHours: number;
  notes?: string;
}

export interface WorkSummary {
  totalHours: number;
  totalOvertime: number;
  entryCount: number;
}

export type UserRole = 'admin' | 'employee';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  employeeId?: string;
}

const SPANISH_HOLIDAYS = [
  // 2024
  '2024-01-01', '2024-01-06', '2024-03-28', '2024-03-29', '2024-05-01', '2024-08-15', '2024-10-12', '2024-11-01', '2024-12-06', '2024-12-08', '2024-12-25',
  // 2025
  '2025-01-01', '2025-01-06', '2025-04-17', '2025-04-18', '2025-05-01', '2025-08-15', '2025-10-12', '2025-11-01', '2025-12-06', '2025-12-08', '2025-12-25',
  // 2026
  '2026-01-01', '2026-01-06', '2026-04-02', '2026-04-03', '2026-05-01', '2026-08-15', '2026-10-12', '2026-11-01', '2026-12-06', '2026-12-08', '2026-12-25',
  // 2027
  '2027-01-01', '2027-01-06', '2027-03-25', '2027-03-26', '2027-05-01', '2027-08-15', '2027-10-12', '2027-11-01', '2027-12-06', '2027-12-08', '2027-12-25'
];

export function isWeekendOrHoliday(dateStr: string, notes?: string): boolean {
  if (SPANISH_HOLIDAYS.includes(dateStr)) {
    return true;
  }
  
  if (notes) {
    const lowerNotes = notes.toLowerCase();
    if (lowerNotes.includes('festivo') || lowerNotes.includes('holiday') || lowerNotes.includes('vacaciones')) {
      return true;
    }
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const day = dateObj.getDay();
  return day === 0 || day === 6;
}
