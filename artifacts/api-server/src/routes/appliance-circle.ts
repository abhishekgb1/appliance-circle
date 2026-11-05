import { Router, type IRouter } from "express";
import { and, asc, desc, eq, getTableColumns, inArray, like, or, sql } from "drizzle-orm";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { db, bookingsTable, protectionPlansTable, subscriptionsTable, techniciansTable, tasksTable, taskHistoryTable, usersTable, sessionsTable } from "@workspace/db";
import { hashPassword, requireAdmin, requireUser, verifyPassword } from "../lib/auth";
import {
  CreateBookingBody,
  CreateBookingResponse,
  CreateTechnicianBody,
  CreateTechnicianResponse,
  DeleteTechnicianParams,
  GetDashboardSummaryResponse,
  ListBookingsResponse,
  ListProtectionPlansResponse,
  ListTechniciansResponse,
  SubscribeToPlanBody,
  SubscribeToPlanParams,
  SubscribeToPlanResponse,
  UpdateBookingStatusBody,
  UpdateBookingStatusParams,
  UpdateBookingStatusResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const taskStatuses = ["pending", "in_progress", "completed"] as const;
const taskPriorities = ["low", "normal", "high", "urgent"] as const;
router.get("/tasks", requireUser, async (req, res): Promise<void> => {
  const user = res.locals.user as { id: string; role: string };
  const statusFilter = req.query.status;
  if (statusFilter !== undefined && (typeof statusFilter !== "string" || (statusFilter !== "all" && !taskStatuses.includes(statusFilter as typeof taskStatuses[number])))) {
    res.status(400).json({ error: "Choose a valid task status filter." });
    return;
  }
  const conditions = [];
  if (user.role !== "admin") conditions.push(eq(tasksTable.customerId, user.id));
  if (statusFilter && statusFilter !== "all") conditions.push(eq(tasksTable.status, statusFilter));
  const tasks = await db.select({
    ...getTableColumns(tasksTable),
    customerName: usersTable.name,
    customerEmail: usersTable.email,
  }).from(tasksTable)
    .leftJoin(usersTable, eq(tasksTable.customerId, usersTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(tasksTable.createdAt));
  res.json(tasks);
});

router.get("/tasks/:id/history", requireUser, async (req, res): Promise<void> => {
  const taskId = req.params.id;
  if (typeof taskId !== "string") { res.status(400).json({ error: "Provide a valid task ID." }); return; }
  const user = res.locals.user as { id: string; role: string };
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task || (user.role !== "admin" && task.customerId !== user.id)) { res.status(404).json({ error: "Task not found." }); return; }
  res.json(await db.select({
    id: taskHistoryTable.id,
    taskId: taskHistoryTable.taskId,
    actorId: taskHistoryTable.actorId,
    actorName: usersTable.name,
    status: taskHistoryTable.status,
    note: taskHistoryTable.note,
    createdAt: taskHistoryTable.createdAt,
  }).from(taskHistoryTable)
    .leftJoin(usersTable, eq(taskHistoryTable.actorId, usersTable.id))
    .where(eq(taskHistoryTable.taskId, task.id))
    .orderBy(desc(taskHistoryTable.createdAt)));
});

router.post("/tasks", requireAdmin, async (req, res): Promise<void> => {
  const { title, description, customerId, assigneeName, priority, dueAt } = req.body ?? {};
  if (typeof title !== "string" || title.trim().length < 2 || title.length > 180 || typeof description !== "string" || description.length > 5000 || typeof customerId !== "string" || !taskPriorities.includes(priority)) { res.status(400).json({ error: "Provide a title, description, customer, and valid priority." }); return; }
  const [customer] = await db.select({ id: usersTable.id }).from(usersTable).where(and(eq(usersTable.id, customerId), eq(usersTable.role, "customer"), eq(usersTable.active, true)));
  if (!customer) { res.status(400).json({ error: "Choose an active customer account." }); return; }
  const id = randomUUID();
  const actor = res.locals.user as { id: string };
  const due = typeof dueAt === "string" && dueAt ? new Date(dueAt) : null;
  if (dueAt !== undefined && dueAt !== null && dueAt !== "" && (typeof dueAt !== "string" || !due || Number.isNaN(due.getTime()))) { res.status(400).json({ error: "Enter a valid deadline." }); return; }
  await db.insert(tasksTable).values({ id, title: title.trim(), description, customerId, assignedBy: actor.id, assigneeName: typeof assigneeName === "string" ? assigneeName.slice(0, 120) : null, priority, dueAt: due, status: "pending" });
  await db.insert(taskHistoryTable).values({ taskId: id, actorId: actor.id, status: "pending", note: "Task created" });
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id)); res.status(201).json(task);
});

