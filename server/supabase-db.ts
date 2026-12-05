import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { buildInitialSeedRecords, SEED_CATEGORIES, SEED_PRODUCTS } from './seed-data.ts';
import type {
  Address,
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

interface UserRow {
  id: string;
  uid: string | null;
  name: string;
  email: string;
  salt: string;
  password_hash: string;
  role: string;
  status: string;
  phone: string;
  address: Address;
  verification_token: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
  created_at: string;
}

interface ProductRow {
  id: string;
  name: string;
  category_id: string;
  category_name: string;
  price: number;
  mrp: number | null;
  stock: number;
  rating: number;
  review_count: number;
  featured: boolean;
  image: string;
  visual_key: string;
  description: string;
  specs: string[];
  created_at: string;
}

interface OrderRow {
  id: string;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  items: Order['items'];
  subtotal: number;
  coupon: string | null;
  discount: number;
  shipping_fee: number;
  tax: number;
  total_amount: number;
  shipping_address: Order['shippingAddress'];
  payment_method: string;
  payment_status: string;
  payment_id: string;
  order_status: string;
  tracking_number: string;
  delivery_partner: string;
  tracking_history: Order['trackingHistory'];
  return_info: Order['returnInfo'];
  created_at: string;
  updated_at: string;
}

interface PaymentRow {
  id: string;
  order_id: string;
  customer_id: string;
  customer_name: string;
  amount: number;
  discount: number | null;
  coupon: string | null;
  payment_method: string;
  gateway_ref: string;
  status: string;
  created_at: string;
}

interface ReviewRow {
  id: string;
  product_id: string;
  customer_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  verified_purchase: boolean;
  created_at: string;
}

interface EmailRow {
  id: string;
  to_address: string;
  recipient_name: string;
  subject: string;
  type: string;
  status: string;
  body: string;
  sent_at: string;
  metadata: Record<string, unknown> | null;
  delivery_info: EmailRecord['deliveryInfo'] | null;
}

function getSupabaseCredentials(): { url: string; serviceRoleKey: string } {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('Invalid SUPABASE_URL configuration.');
  }
  if (parsedUrl.protocol !== 'https:') {
    throw new Error('SUPABASE_URL must use https:// protocol.');
  }
  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required when Supabase backend is enabled.');
  }
  return { url: parsedUrl.toString().replace(/\/$/, ''), serviceRoleKey };
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    email: row.email,
    salt: row.salt,
    passwordHash: row.password_hash,
    role: row.role as UserRole,
    status: row.status as UserStatus,
    phone: row.phone,
    address: row.address,
    verificationToken: row.verification_token,
    verifiedAt: row.verified_at,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
  };
}

function mapProductRow(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    price: row.price,
    mrp: row.mrp,
    stock: row.stock,
    rating: row.rating,
    reviewCount: row.review_count,
    featured: row.featured,
    image: row.image,
    visualKey: row.visual_key,
    description: row.description,
    specs: row.specs || [],
    createdAt: row.created_at,
  };
}

