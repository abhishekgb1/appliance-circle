import { float, int, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const subscriptionsTable = mysqlTable("subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  planId: float("plan_id").notNull(),
  customerName: text("customer_name").notNull(),
  email: text("email").notNull(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  monthlyValue: float("monthly_value").notNull(),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable).omit({
  id: true,
  startedAt: true,
});
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;
