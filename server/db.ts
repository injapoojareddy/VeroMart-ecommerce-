import { desc, eq, sql } from 'drizzle-orm';
import { db as pgDb } from '../src/db/index.ts';
import {
  appSettings,
  categories,
  emails,
  orders,
  payments,
  products,
  reviews,
  users,
} from '../src/db/schema.ts';
import {
  buildInitialSeedRecords,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
} from './seed-data.ts';
import { SupabaseDatabase } from './supabase-db.ts';
import type {
  AdminCredential,
  Category,
  EmailRecord,
  Order,
  OrderStatus,
  Payment,
  Product,
  Review,
  User,
  UserRole,
  UserStatus,
} from './types.ts';

let seedPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existingCats = await pgDb.select({ id: categories.id }).from(categories).limit(1);
      if (existingCats.length > 0) return;

      await pgDb.insert(categories).values(SEED_CATEGORIES).onConflictDoNothing();
      await pgDb.insert(products).values(SEED_PRODUCTS).onConflictDoNothing();

      const seed = buildInitialSeedRecords();

      await pgDb.insert(users).values(seed.users).onConflictDoNothing();
      await pgDb.insert(orders).values(seed.order).onConflictDoNothing();
      await pgDb.insert(payments).values(seed.payment).onConflictDoNothing();
      await pgDb.insert(reviews).values(seed.review).onConflictDoNothing();
      await pgDb.insert(emails).values(seed.email).onConflictDoNothing();
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