function mapOrderRow(row: OrderRow): Order {
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    items: row.items,
    subtotal: row.subtotal,
    coupon: row.coupon,
    discount: row.discount,
    shippingFee: row.shipping_fee,
    tax: row.tax,
    totalAmount: row.total_amount,
    shippingAddress: row.shipping_address,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status as Order['paymentStatus'],
    paymentId: row.payment_id,
    orderStatus: row.order_status as OrderStatus,
    trackingNumber: row.tracking_number,
    deliveryPartner: row.delivery_partner,
    trackingHistory: row.tracking_history || [],
    returnInfo: row.return_info,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPaymentRow(row: PaymentRow): Payment {
  return {
    id: row.id,
    orderId: row.order_id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    amount: row.amount,
    discount: row.discount,
    coupon: row.coupon,
    paymentMethod: row.payment_method,
    gatewayRef: row.gateway_ref,
    status: row.status as Payment['status'],
    createdAt: row.created_at,
  };
}

function mapReviewRow(row: ReviewRow): Review {
  return {
    id: row.id,
    productId: row.product_id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    rating: row.rating,
    comment: row.comment,
    verifiedPurchase: row.verified_purchase,
    createdAt: row.created_at,
  };
}

function mapEmailRow(row: EmailRow): EmailRecord {
  return {
    id: row.id,
    to: row.to_address,
    recipientName: row.recipient_name,
    subject: row.subject,
    type: row.type,
    status: row.status as EmailRecord['status'],
    body: row.body,
    sentAt: row.sent_at,
    metadata: row.metadata,
    deliveryInfo: row.delivery_info,
  };
}

function toUserInsert(user: Omit<User, 'createdAt'>): Omit<UserRow, 'created_at'> {
  return {
    id: user.id,
    uid: user.uid ?? null,
    name: user.name,
    email: user.email.trim().toLowerCase(),
    salt: user.salt,
    password_hash: user.passwordHash,
    role: user.role,
    status: user.status,
    phone: user.phone || '',
    address: user.address || { city: 'Bengaluru', state: 'KA', zip: '560038' },
    verification_token: user.verificationToken ?? null,
    verified_at: user.verifiedAt ?? null,
    rejection_reason: user.rejectionReason ?? null,
  };
}

function toProductInsert(prod: Omit<Product, 'createdAt'>): Omit<ProductRow, 'created_at'> {
  return {
    id: prod.id,
    name: prod.name,
    category_id: prod.categoryId,
    category_name: prod.categoryName,
    price: prod.price,
    mrp: prod.mrp ?? null,
    stock: prod.stock,
    rating: prod.rating,
    review_count: prod.reviewCount,
    featured: prod.featured,
    image: prod.image,
    visual_key: prod.visualKey || 'electronics',
    description: prod.description,
    specs: prod.specs,
  };
}

function toOrderRow(order: Order): OrderRow {
  return {
    id: order.id,
    customer_id: order.customerId,
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    items: order.items,
    subtotal: order.subtotal,
    coupon: order.coupon ?? null,
    discount: order.discount,
    shipping_fee: order.shippingFee,
    tax: order.tax,
    total_amount: order.totalAmount,
    shipping_address: order.shippingAddress,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    payment_id: order.paymentId,
    order_status: order.orderStatus,
    tracking_number: order.trackingNumber,
    delivery_partner: order.deliveryPartner,
    tracking_history: order.trackingHistory,
    return_info: order.returnInfo ?? null,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
  };
}

function toPaymentRow(payment: Payment): PaymentRow {
  return {
    id: payment.id,
    order_id: payment.orderId,
    customer_id: payment.customerId,
    customer_name: payment.customerName,
    amount: payment.amount,
    discount: payment.discount ?? 0,
    coupon: payment.coupon ?? null,
    payment_method: payment.paymentMethod,
    gateway_ref: payment.gatewayRef,
    status: payment.status,
    created_at: payment.createdAt,
  };
}

function toReviewRow(review: Review): ReviewRow {
  return {
    id: review.id,
    product_id: review.productId,
    customer_id: review.customerId,
    customer_name: review.customerName,
    rating: review.rating,
    comment: review.comment,
    verified_purchase: review.verifiedPurchase,
    created_at: review.createdAt,
  };
}

function toEmailRow(email: EmailRecord): EmailRow {
  return {
    id: email.id,
    to_address: email.to,
    recipient_name: email.recipientName,
    subject: email.subject,
    type: email.type,
    status: email.status,
    body: email.body,
    sent_at: email.sentAt,
    metadata: email.metadata ?? null,
    delivery_info: email.deliveryInfo ?? null,
  };
}

export class SupabaseDatabase {
  private client: SupabaseClient | null = null;
  private seedPromise: Promise<void> | null = null;
  private schemaLogged = false;

  private getClient(): SupabaseClient {
    if (!this.client) {
      const { url, serviceRoleKey } = getSupabaseCredentials();
      this.client = createClient(url, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
    }
    return this.client;
  }

  async checkSchemaReady(): Promise<boolean> {
    try {
      const { error } = await this.getClient().from('categories').select('id').limit(1);
      if (error) {
        if (!this.schemaLogged) {
          this.schemaLogged = true;
          console.info(
            `[db] Using PostgreSQL fallback until Supabase migration & GRANT for service_role are applied (${error.code || 'unknown'}).`
          );
        }
        return false;
      }
      this.schemaLogged = false;
      return true;
    } catch {
      if (!this.schemaLogged) {
        this.schemaLogged = true;
        console.info('[db] Supabase unreachable; using PostgreSQL fallback.');
      }
      return false;
    }
  }

  private async ensureSeeded(): Promise<void> {
    if (!this.seedPromise) {
      this.seedPromise = (async () => {
        const supabase = this.getClient();
        const { data: existingCats, error: catCheckError } = await supabase
          .from('categories')
          .select('id')
          .limit(1);

        if (catCheckError) {
          throw catCheckError;
        }
        if (existingCats && existingCats.length > 0) return;

        const { error: catErr } = await supabase
          .from('categories')
          .upsert(SEED_CATEGORIES, { onConflict: 'id', ignoreDuplicates: true });
        if (catErr) throw catErr;

        const { error: prodErr } = await supabase
          .from('products')
          .upsert(SEED_PRODUCTS.map(toProductInsert), { onConflict: 'id', ignoreDuplicates: true });
        if (prodErr) throw prodErr;

        const seed = buildInitialSeedRecords();

        const { error: usrErr } = await supabase
          .from('users')
          .upsert(seed.users.map(toUserInsert), { onConflict: 'id', ignoreDuplicates: true });
        if (usrErr) throw usrErr;

        const { error: ordErr } = await supabase
          .from('orders')
          .upsert(toOrderRow(seed.order), { onConflict: 'id', ignoreDuplicates: true });
        if (ordErr) throw ordErr;

        const { error: payErr } = await supabase
          .from('payments')
          .upsert(toPaymentRow(seed.payment), { onConflict: 'id', ignoreDuplicates: true });
        if (payErr) throw payErr;

        const { error: revErr } = await supabase
          .from('reviews')
          .upsert(toReviewRow(seed.review), { onConflict: 'id', ignoreDuplicates: true });
        if (revErr) throw revErr;

        const { error: emlErr } = await supabase
          .from('emails')
          .upsert(toEmailRow(seed.email), { onConflict: 'id', ignoreDuplicates: true });
        if (emlErr) throw emlErr;
      })().catch((err) => {
        this.seedPromise = null;
        throw err;
      });
    }
    await this.seedPromise;
  }

  async getAdminCredential(): Promise<AdminCredential | null> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('app_settings')
        .select('value')
        .eq('key', 'admin_credential')
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? (data.value as AdminCredential) : null;
    } catch (error) {
      console.error('Supabase query failed (getAdminCredential):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async setAdminCredential(cred: AdminCredential): Promise<void> {
    try {
      await this.ensureSeeded();
      const { error } = await this.getClient()
        .from('app_settings')
        .upsert({ key: 'admin_credential', value: cred }, { onConflict: 'key' });
      if (error) throw error;
    } catch (error) {
      console.error('Supabase query failed (setAdminCredential):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUsers(): Promise<User[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as UserRow[]).map(mapUserRow);
    } catch (error) {
      console.error('Supabase query failed (getUsers):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUserById(id: string): Promise<User | undefined> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('users')
        .select('*')
        .eq('id', id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? mapUserRow(data as UserRow) : undefined;
    } catch (error) {
      console.error('Supabase query failed (getUserById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('users')
        .select('*')
        .eq('email', email.trim().toLowerCase())
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? mapUserRow(data as UserRow) : undefined;
    } catch (error) {
      console.error('Supabase query failed (getUserByEmail):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getUserByToken(token: string): Promise<User | undefined> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('users')
        .select('*')
        .eq('verification_token', token)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? mapUserRow(data as UserRow) : undefined;
    } catch (error) {
      console.error('Supabase query failed (getUserByToken):', error);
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
      await this.ensureSeeded();
      const cleanEmail = email.toLowerCase();
      const existingByEmail = await this.getUserByEmail(cleanEmail);

      if (existingByEmail && existingByEmail.uid !== uid) {
        const { data, error } = await this.getClient()
          .from('users')
          .update({
            uid,
            name: existingByEmail.name || name,
            role: role === 'admin' ? 'admin' : existingByEmail.role,
            status: 'approved',
            verified_at: existingByEmail.verifiedAt || new Date().toISOString(),
          })
          .eq('id', existingByEmail.id)
          .select('*')
          .single();
        if (error) throw error;
        return mapUserRow(data as UserRow);
      }

      const { data, error } = await this.getClient()
        .from('users')
        .upsert(
          {
            id: uid,
            uid,
            name: name || cleanEmail.split('@')[0],
            email: cleanEmail,
            salt: '',
            password_hash: '',
            role: role === 'admin' ? 'admin' : existingByEmail?.role || role,
            status: 'approved',
            phone: existingByEmail?.phone || '',
            address: existingByEmail?.address || { city: 'Bengaluru', state: 'KA', zip: '560038' },
            verified_at: existingByEmail?.verifiedAt || new Date().toISOString(),
          },
          { onConflict: 'uid' }
        )
        .select('*')
        .single();
      if (error) throw error;
      return mapUserRow(data as UserRow);
    } catch (error) {
      console.error('Supabase query failed (upsertFirebaseUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addUser(user: User): Promise<User> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('users')
        .insert(toUserInsert(user))
        .select('*')
        .single();
      if (error) throw error;
      return mapUserRow(data as UserRow);
    } catch (error) {
      console.error('Supabase query failed (addUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    try {
      await this.ensureSeeded();
      const payload: Partial<UserRow> = {};
      if (updates.uid !== undefined) payload.uid = updates.uid;
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.email !== undefined) payload.email = updates.email.trim().toLowerCase();
      if (updates.salt !== undefined) payload.salt = updates.salt;
      if (updates.passwordHash !== undefined) payload.password_hash = updates.passwordHash;
      if (updates.role !== undefined) payload.role = updates.role;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.phone !== undefined) payload.phone = updates.phone;
      if (updates.address !== undefined) payload.address = updates.address;
      if (updates.verificationToken !== undefined) payload.verification_token = updates.verificationToken;
      if (updates.verifiedAt !== undefined) payload.verified_at = updates.verifiedAt;
      if (updates.rejectionReason !== undefined) payload.rejection_reason = updates.rejectionReason;

      const { data, error } = await this.getClient()
        .from('users')
        .update(payload)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data ? mapUserRow(data as UserRow) : null;
    } catch (error) {
      console.error('Supabase query failed (updateUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async deleteUser(id: string): Promise<void> {
    try {
      await this.ensureSeeded();
      const { error } = await this.getClient().from('users').delete().eq('id', id);
      if (error) throw error;
    } catch (error) {
      console.error('Supabase query failed (deleteUser):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getCategories(): Promise<Category[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient().from('categories').select('*');
      if (error) throw error;
      return data as Category[];
    } catch (error) {
      console.error('Supabase query failed (getCategories):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getCategoryById(id: string): Promise<Category | undefined> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('categories')
        .select('*')
        .eq('id', id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data as Category | null) ?? undefined;
    } catch (error) {
      console.error('Supabase query failed (getCategoryById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addCategory(cat: Category): Promise<Category> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('categories')
        .insert({
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          icon: cat.icon || 'Package',
        })
        .select('*')
        .single();
      if (error) throw error;
      return data as Category;
    } catch (error) {
      console.error('Supabase query failed (addCategory):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async deleteCategory(id: string): Promise<void> {
    try {
      await this.ensureSeeded();
      const { error } = await this.getClient().from('categories').delete().eq('id', id);
      if (error) throw error;
    } catch (error) {
      console.error('Supabase query failed (deleteCategory):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getProducts(): Promise<Product[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as ProductRow[]).map(mapProductRow);
    } catch (error) {
      console.error('Supabase query failed (getProducts):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getProductById(id: string): Promise<Product | undefined> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('products')
        .select('*')
        .eq('id', id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? mapProductRow(data as ProductRow) : undefined;
    } catch (error) {
      console.error('Supabase query failed (getProductById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addProduct(prod: Product): Promise<Product> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('products')
        .insert(toProductInsert(prod))
        .select('*')
        .single();
      if (error) throw error;
      return mapProductRow(data as ProductRow);
    } catch (error) {
      console.error('Supabase query failed (addProduct):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    try {
      await this.ensureSeeded();
      const payload: Partial<ProductRow> = {};
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.categoryId !== undefined) payload.category_id = updates.categoryId;
      if (updates.categoryName !== undefined) payload.category_name = updates.categoryName;
      if (updates.price !== undefined) payload.price = updates.price;
      if (updates.mrp !== undefined) payload.mrp = updates.mrp;
      if (updates.stock !== undefined) payload.stock = updates.stock;
      if (updates.rating !== undefined) payload.rating = updates.rating;
      if (updates.reviewCount !== undefined) payload.review_count = updates.reviewCount;
      if (updates.featured !== undefined) payload.featured = updates.featured;
      if (updates.image !== undefined) payload.image = updates.image;
      if (updates.visualKey !== undefined) payload.visual_key = updates.visualKey;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.specs !== undefined) payload.specs = updates.specs;

      const { data, error } = await this.getClient()
        .from('products')
        .update(payload)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data ? mapProductRow(data as ProductRow) : null;
    } catch (error) {
      console.error('Supabase query failed (updateProduct):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async deleteProduct(id: string): Promise<void> {
    try {
      await this.ensureSeeded();
      const { error: revErr } = await this.getClient().from('reviews').delete().eq('product_id', id);
      if (revErr) throw revErr;
      const { error: prodErr } = await this.getClient().from('products').delete().eq('id', id);
      if (prodErr) throw prodErr;
    } catch (error) {
      console.error('Supabase query failed (deleteProduct):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getOrders(): Promise<Order[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as OrderRow[]).map(mapOrderRow);
    } catch (error) {
      console.error('Supabase query failed (getOrders):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getOrderById(id: string): Promise<Order | undefined> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('orders')
        .select('*')
        .eq('id', id)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? mapOrderRow(data as OrderRow) : undefined;
    } catch (error) {
      console.error('Supabase query failed (getOrderById):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getOrdersByCustomer(customerId: string): Promise<Order[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('orders')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as OrderRow[]).map(mapOrderRow);
    } catch (error) {
      console.error('Supabase query failed (getOrdersByCustomer):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addOrder(order: Order): Promise<Order> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('orders')
        .insert(toOrderRow(order))
        .select('*')
        .single();
      if (error) throw error;
      return mapOrderRow(data as OrderRow);
    } catch (error) {
      console.error('Supabase query failed (addOrder):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updateOrder(id: string, updates: Partial<Order>): Promise<Order | null> {
    try {
      await this.ensureSeeded();
      const payload: Partial<OrderRow> = {};
      if (updates.customerId !== undefined) payload.customer_id = updates.customerId;
      if (updates.customerName !== undefined) payload.customer_name = updates.customerName;
      if (updates.customerEmail !== undefined) payload.customer_email = updates.customerEmail;
      if (updates.items !== undefined) payload.items = updates.items;
      if (updates.subtotal !== undefined) payload.subtotal = updates.subtotal;
      if (updates.coupon !== undefined) payload.coupon = updates.coupon;
      if (updates.discount !== undefined) payload.discount = updates.discount;
      if (updates.shippingFee !== undefined) payload.shipping_fee = updates.shippingFee;
      if (updates.tax !== undefined) payload.tax = updates.tax;
      if (updates.totalAmount !== undefined) payload.total_amount = updates.totalAmount;
      if (updates.shippingAddress !== undefined) payload.shipping_address = updates.shippingAddress;
      if (updates.paymentMethod !== undefined) payload.payment_method = updates.paymentMethod;
      if (updates.paymentStatus !== undefined) payload.payment_status = updates.paymentStatus;
      if (updates.paymentId !== undefined) payload.payment_id = updates.paymentId;
      if (updates.orderStatus !== undefined) payload.order_status = updates.orderStatus;
      if (updates.trackingNumber !== undefined) payload.tracking_number = updates.trackingNumber;
      if (updates.deliveryPartner !== undefined) payload.delivery_partner = updates.deliveryPartner;
      if (updates.trackingHistory !== undefined) payload.tracking_history = updates.trackingHistory;
      if (updates.returnInfo !== undefined) payload.return_info = updates.returnInfo;
      if (updates.updatedAt !== undefined) payload.updated_at = updates.updatedAt;

      const { data, error } = await this.getClient()
        .from('orders')
        .update(payload)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data ? mapOrderRow(data as OrderRow) : null;
    } catch (error) {
      console.error('Supabase query failed (updateOrder):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getPayments(): Promise<Payment[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('payments')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as PaymentRow[]).map(mapPaymentRow);
    } catch (error) {
      console.error('Supabase query failed (getPayments):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addPayment(payment: Payment): Promise<Payment> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('payments')
        .insert(toPaymentRow(payment))
        .select('*')
        .single();
      if (error) throw error;
      return mapPaymentRow(data as PaymentRow);
    } catch (error) {
      console.error('Supabase query failed (addPayment):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async updatePayment(id: string, updates: Partial<Payment>): Promise<Payment | null> {
    try {
      await this.ensureSeeded();
      const payload: Partial<PaymentRow> = {};
      if (updates.orderId !== undefined) payload.order_id = updates.orderId;
      if (updates.customerId !== undefined) payload.customer_id = updates.customerId;
      if (updates.customerName !== undefined) payload.customer_name = updates.customerName;
      if (updates.amount !== undefined) payload.amount = updates.amount;
      if (updates.discount !== undefined) payload.discount = updates.discount;
      if (updates.coupon !== undefined) payload.coupon = updates.coupon;
      if (updates.paymentMethod !== undefined) payload.payment_method = updates.paymentMethod;
      if (updates.gatewayRef !== undefined) payload.gateway_ref = updates.gatewayRef;
      if (updates.status !== undefined) payload.status = updates.status;

      const { data, error } = await this.getClient()
        .from('payments')
        .update(payload)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data ? mapPaymentRow(data as PaymentRow) : null;
    } catch (error) {
      console.error('Supabase query failed (updatePayment):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getReviews(productId?: string | null): Promise<Review[]> {
    try {
      await this.ensureSeeded();
      let query = this.getClient().from('reviews').select('*').order('created_at', { ascending: false });
      if (productId) {
        query = query.eq('product_id', productId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data as ReviewRow[]).map(mapReviewRow);
    } catch (error) {
      console.error('Supabase query failed (getReviews):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addReview(review: Review): Promise<Review> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('reviews')
        .insert(toReviewRow(review))
        .select('*')
        .single();
      if (error) throw error;

      const { data: prodReviews, error: revQueryErr } = await this.getClient()
        .from('reviews')
        .select('rating')
        .eq('product_id', review.productId);
      if (revQueryErr) throw revQueryErr;

      const rows = (prodReviews as Array<{ rating: number }>) || [];
      const avg = rows.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, rows.length);

      const { error: prodUpdateErr } = await this.getClient()
        .from('products')
        .update({
          rating: parseFloat(avg.toFixed(1)),
          review_count: rows.length,
        })
        .eq('id', review.productId);
      if (prodUpdateErr) throw prodUpdateErr;

      return mapReviewRow(data as ReviewRow);
    } catch (error) {
      console.error('Supabase query failed (addReview):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async getEmails(): Promise<EmailRecord[]> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('emails')
        .select('*')
        .order('sent_at', { ascending: false });
      if (error) throw error;
      return (data as EmailRow[]).map(mapEmailRow);
    } catch (error) {
      console.error('Supabase query failed (getEmails):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }

  async addEmail(email: EmailRecord): Promise<EmailRecord> {
    try {
      await this.ensureSeeded();
      const { data, error } = await this.getClient()
        .from('emails')
        .insert(toEmailRow(email))
        .select('*')
        .single();
      if (error) throw error;
      return mapEmailRow(data as EmailRow);
    } catch (error) {
      console.error('Supabase query failed (addEmail):', error);
      throw new Error('Database query failed. Please try again later.', { cause: error });
    }
  }
}
