import { doublePrecision, pgTable, serial, text, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const techniciansTable = pgTable("technicians", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  trade: varchar("trade", { length: 40 }).notNull().default("appliance"),
  specialty: text("specialty").notNull(),
  rating: doublePrecision("rating").notNull(),
  jobsCompleted: doublePrecision("jobs_completed").notNull(),
  serviceArea: text("service_area").notNull(),
  availability: text("availability").notNull(),
});

export const insertTechnicianSchema = createInsertSchema(techniciansTable).omit({ id: true });
export type InsertTechnician = z.infer<typeof insertTechnicianSchema>;
export type Technician = typeof techniciansTable.$inferSelect;