router.patch("/tasks/:id", requireUser, async (req, res): Promise<void> => {
  const taskId = req.params.id;
  if (typeof taskId !== "string") { res.status(400).json({ error: "Provide a valid task ID." }); return; }
  const actor = res.locals.user as { id: string; role: string };
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task || (actor.role !== "admin" && task.customerId !== actor.id)) { res.status(404).json({ error: "Task not found." }); return; }
  const { status, title, description, customerId, priority, dueAt, assigneeName } = req.body ?? {};
  if (status !== undefined && !taskStatuses.includes(status)) { res.status(400).json({ error: "Choose a valid task status." }); return; }
  if (actor.role !== "admin" && (title !== undefined || customerId !== undefined || priority !== undefined || dueAt !== undefined || assigneeName !== undefined)) { res.status(403).json({ error: "Customers can only update task progress." }); return; }
  if (title !== undefined && (typeof title !== "string" || !title.trim() || title.length > 180)) { res.status(400).json({ error: "Enter a valid title." }); return; }
  if (description !== undefined && (typeof description !== "string" || description.length > 5000)) { res.status(400).json({ error: "Enter a valid description." }); return; }
  if (priority !== undefined && !taskPriorities.includes(priority)) { res.status(400).json({ error: "Choose a valid priority." }); return; }
  if (dueAt !== undefined && dueAt !== null && dueAt !== "" && (typeof dueAt !== "string" || Number.isNaN(new Date(dueAt).getTime()))) { res.status(400).json({ error: "Enter a valid deadline." }); return; }
  if (assigneeName !== undefined && assigneeName !== null && typeof assigneeName !== "string") { res.status(400).json({ error: "Enter a valid assignee name." }); return; }
  if (actor.role === "admin" && customerId !== undefined && typeof customerId !== "string") { res.status(400).json({ error: "Choose a valid customer account." }); return; }
  if (actor.role === "admin" && customerId !== undefined) {
    const [customer] = await db.select({ id: usersTable.id }).from(usersTable)
      .where(and(eq(usersTable.id, customerId), eq(usersTable.role, "customer"), eq(usersTable.active, true)));
    if (!customer) { res.status(400).json({ error: "Choose an active customer account." }); return; }
  }
  const changes: Record<string, unknown> = { updatedAt: new Date() };
  if (status !== undefined) changes.status = status;
  if (title !== undefined) changes.title = title.trim();
  if (description !== undefined) changes.description = description;
  if (priority !== undefined) changes.priority = priority;
  if (dueAt !== undefined) changes.dueAt = typeof dueAt === "string" && dueAt ? new Date(dueAt) : null;
  if (assigneeName !== undefined) changes.assigneeName = typeof assigneeName === "string" ? assigneeName.slice(0, 120) || null : null;
  if (actor.role === "admin" && customerId !== undefined) changes.customerId = customerId;
  await db.update(tasksTable).set(changes).where(eq(tasksTable.id, task.id));
  if (status !== undefined && status !== task.status) await db.insert(taskHistoryTable).values({ taskId: task.id, actorId: actor.id, status, note: typeof req.body?.note === "string" ? req.body.note.slice(0, 1000) : null });
  const [updated] = await db.select().from(tasksTable).where(eq(tasksTable.id, task.id)); res.json(updated);
});