function mapUser(row: typeof users.$inferSelect): User {
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    email: row.email,
    salt: row.salt,
    passwordHash: row.passwordHash,
    role: row.role as UserRole,
    status: row.status as UserStatus,
    phone: row.phone,
    address: row.address,
    verificationToken: row.verificationToken,
    verifiedAt: row.verifiedAt,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapProduct(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    price: row.price,
    mrp: row.mrp,
    stock: row.stock,
    rating: row.rating,
    reviewCount: row.reviewCount,
    featured: row.featured,
    image: row.image,
    visualKey: row.visualKey,
    description: row.description,
    specs: row.specs,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapOrder(row: typeof orders.$inferSelect): Order {
  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    items: row.items,
    subtotal: row.subtotal,
    coupon: row.coupon,
    discount: row.discount,
    shippingFee: row.shippingFee,
    tax: row.tax,
    totalAmount: row.totalAmount,
    shippingAddress: row.shippingAddress,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus as Order['paymentStatus'],
    paymentId: row.paymentId,
    orderStatus: row.orderStatus as OrderStatus,
    trackingNumber: row.trackingNumber,
    deliveryPartner: row.deliveryPartner,
    trackingHistory: row.trackingHistory,
    returnInfo: row.returnInfo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

class PostgresDatabase {
  async getAdminCredential(): Promise<AdminCredential | null> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .select()
        .from(appSettings)
        .where(eq(appSettings.key, 'admin_credential'))
        .limit(1);
      if (rows.length === 0) return null;
      return rows[0].value as unknown as AdminCredential;
    } catch (error) {
      console.error('Database query failed (getAdminCredential):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async setAdminCredential(cred: AdminCredential): Promise<void> {
    try {
      await ensureSeeded();
      await pgDb
        .insert(appSettings)
        .values({
          key: 'admin_credential',
          value: cred as unknown as Record<string, unknown>,
        })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: { value: cred as unknown as Record<string, unknown> },
        });
    } catch (error) {
      console.error('Database query failed (setAdminCredential):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUsers(): Promise<User[]> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(users).orderBy(desc(users.createdAt));
      return rows.map(mapUser);
    } catch (error) {
      console.error('Database query failed (getUsers):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUserById(id: string): Promise<User | undefined> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(users).where(eq(users.id, id)).limit(1);
      return rows[0] ? mapUser(rows[0]) : undefined;
    } catch (error) {
      console.error('Database query failed (getUserById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
        .limit(1);
      return rows[0] ? mapUser(rows[0]) : undefined;
    } catch (error) {
      console.error('Database query failed (getUserByEmail):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUserByToken(token: string): Promise<User | undefined> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .select()
        .from(users)
        .where(eq(users.verificationToken, token))
        .limit(1);
      return rows[0] ? mapUser(rows[0]) : undefined;
    } catch (error) {
      console.error('Database query failed (getUserByToken):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async upsertFirebaseUser({
    uid,
    email,
    name,
    role,
  }: {
    uid: string;
    email: string;
    name: string;
    role: UserRole;
  }): Promise<User> {
    try {
      await ensureSeeded();
      const cleanEmail = email.toLowerCase();
      const existingByEmail = await this.getUserByEmail(cleanEmail);

      if (existingByEmail && existingByEmail.uid !== uid) {
        const updatedRows = await pgDb
          .update(users)
          .set({
            uid,
            name: existingByEmail.name || name,
            role: role === 'admin' ? 'admin' : existingByEmail.role,
            status: 'approved',
            verifiedAt: existingByEmail.verifiedAt || new Date().toISOString(),
          })
          .where(eq(users.id, existingByEmail.id))
          .returning();
        return mapUser(updatedRows[0]);
      }

      const result = await pgDb
        .insert(users)
        .values({
          id: uid,
          uid,
          name: name || cleanEmail.split('@')[0],
          email: cleanEmail,
          salt: '',
          passwordHash: '',
          role,
          status: 'approved',
          phone: '',
          address: { city: 'Bengaluru', state: 'KA', zip: '560038' },
          verifiedAt: new Date().toISOString(),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: cleanEmail,
            name: name || cleanEmail.split('@')[0],
            status: 'approved',
          },
        })
        .returning();

      return mapUser(result[0]);
    } catch (error) {
      console.error('Database query failed (upsertFirebaseUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addUser(user: User): Promise<User> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .insert(users)
        .values({
          id: user.id,
          uid: user.uid ?? null,
          name: user.name,
          email: user.email,
          salt: user.salt,
          passwordHash: user.passwordHash,
          role: user.role,
          status: user.status,
          phone: user.phone || '',
          address: user.address || { city: 'Bengaluru', state: 'KA', zip: '560038' },
          verificationToken: user.verificationToken ?? null,
          verifiedAt: user.verifiedAt ?? null,
          rejectionReason: user.rejectionReason ?? null,
        })
        .returning();
      return mapUser(rows[0]);
    } catch (error) {
      console.error('Database query failed (addUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    try {
      await ensureSeeded();
      const { createdAt: _c, ...rest } = updates;
      const rows = await pgDb
        .update(users)
        .set(rest)
        .where(eq(users.id, id))
        .returning();
      return rows[0] ? mapUser(rows[0]) : null;
    } catch (error) {
      console.error('Database query failed (updateUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async deleteUser(id: string): Promise<void> {
    try {
      await ensureSeeded();
      await pgDb.delete(users).where(eq(users.id, id));
    } catch (error) {
      console.error('Database query failed (deleteUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getCategories(): Promise<Category[]> {
    try {
      await ensureSeeded();
      return await pgDb.select().from(categories);
    } catch (error) {
      console.error('Database query failed (getCategories):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getCategoryById(id: string): Promise<Category | undefined> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(categories).where(eq(categories.id, id)).limit(1);
      return rows[0];
    } catch (error) {
      console.error('Database query failed (getCategoryById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addCategory(cat: Category): Promise<Category> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .insert(categories)
        .values({
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          icon: cat.icon || 'Package',
        })
        .returning();
      return rows[0];
    } catch (error) {
      console.error('Database query failed (addCategory):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async deleteCategory(id: string): Promise<void> {
    try {
      await ensureSeeded();
      await pgDb.delete(categories).where(eq(categories.id, id));
    } catch (error) {
      console.error('Database query failed (deleteCategory):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getProducts(): Promise<Product[]> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(products).orderBy(desc(products.createdAt));
      return rows.map(mapProduct);
    } catch (error) {
      console.error('Database query failed (getProducts):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getProductById(id: string): Promise<Product | undefined> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(products).where(eq(products.id, id)).limit(1);
      return rows[0] ? mapProduct(rows[0]) : undefined;
    } catch (error) {
      console.error('Database query failed (getProductById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addProduct(prod: Product): Promise<Product> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .insert(products)
        .values({
          id: prod.id,
          name: prod.name,
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          price: prod.price,
          mrp: prod.mrp ?? null,
          stock: prod.stock,
          rating: prod.rating,
          reviewCount: prod.reviewCount,
          featured: prod.featured,
          image: prod.image,
          visualKey: prod.visualKey || 'electronics',
          description: prod.description,
          specs: prod.specs,
        })
        .returning();
      return mapProduct(rows[0]);
    } catch (error) {
      console.error('Database query failed (addProduct):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    try {
      await ensureSeeded();
      const { createdAt: _c, ...rest } = updates;
      const rows = await pgDb
        .update(products)
        .set(rest)
        .where(eq(products.id, id))
        .returning();
      return rows[0] ? mapProduct(rows[0]) : null;
    } catch (error) {
      console.error('Database query failed (updateProduct):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async deleteProduct(id: string): Promise<void> {
    try {
      await ensureSeeded();
      await pgDb.delete(reviews).where(eq(reviews.productId, id));
      await pgDb.delete(products).where(eq(products.id, id));
    } catch (error) {
      console.error('Database query failed (deleteProduct):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getOrders(): Promise<Order[]> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(orders).orderBy(desc(orders.createdAt));
      return rows.map(mapOrder);
    } catch (error) {
      console.error('Database query failed (getOrders):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getOrderById(id: string): Promise<Order | undefined> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(orders).where(eq(orders.id, id)).limit(1);
      return rows[0] ? mapOrder(rows[0]) : undefined;
    } catch (error) {
      console.error('Database query failed (getOrderById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getOrdersByCustomer(customerId: string): Promise<Order[]> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .select()
        .from(orders)
        .where(eq(orders.customerId, customerId))
        .orderBy(desc(orders.createdAt));
      return rows.map(mapOrder);
    } catch (error) {
      console.error('Database query failed (getOrdersByCustomer):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addOrder(order: Order): Promise<Order> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .insert(orders)
        .values({
          id: order.id,
          customerId: order.customerId,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          items: order.items,
          subtotal: order.subtotal,
          coupon: order.coupon ?? null,
          discount: order.discount,
          shippingFee: order.shippingFee,
          tax: order.tax,
          totalAmount: order.totalAmount,
          shippingAddress: order.shippingAddress,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          paymentId: order.paymentId,
          orderStatus: order.orderStatus,
          trackingNumber: order.trackingNumber,
          deliveryPartner: order.deliveryPartner,
          trackingHistory: order.trackingHistory,
          returnInfo: order.returnInfo ?? null,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        })
        .returning();
      return mapOrder(rows[0]);
    } catch (error) {
      console.error('Database query failed (addOrder):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updateOrder(id: string, updates: Partial<Order>): Promise<Order | null> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .update(orders)
        .set(updates)
        .where(eq(orders.id, id))
        .returning();
      return rows[0] ? mapOrder(rows[0]) : null;
    } catch (error) {
      console.error('Database query failed (updateOrder):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getPayments(): Promise<Payment[]> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(payments).orderBy(desc(payments.createdAt));
      return rows.map((r) => ({ ...r, status: r.status as Payment['status'] }));
    } catch (error) {
      console.error('Database query failed (getPayments):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addPayment(payment: Payment): Promise<Payment> {
    try {
      await ensureSeeded();
      const rows = await pgDb.insert(payments).values(payment).returning();
      return { ...rows[0], status: rows[0].status as Payment['status'] };
    } catch (error) {
      console.error('Database query failed (addPayment):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updatePayment(id: string, updates: Partial<Payment>): Promise<Payment | null> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .update(payments)
        .set(updates)
        .where(eq(payments.id, id))
        .returning();
      return rows[0] ? { ...rows[0], status: rows[0].status as Payment['status'] } : null;
    } catch (error) {
      console.error('Database query failed (updatePayment):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getReviews(productId?: string | null): Promise<Review[]> {
    try {
      await ensureSeeded();
      if (productId) {
        return await pgDb
          .select()
          .from(reviews)
          .where(eq(reviews.productId, productId))
          .orderBy(desc(reviews.createdAt));
      }
      return await pgDb.select().from(reviews).orderBy(desc(reviews.createdAt));
    } catch (error) {
      console.error('Database query failed (getReviews):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addReview(review: Review): Promise<Review> {
    try {
      await ensureSeeded();
      const rows = await pgDb.insert(reviews).values(review).returning();
      const prodReviews = await pgDb
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(eq(reviews.productId, review.productId));
      const avg = prodReviews.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, prodReviews.length);
      await pgDb
        .update(products)
        .set({
          rating: parseFloat(avg.toFixed(1)),
          reviewCount: prodReviews.length,
        })
        .where(eq(products.id, review.productId));
      return rows[0];
    } catch (error) {
      console.error('Database query failed (addReview):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getEmails(): Promise<EmailRecord[]> {
    try {
      await ensureSeeded();
      const rows = await pgDb.select().from(emails).orderBy(desc(emails.sentAt));
      return rows.map((r) => ({
        ...r,
        status: r.status as EmailRecord['status'],
        deliveryInfo: r.deliveryInfo as EmailRecord['deliveryInfo'],
      }));
    } catch (error) {
      console.error('Database query failed (getEmails):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addEmail(email: EmailRecord): Promise<EmailRecord> {
    try {
      await ensureSeeded();
      const rows = await pgDb
        .insert(emails)
        .values({
          id: email.id,
          to: email.to,
          recipientName: email.recipientName,
          subject: email.subject,
          type: email.type,
          status: email.status,
          body: email.body,
          sentAt: email.sentAt,
          metadata: email.metadata ?? null,
          deliveryInfo: email.deliveryInfo ?? null,
        })
        .returning();
      return {
        ...rows[0],
        status: rows[0].status as EmailRecord['status'],
        deliveryInfo: rows[0].deliveryInfo as EmailRecord['deliveryInfo'],
      };
    } catch (error) {
      console.error('Database query failed (addEmail):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  if (!url || !serviceKey) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const postgresDb = new PostgresDatabase();
let supabaseDbInstance: SupabaseDatabase | null = null;
let supabaseReady = false;
let lastSupabaseCheckAt = 0;
let inflightCheck: Promise<PostgresDatabase | SupabaseDatabase> | null = null;
const SUPABASE_RECHECK_MS = 15_000;

async function resolveDatabase(): Promise<PostgresDatabase | SupabaseDatabase> {
  if (!isSupabaseConfigured()) {
    return postgresDb;
  }
  if (supabaseReady && supabaseDbInstance) {
    return supabaseDbInstance;
  }
  const now = Date.now();
  if (lastSupabaseCheckAt > 0 && now - lastSupabaseCheckAt < SUPABASE_RECHECK_MS) {
    return postgresDb;
  }
  if (!inflightCheck) {
    inflightCheck = (async () => {
      if (!supabaseDbInstance) {
        supabaseDbInstance = new SupabaseDatabase();
      }
      const ready = await supabaseDbInstance.checkSchemaReady();
      lastSupabaseCheckAt = Date.now();
      if (ready) {
        supabaseReady = true;
        return supabaseDbInstance;
      }
      return postgresDb;
    })().finally(() => {
      inflightCheck = null;
    });
  }
  return inflightCheck;
}

export function getActiveStorageMode(): 'supabase' | 'postgresql' {
  return isSupabaseConfigured() && supabaseReady ? 'supabase' : 'postgresql';
}

class RoutedDatabase {
  async getAdminCredential(): Promise<AdminCredential | null> {
    return (await resolveDatabase()).getAdminCredential();
  }
  async setAdminCredential(cred: AdminCredential): Promise<void> {
    return (await resolveDatabase()).setAdminCredential(cred);
  }
  async getUsers(): Promise<User[]> {
    return (await resolveDatabase()).getUsers();
  }
  async getUserById(id: string): Promise<User | undefined> {
    return (await resolveDatabase()).getUserById(id);
  }
  async getUserByEmail(email: string): Promise<User | undefined> {
    return (await resolveDatabase()).getUserByEmail(email);
  }
  async getUserByToken(token: string): Promise<User | undefined> {
    return (await resolveDatabase()).getUserByToken(token);
  }
  async upsertFirebaseUser(params: {
    uid: string;
    email: string;
    name: string;
    role: UserRole;
  }): Promise<User> {
    return (await resolveDatabase()).upsertFirebaseUser(params);
  }
  async addUser(user: User): Promise<User> {
    return (await resolveDatabase()).addUser(user);
  }
  async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    return (await resolveDatabase()).updateUser(id, updates);
  }
  async deleteUser(id: string): Promise<void> {
    return (await resolveDatabase()).deleteUser(id);
  }
  async getCategories(): Promise<Category[]> {
    return (await resolveDatabase()).getCategories();
  }
  async getCategoryById(id: string): Promise<Category | undefined> {
    return (await resolveDatabase()).getCategoryById(id);
  }
  async addCategory(cat: Category): Promise<Category> {
    return (await resolveDatabase()).addCategory(cat);
  }
  async deleteCategory(id: string): Promise<void> {
    return (await resolveDatabase()).deleteCategory(id);
  }
  async getProducts(): Promise<Product[]> {
    return (await resolveDatabase()).getProducts();
  }
  async getProductById(id: string): Promise<Product | undefined> {
    return (await resolveDatabase()).getProductById(id);
  }
  async addProduct(prod: Product): Promise<Product> {
    return (await resolveDatabase()).addProduct(prod);
  }
  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    return (await resolveDatabase()).updateProduct(id, updates);
  }
  async deleteProduct(id: string): Promise<void> {
    return (await resolveDatabase()).deleteProduct(id);
  }
  async getOrders(): Promise<Order[]> {
    return (await resolveDatabase()).getOrders();
  }
  async getOrderById(id: string): Promise<Order | undefined> {
    return (await resolveDatabase()).getOrderById(id);
  }
  async getOrdersByCustomer(customerId: string): Promise<Order[]> {
    return (await resolveDatabase()).getOrdersByCustomer(customerId);
  }
  async addOrder(order: Order): Promise<Order> {
    return (await resolveDatabase()).addOrder(order);
  }
  async updateOrder(id: string, updates: Partial<Order>): Promise<Order | null> {
    return (await resolveDatabase()).updateOrder(id, updates);
  }
  async getPayments(): Promise<Payment[]> {
    return (await resolveDatabase()).getPayments();
  }
  async addPayment(payment: Payment): Promise<Payment> {
    return (await resolveDatabase()).addPayment(payment);
  }
  async updatePayment(id: string, updates: Partial<Payment>): Promise<Payment | null> {
    return (await resolveDatabase()).updatePayment(id, updates);
  }
  async getReviews(productId?: string | null): Promise<Review[]> {
    return (await resolveDatabase()).getReviews(productId);
  }
  async addReview(review: Review): Promise<Review> {
    return (await resolveDatabase()).addReview(review);
  }
  async getEmails(): Promise<EmailRecord[]> {
    return (await resolveDatabase()).getEmails();
  }
  async addEmail(email: EmailRecord): Promise<EmailRecord> {
    return (await resolveDatabase()).addEmail(email);
  }
}

export const db = new RoutedDatabase();


