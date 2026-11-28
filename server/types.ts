export type UserRole = 'admin' | 'customer';
export type UserStatus = 'approved' | 'pending_approval' | 'rejected';

export interface Address {
  street?: string;
  city: string;
  state: string;
  zip: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  phone?: string;
  address?: Address;
  verificationToken?: string | null;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export type PublicUser = Omit<User, 'salt' | 'passwordHash' | 'verificationToken'>;

export interface AdminCredential {
  email: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon?: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  price: number;
  mrp?: number;
  stock: number;
  rating: number;
  reviewCount: number;
  featured: boolean;
  image: string;
  visualKey?: string;
  description: string;
  specs: string[];
  createdAt?: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  visualKey?: string;
}

export interface TrackingEvent {
  status: string;
  timestamp: string;
  note: string;
  location: string;
}

export interface ReturnInfo {
  returnId: string;
  orderId: string;
  reason: string;
  resolution: 'refund' | 'replace';
  comments?: string;
  pickupSlot: string;
  pickupAddress: Partial<Address>;
  refundAmount: number;
  status: string;
  requestedAt: string;
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'return_in_progress'
  | 'cancelled';

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  coupon?: string | null;
  discount: number;
  shippingFee: number;
  tax: number;
  totalAmount: number;
  shippingAddress: Partial<Address> & { name?: string; phone?: string };
  paymentMethod: string;
  paymentStatus: 'completed' | 'pending' | 'refunded';
  paymentId: string;
  orderStatus: OrderStatus;
  trackingNumber: string;
  deliveryPartner: string;
  trackingHistory: TrackingEvent[];
  returnInfo?: ReturnInfo;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  amount: number;
  discount?: number;
  coupon?: string | null;
  paymentMethod: string;
  gatewayRef: string;
  status: 'success' | 'refunded' | 'failed';
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface EmailRecord {
  id: string;
  to: string;
  recipientName: string;
  subject: string;
  type: string;
  status: 'sent' | 'logged';
  body: string;
  sentAt: string;
  metadata?: Record<string, unknown>;
  deliveryInfo?: {
    service: string;
    messageId?: string;
    id?: string;
    error?: string;
    delivered: boolean;
  };
}

export interface StoreData {
  adminCredential: AdminCredential | null;
  users: User[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  payments: Payment[];
  reviews: Review[];
  emails: EmailRecord[];
}
