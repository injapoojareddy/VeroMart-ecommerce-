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
  role: UserRole;
  status: UserStatus;
  phone?: string;
  address?: Address;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon?: string;
  itemCount?: number;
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

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  visualKey?: string;
  stock: number;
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
  refundAmount: number;
  status: string;
  requestedAt: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: {
    productId: string;
    name: string;
    price: number;
    quantity: number;
    image: string;
    visualKey?: string;
  }[];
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
  orderStatus: string;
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
  status: string;
  body: string;
  sentAt: string;
}

export interface AdminReport {
  totalRevenue: number;
  totalOrders: number;
  completedOrdersCount: number;
  averageOrderValue: number;
  totalCustomers: number;
  pendingCustomers: number;
  approvedCustomers: number;
  categorySales: Record<string, number>;
  topProducts: {
    id: string;
    name: string;
    categoryName: string;
    price: number;
    unitsSold: number;
    revenue: number;
  }[];
}

export interface DeliveryLocation {
  city: string;
  state: string;
  pincode: string;
  eta: string;
}
