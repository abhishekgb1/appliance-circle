import { pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const tasksTable = pgTable("tasks", {
  id: varchar("id", { length: 36 }).primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull(),
  customerId: varchar("customer_id", { length: 36 }).notNull(),
  assignedBy: varchar("assigned_by", { length: 36 }).notNull(),
  assigneeName: varchar("assignee_name", { length: 120 }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  priority: varchar("priority", { length: 20 }).notNull().default("normal"),
  dueAt: timestamp("due_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const taskHistoryTable = pgTable("task_history", {
  id: serial("id").primaryKey(),
  taskId: varchar("task_id", { length: 36 }).notNull(),
  actorId: varchar("actor_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