router.delete("/tasks/:id", requireAdmin, async (req, res): Promise<void> => {
  const taskId = req.params.id;
  if (typeof taskId !== "string") { res.status(400).json({ error: "Provide a valid task ID." }); return; }
  await db.delete(taskHistoryTable).where(eq(taskHistoryTable.taskId, taskId));
  await db.delete(tasksTable).where(eq(tasksTable.id, taskId)); res.status(204).send();
});

router.get("/customers", requireAdmin, async (req, res): Promise<void> => {
  const search = req.query.search;
  if (search !== undefined && (typeof search !== "string" || search.length > 100)) {
    res.status(400).json({ error: "Customer search must be 100 characters or fewer." });
    return;
  }
  const normalizedSearch = typeof search === "string" ? search.trim() : "";
  const searchPattern = normalizedSearch.replace(/[\\%_]/g, "\\$&");
  const searchCondition = searchPattern
    ? or(like(usersTable.name, `%${searchPattern}%`), like(usersTable.email, `%${searchPattern}%`))
    : undefined;
  const customers = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, phone: usersTable.phone, address: usersTable.address, createdAt: usersTable.createdAt, active: usersTable.active })
    .from(usersTable)
    .where(searchCondition ? and(eq(usersTable.role, "customer"), searchCondition) : eq(usersTable.role, "customer"))
    .orderBy(asc(usersTable.name));
  res.json(customers);
});

router.post("/customers", requireAdmin, async (req, res): Promise<void> => {
  const { name, email, phone, address } = req.body ?? {};
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (typeof name !== "string" || name.trim().length < 2 || name.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) { res.status(400).json({ error: "Enter a customer name and valid email." }); return; }
  const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, normalizedEmail)).limit(1);
  if (existing) { res.status(409).json({ error: "That email already has an account." }); return; }
  const password = randomUUID() + randomUUID();
  const id = randomUUID();
  await db.insert(usersTable).values({ id, email: normalizedEmail, passwordHash: hashPassword(password), name: name.trim(), phone: typeof phone === "string" ? phone.slice(0, 40) : null, address: typeof address === "string" ? address.slice(0, 2000) : null, role: "customer" });
  res.status(201).json({ id, email: normalizedEmail, name: name.trim(), temporaryPassword: password });
});

router.patch("/customers/:id", requireAdmin, async (req, res): Promise<void> => {
  const customerId = req.params.id;
  if (typeof customerId !== "string") { res.status(400).json({ error: "Provide a valid customer ID." }); return; }
  const { name, phone, address, active } = req.body ?? {};
  const [customer] = await db.select({ id: usersTable.id }).from(usersTable).where(and(eq(usersTable.id, customerId), eq(usersTable.role, "customer")));
  if (!customer) { res.status(404).json({ error: "Customer not found." }); return; }
  if (name !== undefined && (typeof name !== "string" || name.trim().length < 2 || name.length > 200)) { res.status(400).json({ error: "Enter a valid customer name." }); return; }
  await db.update(usersTable).set({ ...(name !== undefined ? { name: name.trim() } : {}), ...(phone !== undefined ? { phone: String(phone).slice(0, 40) || null } : {}), ...(address !== undefined ? { address: String(address).slice(0, 2000) || null } : {}), ...(typeof active === "boolean" ? { active } : {}) }).where(eq(usersTable.id, customerId));
  const [updated] = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, phone: usersTable.phone, address: usersTable.address, active: usersTable.active }).from(usersTable).where(eq(usersTable.id, customerId)); res.json(updated);
});

router.get("/profile", requireUser, async (_req, res): Promise<void> => {
  const user = res.locals.user as { id: string };
  const [profile] = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, phone: usersTable.phone, address: usersTable.address }).from(usersTable).where(eq(usersTable.id, user.id));
  res.json(profile);
});

router.patch("/profile", requireUser, async (req, res): Promise<void> => {
  const user = res.locals.user as { id: string };
  const { name, phone, address } = req.body ?? {};
  if (name !== undefined && (typeof name !== "string" || name.trim().length < 2 || name.length > 200)) { res.status(400).json({ error: "Enter a valid name." }); return; }
  await db.update(usersTable).set({ ...(name !== undefined ? { name: name.trim() } : {}), ...(phone !== undefined ? { phone: String(phone).slice(0, 40) || null } : {}), ...(address !== undefined ? { address: String(address).slice(0, 2000) || null } : {}) }).where(eq(usersTable.id, user.id));
  const [profile] = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, phone: usersTable.phone, address: usersTable.address }).from(usersTable).where(eq(usersTable.id, user.id)); res.json(profile);
});

