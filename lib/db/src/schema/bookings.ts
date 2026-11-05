import { date, doublePrecision, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const bookingsTable = pgTable("bookings", {
  id: serial("id").primaryKey(),
  customerId: varchar("customer_id", { length: 36 }),
  customerName: text("customer_name").notNull(),
  serviceCategory: varchar("service_category", { length: 40 }).notNull().default("appliance"),
  applianceType: text("appliance_type").notNull(),
  issue: text("issue").notNull(),
  address: text("address").notNull(),
  serviceDate: date("service_date", { mode: "string" }).notNull(),
  timeSlot: text("time_slot").notNull(),
  technicianName: text("technician_name"),
  status: varchar("status", { length: 20 }).notNull().default("new"),
  diagnosisFee: doublePrecision("diagnosis_fee").notNull().default(40),
  estimatedTotal: doublePrecision("estimated_total"),
  commission: doublePrecision("commission").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBookingSchema = createInsertSchema(bookingsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertBooking = z.infer<typeof insertBookingSchema>;
export type Booking = typeof bookingsTable.$inferSelect;
