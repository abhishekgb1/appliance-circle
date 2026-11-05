import { float, int, json, mysqlTable, text } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const protectionPlansTable = mysqlTable("protection_plans", {
  id: int("id").autoincrement().primaryKey(),
  name: text("name").notNull(),
  price: float("price").notNull(),
  cadence: text("cadence").notNull(),
  description: text("description").notNull(),
  benefits: json("benefits").$type<string[]>().notNull(),
  subscriberCount: float("subscriber_count").notNull().default(0),
});

export const insertProtectionPlanSchema = createInsertSchema(protectionPlansTable).omit({ id: true });
export type InsertProtectionPlan = z.infer<typeof insertProtectionPlanSchema>;
export type ProtectionPlan = typeof protectionPlansTable.$inferSelect;