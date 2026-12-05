import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface AddressJson {
  street?: string;
  city: string;
  state: string;
  zip: string;
}

export interface OrderItemJson {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  visualKey?: string;
}

export interface TrackingEventJson {
  status: string;
  timestamp: string;
  note: string;
  location: string;
}

export interface ReturnInfoJson {
  returnId: string;
  orderId: string;
  reason: string;
  resolution: 'refund' | 'replace';
  comments?: string;
  pickupSlot: string;
  pickupAddress: Partial<AddressJson>;
  refundAmount: number;
  status: string;
  requestedAt: string;
}

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  uid: text('uid').unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  salt: text('salt').notNull().default(''),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role').notNull().default('customer'),
  status: text('status').notNull().default('pending_approval'),
  phone: text('phone').notNull().default(''),
  address: jsonb('address')
    .$type<AddressJson>()
    .notNull()
    .default({ city: 'Bengaluru', state: 'KA', zip: '560038' }),
  verificationToken: text('verification_token'),
  verifiedAt: text('verified_at'),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  description: text('description').notNull().default(''),
  icon: text('icon').notNull().default('Package'),
});

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  categoryId: text('category_id').notNull(),
  categoryName: text('category_name').notNull(),
  price: doublePrecision('price').notNull(),
  mrp: doublePrecision('mrp'),
  stock: integer('stock').notNull().default(0),
  rating: doublePrecision('rating').notNull().default(5.0),
  reviewCount: integer('review_count').notNull().default(0),
  featured: boolean('featured').notNull().default(false),
  image: text('image').notNull().default(''),
  visualKey: text('visual_key').notNull().default('electronics'),
  description: text('description').notNull().default(''),
  specs: jsonb('specs').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  customerId: text('customer_id').notNull(),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  items: jsonb('items').$type<OrderItemJson[]>().notNull(),
  subtotal: doublePrecision('subtotal').notNull(),
  coupon: text('coupon'),
  discount: doublePrecision('discount').notNull().default(0),
  shippingFee: doublePrecision('shipping_fee').notNull().default(0),
  tax: doublePrecision('tax').notNull().default(0),
  totalAmount: doublePrecision('total_amount').notNull(),
  shippingAddress: jsonb('shipping_address')
    .$type<Partial<AddressJson> & { name?: string; phone?: string }>()
    .notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentStatus: text('payment_status').notNull().default('completed'),
  paymentId: text('payment_id').notNull(),
  orderStatus: text('order_status').notNull().default('confirmed'),
  trackingNumber: text('tracking_number').notNull(),
  deliveryPartner: text('delivery_partner').notNull(),
  trackingHistory: jsonb('tracking_history').$type<TrackingEventJson[]>().notNull().default([]),
  returnInfo: jsonb('return_info').$type<ReturnInfoJson | null>(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull(),
  customerId: text('customer_id').notNull(),
  customerName: text('customer_name').notNull(),
  amount: doublePrecision('amount').notNull(),
  discount: doublePrecision('discount').default(0),
  coupon: text('coupon'),
  paymentMethod: text('payment_method').notNull(),
  gatewayRef: text('gateway_ref').notNull(),
  status: text('status').notNull().default('success'),
  createdAt: text('created_at').notNull(),
});

export const reviews = pgTable('reviews', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull(),
  customerId: text('customer_id').notNull(),
  customerName: text('customer_name').notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  verifiedPurchase: boolean('verified_purchase').notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const emails = pgTable('emails', {
  id: text('id').primaryKey(),
  to: text('to_address').notNull(),
  recipientName: text('recipient_name').notNull(),
  subject: text('subject').notNull(),
  type: text('type').notNull(),
  status: text('status').notNull().default('sent'),
  body: text('body').notNull(),
  sentAt: text('sent_at').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  deliveryInfo: jsonb('delivery_info').$type<Record<string, unknown>>(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
});