router.post("/profile/password", requireUser, async (req, res): Promise<void> => {
  const user = res.locals.user as { id: string };
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 200) { res.status(400).json({ error: "Enter your current password and a new password of at least 8 characters." }); return; }
  const [account] = await db.select({ passwordHash: usersTable.passwordHash }).from(usersTable).where(eq(usersTable.id, user.id));
  if (!account || !verifyPassword(currentPassword, account.passwordHash)) { res.status(400).json({ error: "Current password is incorrect." }); return; }
  await db.update(usersTable).set({ passwordHash: hashPassword(newPassword) }).where(eq(usersTable.id, user.id));
  await db.delete(sessionsTable).where(eq(sessionsTable.userId, user.id));
  res.json({ message: "Password updated. Sign in again to continue." });
});

router.post("/payments/razorpay/order", requireUser, async (req, res): Promise<void> => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const planId = Number(req.body?.planId);
  const customerEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!keyId || !keySecret) {
    res.status(503).json({ error: "Razorpay is not configured yet." });
    return;
  }
  if (!Number.isInteger(planId) || planId < 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    res.status(400).json({ error: "A valid plan and email are required." });
    return;
  }
  const [plan] = await db.select().from(protectionPlansTable).where(eq(protectionPlansTable.id, planId));
  if (!plan) {
    res.status(404).json({ error: "Protection plan not found." });
    return;
  }
  const [previousPlan] = await db.select({ id: subscriptionsTable.id }).from(subscriptionsTable).where(sql`lower(${subscriptionsTable.email}) = ${customerEmail}`).limit(1);
  const discountPercent = previousPlan ? 0 : Math.min(100, Math.max(0, Number(process.env.FIRST_CUSTOMER_DISCOUNT_PERCENT ?? 10)));
  const discountCap = Math.max(0, Number(process.env.FIRST_CUSTOMER_DISCOUNT_CAP_INR ?? 300));
  const discountInr = Math.min(Math.round(plan.price * discountPercent) / 100, discountCap);
  const payableInr = Math.max(0, plan.price - discountInr);
  const amount = Math.round(payableInr * 100);
  if (!Number.isSafeInteger(amount) || amount < 100) {
    res.status(400).json({ error: "The payment amount must be at least â‚¹1." });
    return;
  }
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount, currency: "INR", receipt: `circle-plan-${plan.id}-${Date.now()}`, notes: { plan_id: String(plan.id), customer_email: customerEmail, first_plan_discount_inr: String(discountInr) } }),
  });
  const order = await response.json() as { id?: string; error?: { description?: string } };
  if (!response.ok || !order.id) {
    res.status(502).json({ error: order.error?.description ?? "Could not create payment order." });
    return;
  }
  res.json({ orderId: order.id, amount, currency: "INR", keyId, discountInr });
});

router.post("/payments/razorpay/verify", requireUser, async (req, res): Promise<void> => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const { orderId, paymentId, signature } = req.body ?? {};
  if (!keyId || !keySecret || typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string") {
    res.status(400).json({ error: "Payment details are incomplete." });
    return;
  }
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(signature);
  const valid = expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
  if (!valid) {
    res.status(400).json({ error: "Payment signature could not be verified." });
    return;
  }
  const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
  });
  const payment = await paymentResponse.json() as { order_id?: string; status?: string };
  if (!paymentResponse.ok || payment.order_id !== orderId || payment.status !== "captured") {
    res.status(400).json({ error: "Payment is not captured for this order." });
    return;
  }
  res.json({ verified: true });
});

type BookingRow = typeof bookingsTable.$inferSelect;

