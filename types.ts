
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
