import { pgTable, text, timestamp, real } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').$type<'admin' | 'employee'>().notNull(),
  employeeId: text('employee_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  position: text('position').notNull(),
  email: text('email').notNull(),
  joinDate: text('join_date').notNull(),
});

export const entries = pgTable('entries', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').references(() => employees.id, { onDelete: 'cascade' }).notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  clockIn: text('clock_in').notNull(), // HH:mm
  clockOut: text('clock_out').notNull(), // HH:mm
  totalWorkHours: real('total_work_hours').notNull(),
  overtimeHours: real('overtime_hours').notNull(),
  weekendHours: real('weekend_hours').notNull(),
  notes: text('notes'),
});

export const employeesRelations = relations(employees, ({ many }) => ({
  entries: many(entries),
}));

export const entriesRelations = relations(entries, ({ one }) => ({
  employee: one(employees, {
    fields: [entries.employeeId],
    references: [employees.id],
  }),
}));