const legacyDemoCustomers = [
  ["Ananya", "2026-10-05", "Konanakunte", "Dishwasher"],
  ["Rohit", "2026-10-18", "JP Nagar", "Plumbing - leak"],
  ["Meena", "2026-10-01", "Jayanagar", "Dishwasher"],
  ["Karthik", "2026-10-14", "Banashankari", "Plumbing - leak"],
  ["Divya", "2026-10-15", "Kengeri", "Air conditioner"],
  ["Suresh", "2026-10-07", "Basavanagudi", "Washing machine"],
  ["Pooja", "2026-10-06", "Uttarahalli", "Water heater"],
  ["Manoj", "2026-10-11", "BTM Layout", "Plumbing - drain"],
  ["Lakshmi", "2026-10-24", "Konanakunte", "Plumbing - leak"],
  ["Arun", "2026-10-08", "JP Nagar", "Dishwasher"],
  ["Kavya", "2026-10-24", "Jayanagar", "Plumbing - leak"],
  ["Naveen", "2026-10-03", "Banashankari", "Water heater"],
  ["Sowmya", "2026-10-15", "Kengeri", "Plumbing - drain"],
  ["Vikram", "2026-10-17", "Basavanagudi", "Plumbing - drain"],
  ["Deepa", "2026-10-11", "Uttarahalli", "Refrigerator"],
  ["Harish", "2026-10-05", "BTM Layout", "Plumbing - drain"],
  ["Shruti", "2026-10-28", "Konanakunte", "Plumbing - leak"],
  ["Prasad", "2026-10-17", "JP Nagar", "Dishwasher"],
  ["Rekha", "2026-10-05", "Jayanagar", "Air conditioner"],
  ["Girish", "2026-10-07", "Banashankari", "Water heater"],
  ["Nisha", "2026-10-03", "Kengeri", "Washing machine"],
  ["Mahesh", "2026-10-19", "Basavanagudi", "Plumbing - leak"],
  ["Bhavana", "2026-10-25", "Uttarahalli", "Water heater"],
  ["Sandeep", "2026-10-24", "BTM Layout", "Dishwasher"],
  ["Anitha", "2026-10-16", "Konanakunte", "Plumbing - leak"],
  ["Ramesh", "2026-10-06", "JP Nagar", "Washing machine"],
  ["Swathi", "2026-10-06", "Jayanagar", "Plumbing - drain"],
  ["Yogesh", "2026-10-16", "Banashankari", "Dishwasher"],
  ["Chitra", "2026-10-12", "Kengeri", "Plumbing - drain"],
  ["Dinesh", "2026-10-02", "Basavanagudi", "Water heater"],
] as const;

const legacySeededBookings = [
  ["Maya Patel", "Washing machine", "Won't drain after a cycle", "14 Lakeview Road", "2026-09-04", "9:00 AM â€“ 11:00 AM"],
  ["Arjun Rao", "Refrigerator", "Not cooling evenly", "22 Palm Grove", "2026-09-04", "1:00 PM â€“ 3:00 PM"],
  ["Sana Iyer", "Air conditioner", "Making a loud rattling sound", "8 Orchard Avenue", "2026-09-03", "4:00 PM â€“ 6:00 PM"],
  ["Kabir Singh", "Dishwasher", "Water pooling at the bottom", "91 Green Park", "2026-09-02", "11:00 AM â€“ 1:00 PM"],
  ["Neha Verma", "Plumbing service", "Kitchen sink is leaking under the cabinet", "33 Riverside Lane", "2026-09-05", "9:00 AM â€“ 11:00 AM"],
] as const;

const toBookingResponse = (booking: BookingRow) =>
  CreateBookingResponse.parse({
    ...booking,
    createdAt: booking.createdAt.toISOString(),
  });

const toSubscriptionResponse = (subscription: typeof subscriptionsTable.$inferSelect) =>
  SubscribeToPlanResponse.parse({
    ...subscription,
    startedAt: subscription.startedAt.toISOString(),
  });

let seedPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const legacyBookingConditions = [
      ...legacyDemoCustomers.map(([customerName, serviceDate, address, service]) => and(
        eq(bookingsTable.customerName, customerName),
        eq(bookingsTable.serviceDate, serviceDate),
        eq(bookingsTable.address, address),
        eq(bookingsTable.issue, service),
        eq(bookingsTable.applianceType, service.startsWith("Plumbing") ? "Plumbing service" : service),
        eq(bookingsTable.timeSlot, "9:00 AM â€“ 11:00 AM"),
      )),
      ...legacySeededBookings.map(([customerName, applianceType, issue, address, serviceDate, timeSlot]) => and(
        eq(bookingsTable.customerName, customerName),
        eq(bookingsTable.applianceType, applianceType),
        eq(bookingsTable.issue, issue),
        eq(bookingsTable.address, address),
        eq(bookingsTable.serviceDate, serviceDate),
        eq(bookingsTable.timeSlot, timeSlot),
      )),
    ];
    await db.delete(bookingsTable).where(or(...legacyBookingConditions));
    await db.delete(subscriptionsTable).where(inArray(
      subscriptionsTable.email,
      legacyDemoCustomers.map(([customerName]) => `${customerName.toLowerCase()}@imported.local`),
    ));

    const [technicianCount] = await db.select({ count: sql<number>`count(*)` }).from(techniciansTable);
    if (Number(technicianCount.count) === 0) {
      await db.insert(techniciansTable).values([
        {
          name: "Rohan Mehta",
          trade: "appliance",
          specialty: "Washers & dryers",
          rating: 4.9,
          jobsCompleted: 186,
          serviceArea: "South + Central",
          availability: "Available today",
        },
        {
          name: "Priya Nair",
          trade: "appliance",
          specialty: "Cooling & HVAC",
          rating: 4.8,
          jobsCompleted: 142,
          serviceArea: "West + Central",
          availability: "Next slot tomorrow",
        },
        {
          name: "Dev Shah",
          trade: "appliance",
          specialty: "Refrigeration",
          rating: 4.7,
          jobsCompleted: 98,
          serviceArea: "North + East",
          availability: "Available today",
        },
        {
          name: "Amit Joshi",
          trade: "plumbing",
          specialty: "Leaks, drains & water heaters",
          rating: 4.9,
          jobsCompleted: 121,
          serviceArea: "South + East",
          availability: "Available today",
        },
      ]);
    } else {
      const [plumberCount] = await db
        .select({ count: sql<number>`count(*)` })
        .from(techniciansTable)
        .where(eq(techniciansTable.trade, "plumbing"));
      if (Number(plumberCount.count) === 0) {
        await db.insert(techniciansTable).values({
          name: "Amit Joshi",
          trade: "plumbing",
          specialty: "Leaks, drains & water heaters",
          rating: 4.9,
          jobsCompleted: 121,
          serviceArea: "South + East",
          availability: "Available today",
        });
      }
    }

    const [planCount] = await db.select({ count: sql<number>`count(*)` }).from(protectionPlansTable);
    if (Number(planCount.count) === 0) {
      await db.insert(protectionPlansTable).values([
        {
          name: "Monthly Booking Pass",
          price: 99,
          cadence: "month",
          description: "A simple monthly booking pass for homeowners who want priority help.",
          benefits: ["Priority booking", "Clear visit coordination", "Book appliance or plumbing help"],
          subscriberCount: 0,
        },
        {
          name: "Annual Booking Pass",
          price: 1000,
          cadence: "year",
          description: "One annual booking pass for the year ahead.",
          benefits: ["Priority booking", "Clear visit coordination", "Book appliance or plumbing help"],
          subscriberCount: 0,
        },
      ]);
    } else {
      await db.update(protectionPlansTable).set({
        name: "Monthly Booking Pass",
        price: 99,
        description: "A simple monthly booking pass for homeowners who want priority help.",
        benefits: ["Priority booking", "Clear visit coordination", "Book appliance or plumbing help"],
      }).where(eq(protectionPlansTable.cadence, "month"));
      await db.update(protectionPlansTable).set({
        name: "Annual Booking Pass",
        price: 1000,
        description: "One annual booking pass for the year ahead.",
        benefits: ["Priority booking", "Clear visit coordination", "Book appliance or plumbing help"],
      }).where(eq(protectionPlansTable.cadence, "year"));
    }

    const plans = await db.select({ id: protectionPlansTable.id }).from(protectionPlansTable);
    const activeSubscriptions = await db.select({ planId: subscriptionsTable.planId })
      .from(subscriptionsTable)
      .where(eq(subscriptionsTable.status, "active"));
    const subscriberCounts = new Map<number, number>();
    for (const subscription of activeSubscriptions) {
      subscriberCounts.set(subscription.planId, (subscriberCounts.get(subscription.planId) ?? 0) + 1);
    }
    for (const plan of plans) {
      await db.update(protectionPlansTable)
        .set({ subscriberCount: subscriberCounts.get(plan.id) ?? 0 })
        .where(eq(protectionPlansTable.id, plan.id));
    }
  })();
  return seedPromise;
}

