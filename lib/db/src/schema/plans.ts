import { doublePrecision, jsonb, pgTable, serial, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const protectionPlansTable = pgTable("protection_plans", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  price: doublePrecision("price").notNull(),
  cadence: text("cadence").notNull(),
  description: text("description").notNull(),
  benefits: jsonb("benefits").$type<string[]>().notNull(),
  subscriberCount: doublePrecision("subscriber_count").notNull().default(0),
});

export const insertProtectionPlanSchema = createInsertSchema(protectionPlansTable).omit({ id: true });
export type InsertProtectionPlan = z.infer<typeof insertProtectionPlanSchema>;
export type ProtectionPlan = typeof protectionPlansTable.$inferSelect;
