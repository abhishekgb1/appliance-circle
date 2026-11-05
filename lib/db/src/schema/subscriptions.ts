import { doublePrecision, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  planId: doublePrecision("plan_id").notNull(),
  customerName: text("customer_name").notNull(),
  email: text("email").notNull(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  monthlyValue: doublePrecision("monthly_value").notNull(),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable).omit({
  id: true,
  startedAt: true,
});
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;