router.get("/dashboard-summary", requireAdmin, async (_req, res): Promise<void> => {
  await ensureSeeded();
  const [bookings, plans] = await Promise.all([
    db.select().from(bookingsTable).orderBy(desc(bookingsTable.createdAt)),
    db.select().from(protectionPlansTable),
  ]);

  const statusValues = ["new", "scheduled", "in_progress", "completed"];
  const statusBreakdown = statusValues.map((status) => ({
    status,
    count: bookings.filter((booking) => booking.status === status).length,
  }));
  const now = new Date();
  const monthBookings = (year: number, month: number) => bookings.filter((booking) =>
    booking.createdAt.getFullYear() === year && booking.createdAt.getMonth() === month,
  );
  const currentMonthBookings = monthBookings(now.getFullYear(), now.getMonth());
  const currentDayBookings = currentMonthBookings.filter((booking) => booking.createdAt.getDate() === now.getDate());
  const revenueTrend = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const monthRows = monthBookings(date.getFullYear(), date.getMonth());
    return {
      month: date.toLocaleString("en-IN", { month: "short" }),
      revenue: Math.round(monthRows.filter((booking) => booking.status === "completed").reduce((total, booking) => total + booking.commission, 0) * 100) / 100,
      jobs: monthRows.length,
    };
  });

  res.json(
    GetDashboardSummaryResponse.parse({
       revenueToday: Math.round(currentDayBookings.filter((booking) => booking.status === "completed").reduce((total, booking) => total + booking.commission, 0) * 100) / 100,
       monthlyRevenue: Math.round(currentMonthBookings.filter((booking) => booking.status === "completed").reduce((total, booking) => total + booking.commission, 0) * 100) / 100,
      pendingLeads: bookings.filter((booking) => booking.status === "new").length,
      activeProtectionPlans: plans.reduce((total, plan) => total + plan.subscriberCount, 0),
      commissionRate: 15,
      visitFee: 40,
      totalBookings: bookings.length,
      revenueTrend,
      statusBreakdown,
    }),
  );
});

router.get("/bookings", requireAdmin, async (_req, res): Promise<void> => {
  await ensureSeeded();
  const bookings = await db.select().from(bookingsTable).orderBy(desc(bookingsTable.createdAt));
  res.json(ListBookingsResponse.parse(bookings.map(toBookingResponse)));
});

router.get("/my/bookings", requireUser, async (_req, res): Promise<void> => {
  const user = res.locals.user as { id: string; role: string };
  if (user.role !== "customer") { res.status(403).json({ error: "Customer access required." }); return; }
  const bookings = await db.select().from(bookingsTable)
    .where(eq(bookingsTable.customerId, user.id))
    .orderBy(desc(bookingsTable.createdAt));
  res.json(ListBookingsResponse.parse(bookings.map(toBookingResponse)));
});

router.post("/bookings", requireUser, async (req, res): Promise<void> => {
  const user = res.locals.user as { id: string; name: string; role: string };
  if (user.role !== "customer") { res.status(403).json({ error: "Only signed-in customers can book a repair." }); return; }
  const parsed = CreateBookingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [{ id }] = await db
    .insert(bookingsTable)
    .values({
      ...parsed.data,
      customerId: user.id,
      customerName: user.name,
      technicianName: null,
      status: "new",
      diagnosisFee: 40,
      estimatedTotal: null,
      commission: 0,
    })
    .returning({ id: bookingsTable.id });
  const [booking] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, id));
  res.status(201).json(toBookingResponse(booking));
});

router.patch("/bookings/:id/status", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateBookingStatusParams.safeParse(req.params);
  const parsed = UpdateBookingStatusBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  await db
    .update(bookingsTable)
    .set({ status: parsed.data.status })
    .where(eq(bookingsTable.id, params.data.id));
  const [booking] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, params.data.id));
  res.json(UpdateBookingStatusResponse.parse(toBookingResponse(booking)));
});

router.patch("/bookings/:id/assign", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const technicianName = typeof req.body?.technicianName === "string" ? req.body.technicianName.trim() : "";
  if (!Number.isInteger(id) || id < 1 || technicianName.length > 120) {
    res.status(400).json({ error: "Provide a valid booking and technician name." });
    return;
  }
  const [existing] = await db.select({ id: bookingsTable.id }).from(bookingsTable).where(eq(bookingsTable.id, id));
  if (!existing) { res.status(404).json({ error: "Booking not found." }); return; }
  if (technicianName) {
    const [technician] = await db.select({ id: techniciansTable.id }).from(techniciansTable)
      .where(eq(techniciansTable.name, technicianName));
    if (!technician) { res.status(400).json({ error: "Choose a technician or plumber from the directory." }); return; }
  }
  await db.update(bookingsTable).set({ technicianName: technicianName || null }).where(eq(bookingsTable.id, id));
  const [booking] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, id));
  res.json(toBookingResponse(booking));
});

router.get("/technicians", requireAdmin, async (_req, res): Promise<void> => {
  await ensureSeeded();
  const technicians = await db.select().from(techniciansTable).orderBy(asc(techniciansTable.name));
  res.json(ListTechniciansResponse.parse(technicians));
});

router.post("/technicians", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateTechnicianBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [{ id }] = await db.insert(techniciansTable).values(parsed.data).returning({ id: techniciansTable.id });
  const [technician] = await db.select().from(techniciansTable).where(eq(techniciansTable.id, id));
  res.status(201).json(CreateTechnicianResponse.parse(technician));
});

router.delete("/technicians/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteTechnicianParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [removed] = await db.select().from(techniciansTable).where(eq(techniciansTable.id, params.data.id));
  if (!removed) {
    res.status(404).json({ error: "Technician not found" });
    return;
  }
  await db.delete(techniciansTable).where(eq(techniciansTable.id, params.data.id));
  res.status(204).send();
});

router.get("/plans", async (_req, res): Promise<void> => {
  await ensureSeeded();
  const plans = await db.select().from(protectionPlansTable).orderBy(asc(protectionPlansTable.price));
  res.json(ListProtectionPlansResponse.parse(plans));
});

router.post("/plans/:id/subscribe", async (req, res): Promise<void> => {
  const params = SubscribeToPlanParams.safeParse(req.params);
  const parsed = SubscribeToPlanBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [plan] = await db.select().from(protectionPlansTable).where(eq(protectionPlansTable.id, params.data.id));
  if (!plan) {
    res.status(404).json({ error: "Protection plan not found" });
    return;
  }
  const monthlyValue = plan.cadence === "month" ? plan.price : Math.round((plan.price / 12) * 100) / 100;
  const subscription = await db.transaction(async (tx) => {
    const [{ id }] = await tx
      .insert(subscriptionsTable)
      .values({
        planId: plan.id,
        customerName: parsed.data.customerName,
        email: parsed.data.email.trim().toLowerCase(),
        status: "active",
        monthlyValue,
      })
      .returning({ id: subscriptionsTable.id });
    await tx
      .update(protectionPlansTable)
      .set({ subscriberCount: plan.subscriberCount + 1 })
      .where(eq(protectionPlansTable.id, plan.id));
    const [created] = await tx.select().from(subscriptionsTable).where(eq(subscriptionsTable.id, id));
    return created;
  });
  res.status(201).json(toSubscriptionResponse(subscription));
});

export default router;
