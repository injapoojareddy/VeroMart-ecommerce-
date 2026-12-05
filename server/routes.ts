import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import {
  authenticate,
  generateToken,
  hashPassword,
  sanitizeUser,
  timingSafeStringEqual,
  verifyPassword,
} from './auth.ts';
import { db, getActiveStorageMode } from './db.ts';
import {
  sendAccountApprovedEmail,
  sendAccountRejectedEmail,
  sendDeliveryStatusUpdateEmail,
  sendOrderCancellationEmail,
  sendOrderConfirmationEmail,
  sendRefundConfirmationEmail,
  sendRegistrationPendingEmail,
  sendReturnConfirmationEmail,
  sendVerificationTokenLinkEmail,
} from './mailer.ts';
import type { Order, OrderItem, OrderStatus, Payment, Product, Review, User } from './types.ts';

export const COUPONS: Record<
  string,
  { code: string; type: 'percent' | 'flat' | 'shipping'; value: number; minOrder: number; label: string }
> = {
  WELCOME10: { code: 'WELCOME10', type: 'percent', value: 10, minOrder: 0, label: '10% OFF' },
  FESTIVE20: { code: 'FESTIVE20', type: 'percent', value: 20, minOrder: 0, label: '20% OFF' },
  FLAT500: { code: 'FLAT500', type: 'flat', value: 500, minOrder: 1500, label: '₹500 OFF (Min ₹1,500)' },
  FREESHIP: { code: 'FREESHIP', type: 'shipping', value: 99, minOrder: 0, label: 'Free Express Delivery' },
  VERO25: { code: 'VERO25', type: 'percent', value: 25, minOrder: 2000, label: '25% OFF (Min ₹2,000)' },
  MEGA50: { code: 'MEGA50', type: 'percent', value: 50, minOrder: 0, label: '50% OFF Demo' },
};

const PINCODE_DIRECTORY: Record<string, { city: string; state: string; eta: string }> = {
  '560038': { city: 'Bengaluru', state: 'KA', eta: 'Tomorrow by 6 PM' },
  '560001': { city: 'Bengaluru Central', state: 'KA', eta: 'Tomorrow by 6 PM' },
  '400001': { city: 'Mumbai', state: 'MH', eta: 'Tomorrow by 8 PM' },
  '400050': { city: 'Mumbai Bandra', state: 'MH', eta: 'Tomorrow by 8 PM' },
  '110001': { city: 'New Delhi', state: 'DL', eta: '2 Days Express' },
  '500001': { city: 'Hyderabad', state: 'TS', eta: 'Tomorrow by 9 PM' },
  '600001': { city: 'Chennai', state: 'TN', eta: '2 Days Express' },
  '411001': { city: 'Pune', state: 'MH', eta: '2 Days Express' },
  '700001': { city: 'Kolkata', state: 'WB', eta: '2–3 Days' },
  '380001': { city: 'Ahmedabad', state: 'GJ', eta: '2–3 Days' },
};

function isSafeImageUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.trim()) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

function getBaseUrl(req: Request): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') return appUrl.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'veromart-api',
      storage: getActiveStorageMode(),
    });
  });

  // --- AUTHENTICATION & ADMIN BOOTSTRAP ---

  router.post('/auth/firebase-session', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
        return;
      }
      res.json({ success: true, user: sanitizeUser(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Session sync failed' });
    }
  });

  router.get('/auth/admin-status', async (_req: Request, res: Response) => {
    try {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const claimedCred = await db.getAdminCredential();
      res.json({
        envManaged: Boolean(envPasscode),
        claimed: Boolean(envPasscode || claimedCred),
        adminEmail: claimedCred?.email || 'admin@veromart.in',
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin status' });
    }
  });

  router.post('/auth/admin-claim', async (req: Request, res: Response) => {
    try {
      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        res.status(403).json({ error: 'Admin passcode is managed by environment secrets.' });
        return;
      }
      if (await db.getAdminCredential()) {
        res.status(409).json({ error: 'Admin account has already been claimed. Please sign in.' });
        return;
      }

      const email =
        typeof req.body?.email === 'string' && req.body.email.trim()
          ? req.body.email.trim().toLowerCase()
          : 'admin@veromart.in';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 6) {
        res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      await db.setAdminCredential({
        email,
        salt,
        passwordHash: hash,
        claimedAt: new Date().toISOString(),
      });

      const adminUser = {
        id: 'usr_admin',
        name: 'Store Administrator',
        email,
        role: 'admin' as const,
        status: 'approved' as const,
        createdAt: new Date().toISOString(),
      };
      const token = generateToken(adminUser);
      res.status(201).json({ success: true, token, user: adminUser });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Admin setup failed' });
    }
  });

  router.post('/auth/register', async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
      const address = req.body?.address && typeof req.body.address === 'object' ? req.body.address : {};

      if (!name || !email || password.length < 6) {
        res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
        return;
      }

      if ((await db.getUserByEmail(email)) || email === 'admin@veromart.in') {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const verificationToken = `tok_${crypto.randomBytes(20).toString('hex')}`;

      const newUser: User = {
        id: `usr_${crypto.randomUUID().slice(0, 8)}`,
        uid: null,
        name,
        email,
        salt,
        passwordHash: hash,
        role: 'customer',
        status: 'pending_approval',
        phone,
        address: {
          street: typeof address.street === 'string' ? address.street.trim() : '',
          city: typeof address.city === 'string' ? address.city.trim() : 'Bengaluru',
          state: typeof address.state === 'string' ? address.state.trim() : 'KA',
          zip: typeof address.zip === 'string' ? address.zip.trim() : '560038',
        },
        verificationToken,
        verifiedAt: null,
        rejectionReason: null,
        createdAt: new Date().toISOString(),
      };

      const saved = await db.addUser(newUser);
      const emailRecord = await sendRegistrationPendingEmail(saved);
      const token = generateToken(saved);

      res.status(201).json({
        success: true,
        message: 'Registration received! Account is waiting for administrator approval.',
        token,
        user: sanitizeUser(saved),
        emailSent: emailRecord,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed' });
    }
  });

  router.post('/auth/login', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      const claimedCred = await db.getAdminCredential();
      const isAdminEmail =
        email === 'admin@veromart.in' ||
        email === 'admin@store.com' ||
        (claimedCred && email === claimedCred.email.toLowerCase());

      if (isAdminEmail) {
        let validAdmin = false;
        if (envPasscode) {
          validAdmin = timingSafeStringEqual(password, envPasscode);
        } else if (claimedCred) {
          validAdmin = verifyPassword(password, claimedCred.salt, claimedCred.passwordHash);
        } else {
          res.status(403).json({
            error: 'Admin password has not been claimed yet. Use the Admin Setup tab to claim it first.',
          });
          return;
        }

        if (!validAdmin) {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        const adminUser = {
          id: 'usr_admin',
          name: 'Store Administrator',
          email: claimedCred?.email || email,
          role: 'admin' as const,
          status: 'approved' as const,
          createdAt: new Date().toISOString(),
        };
        const token = generateToken(adminUser);
        res.json({ success: true, token, user: adminUser });
        return;
      }

      const user = await db.getUserByEmail(email);
      if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = generateToken(user);
      res.json({ success: true, token, user: sanitizeUser(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Sign in failed' });
    }
  });

  router.post('/auth/demo-login', async (req: Request, res: Response) => {
    try {
      const account = typeof req.body?.account === 'string' ? req.body.account : 'john';
      const targetEmail = account === 'alice' ? 'alice@example.com' : 'john@example.com';
      const user = await db.getUserByEmail(targetEmail);
      if (!user || user.role === 'admin') {
        res.status(404).json({ error: 'Demo customer account not available.' });
        return;
      }
      const token = generateToken(user);
      res.json({ success: true, token, user: sanitizeUser(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Demo login failed' });
    }
  });

  router.get('/auth/me', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }
      res.json({ user: sanitizeUser(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Auth check failed' });
    }
  });

  router.get('/auth/verify-token', async (req: Request, res: Response) => {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      if (!token) {
        res.status(400).send('<h2>Missing verification token.</h2>');
        return;
      }
      const user = await db.getUserByToken(token);
      if (!user) {
        res.status(404).send('<h2>Invalid or expired verification token.</h2>');
        return;
      }
      const updated = await db.updateUser(user.id, {
        status: 'approved',
        verifiedAt: new Date().toISOString(),
        verificationToken: null,
        rejectionReason: null,
      });
      if (updated) {
        await sendAccountApprovedEmail(updated, getBaseUrl(req));
      }
      res.json({
        success: true,
        message: 'Email verified and account approved.',
        user: updated ? sanitizeUser(updated) : null,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Verification failed' });
    }
  });

  // --- LOCATION & PINCODE ---

  router.get('/location/detect', (_req: Request, res: Response) => {
    res.json({
      city: 'Bengaluru',
      state: 'KA',
      pincode: '560038',
      eta: 'Tomorrow by 6 PM',
    });
  });

  router.get('/location/pincode/:pin', (req: Request, res: Response) => {
    const pin = String(req.params.pin || '').trim();
    if (!/^\d{6}$/.test(pin)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
      return;
    }
    const known = PINCODE_DIRECTORY[pin];
    if (known) {
      res.json({ pincode: pin, ...known, serviceable: true });
      return;
    }
    const firstDigit = pin[0];
    const regionMap: Record<string, { city: string; state: string }> = {
      '1': { city: 'New Delhi NCR', state: 'DL' },
      '2': { city: 'Lucknow / Noida', state: 'UP' },
      '3': { city: 'Ahmedabad / Jaipur', state: 'GJ' },
      '4': { city: 'Mumbai / Pune', state: 'MH' },
      '5': { city: 'Bengaluru / Hyderabad', state: 'KA' },
      '6': { city: 'Chennai / Kochi', state: 'TN' },
      '7': { city: 'Kolkata / Bhubaneswar', state: 'WB' },
      '8': { city: 'Patna / Ranchi', state: 'BR' },
    };
    const region = regionMap[firstDigit] || { city: 'Metro Hub', state: 'IN' };
    res.json({
      pincode: pin,
      city: region.city,
      state: region.state,
      eta: '2–3 Days Standard',
      serviceable: true,
    });
  });

  // --- CATALOG: CATEGORIES & PRODUCTS ---

  router.get('/categories', async (_req: Request, res: Response) => {
    try {
      const [cats, prods] = await Promise.all([db.getCategories(), db.getProducts()]);
      res.json({
        categories: cats.map((c) => ({
          ...c,
          itemCount: prods.filter((p) => p.categoryId === c.id).length,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load categories' });
    }
  });

  router.get('/products', async (req: Request, res: Response) => {
    try {
      let prods = await db.getProducts();
      const category = typeof req.query.category === 'string' ? req.query.category.toLowerCase().trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase().trim() : '';
      const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : '';
      const maxPrice = typeof req.query.maxPrice === 'string' ? parseFloat(req.query.maxPrice) : NaN;
      const minPrice = typeof req.query.minPrice === 'string' ? parseFloat(req.query.minPrice) : NaN;

      if (category && category !== 'all') {
        prods = prods.filter((p) => {
          const pCatId = p.categoryId.toLowerCase();
          const pCatName = p.categoryName.toLowerCase();
          const pName = p.name.toLowerCase();
          if (pCatId === category || pCatId === `cat_${category}` || pCatName.includes(category)) return true;
          if (category === 'shoes' || category === 'footwear') {
            return pName.includes('shoe') || pName.includes('walker') || pName.includes('sneaker');
          }
          if (category === 'tshirt' || category === 'polos') {
            return pName.includes('shirt') || pName.includes('hoodie') || pName.includes('tee');
          }
          return false;
        });
      }

      if (search) {
        const terms = search.split(/\s+/).filter(Boolean);
        prods = prods.filter((p) => {
          const text = `${p.name} ${p.description} ${p.categoryName} ${p.specs.join(' ')}`.toLowerCase();
          if (text.includes(search)) return true;
          return terms.every((term) => {
            if (text.includes(term)) return true;
            if (term.endsWith('s') && term.length > 3 && text.includes(term.slice(0, -1))) return true;
            return text.includes(`${term}s`);
          });
        });
      }

      if (!Number.isNaN(maxPrice)) prods = prods.filter((p) => p.price <= maxPrice);
      if (!Number.isNaN(minPrice)) prods = prods.filter((p) => p.price >= minPrice);

      if (sortBy === 'price_asc') prods.sort((a, b) => a.price - b.price);
      else if (sortBy === 'price_desc') prods.sort((a, b) => b.price - a.price);
      else if (sortBy === 'rating') prods.sort((a, b) => b.rating - a.rating);
      else if (sortBy === 'featured') prods.sort((a, b) => Number(b.featured) - Number(a.featured));

      res.json({ products: prods });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load products' });
    }
  });

  router.get('/products/:id', async (req: Request, res: Response) => {
    try {
      const prod = await db.getProductById(String(req.params.id));
      if (!prod) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ product: prod, reviews: await db.getReviews(prod.id) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load product' });
    }
  });

  // --- COUPONS ---

  router.post('/coupons/validate', (req: Request, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotal = Number(req.body?.subtotal || 0);
    const coupon = COUPONS[code];
    if (!coupon) {
      res.status(404).json({ error: `Coupon "${code}" is invalid or expired.` });
      return;
    }
    if (subtotal < coupon.minOrder) {
      res.status(400).json({ error: `${code} requires a minimum subtotal of ₹${coupon.minOrder.toLocaleString('en-IN')}.` });
      return;
    }
    let discount = 0;
    let freeShipping = false;
    if (coupon.type === 'percent') discount = Math.round((subtotal * coupon.value) / 100);
    else if (coupon.type === 'flat') discount = Math.min(coupon.value, subtotal);
    else if (coupon.type === 'shipping') {
      freeShipping = true;
      discount = subtotal >= 999 ? 0 : 99;
    }
    res.json({ valid: true, coupon, discount, freeShipping });
  });

  // --- ORDERS, TRACKING, RETURNS & CANCELLATIONS ---

  router.post('/orders/place', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.status(401).json({ error: 'Please sign in to place an order.' });
        return;
      }
      if (user.status !== 'approved') {
        res.status(403).json({
          error: 'Your account is pending administrator approval. Approve it from Admin Panel or sign in with Google / Verified Buyer.',
        });
        return;
      }

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Your cart is empty.' });
        return;
      }

      const verifiedItems: OrderItem[] = [];
      for (const raw of rawItems) {
        const productId = typeof raw?.productId === 'string' ? raw.productId : '';
        const quantity = parseInt(String(raw?.quantity || 0), 10);
        if (!productId || !Number.isFinite(quantity) || quantity <= 0 || quantity > 50) {
          res.status(400).json({ error: 'Invalid item quantity in cart.' });
          return;
        }
        const product = await db.getProductById(productId);
        if (!product) {
          res.status(404).json({ error: 'One or more products are no longer available.' });
          return;
        }
        if (product.stock < quantity) {
          res.status(400).json({ error: `Insufficient stock for "${product.name}" (${product.stock} left).` });
          return;
        }
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity,
          image: product.image,
          visualKey: product.visualKey,
        });
      }

      const subtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      let shippingFee = subtotal >= 999 ? 0 : 99;
      let discount = 0;
      let validCoupon: string | null = null;

      const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode.trim().toUpperCase() : '';
      if (couponCode && COUPONS[couponCode]) {
        const found = COUPONS[couponCode];
        if (subtotal >= found.minOrder) {
          validCoupon = found.code;
          if (found.type === 'percent') discount = Math.round((subtotal * found.value) / 100);
          else if (found.type === 'flat') discount = Math.min(found.value, subtotal);
          else if (found.type === 'shipping') {
            discount = shippingFee;
            shippingFee = 0;
          }
        }
      }

      const itemDiscount = validCoupon && COUPONS[validCoupon]?.type === 'shipping' ? 0 : discount;
      const discountedSubtotal = Math.max(0, subtotal - itemDiscount);
      const tax = parseFloat((discountedSubtotal * 0.18).toFixed(2));
      const totalAmount = parseFloat((discountedSubtotal + shippingFee + tax).toFixed(2));

      for (const item of verifiedItems) {
        const p = await db.getProductById(item.productId);
        if (p) {
          await db.updateProduct(item.productId, { stock: p.stock - item.quantity });
        }
      }

      const paymentId = `PAY-${Math.floor(100000 + Math.random() * 900000)}`;
      const gatewayRef = `VM_TXN_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;

      const paymentDetails = req.body?.paymentDetails || {};
      const methodLabel = typeof paymentDetails.method === 'string' ? paymentDetails.method : 'Credit Card';
      const cardLast4 =
        typeof paymentDetails.cardLast4 === 'string' && /^\d{4}$/.test(paymentDetails.cardLast4)
          ? ` (ending in ${paymentDetails.cardLast4})`
          : '';
      const isCod = methodLabel.toLowerCase().includes('cash');

      const payment: Payment = {
        id: paymentId,
        orderId,
        customerId: user.id,
        customerName: user.name,
        amount: totalAmount,
        discount,
        coupon: validCoupon,
        paymentMethod: `${methodLabel}${cardLast4}`,
        gatewayRef,
        status: 'success',
        createdAt: new Date().toISOString(),
      };
      await db.addPayment(payment);

      const addr = req.body?.shippingAddress || {};
      const order: Order = {
        id: orderId,
        customerId: user.id,
        customerName: user.name,
        customerEmail: user.email,
        items: verifiedItems,
        subtotal,
        coupon: validCoupon,
        discount,
        shippingFee,
        tax,
        totalAmount,
        shippingAddress: {
          name: typeof addr.name === 'string' ? addr.name.trim() : user.name,
          phone: typeof addr.phone === 'string' ? addr.phone.trim() : user.phone || '',
          street: typeof addr.street === 'string' ? addr.street.trim() : '',
          city: typeof addr.city === 'string' ? addr.city.trim() : 'Bengaluru',
          state: typeof addr.state === 'string' ? addr.state.trim() : 'KA',
          zip: typeof addr.zip === 'string' ? addr.zip.trim() : '560038',
        },
        paymentMethod: payment.paymentMethod,
        paymentStatus: isCod ? 'pending' : 'completed',
        paymentId,
        orderStatus: 'confirmed',
        trackingNumber: `TRK-IN-${Math.floor(100000 + Math.random() * 900000)}`,
        deliveryPartner: 'BlueDart Express',
        trackingHistory: [
          {
            status: 'placed',
            timestamp: new Date().toISOString(),
            note: 'Order placed by customer.',
            location: 'VeroMart Storefront',
          },
          {
            status: 'confirmed',
            timestamp: new Date().toISOString(),
            note: isCod
              ? 'Cash on Delivery confirmed. Preparing dispatch.'
              : 'Payment authorized via VeroPay Gateway.',
            location: 'Bengaluru Fulfillment Center',
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await db.addOrder(order);
      await sendOrderConfirmationEmail(order);

      res.status(201).json({ success: true, order, payment });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Checkout failed' });
    }
  });

  router.get('/orders', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.json({ orders: [] });
        return;
      }
      const ordersList = user.role === 'admin' ? await db.getOrders() : await db.getOrdersByCustomer(user.id);
      res.json({ orders: ordersList });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch orders' });
    }
  });

  router.get('/orders/track/:id', async (req: Request, res: Response) => {
    try {
      const order = await db.getOrderById(String(req.params.id).trim().toUpperCase());
      if (!order) {
        res.status(404).json({ error: 'Order ID not found. Try ORD-9821 or check your Orders list.' });
        return;
      }
      res.json({
        order: {
          id: order.id,
          orderStatus: order.orderStatus,
          trackingNumber: order.trackingNumber,
          deliveryPartner: order.deliveryPartner,
          trackingHistory: order.trackingHistory,
          items: order.items,
          totalAmount: order.totalAmount,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Tracking lookup failed' });
    }
  });

  router.post('/orders/:id/cancel', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.status(401).json({ error: 'Sign in required.' });
        return;
      }
      const order = await db.getOrderById(String(req.params.id));
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (user.role !== 'admin' && order.customerId !== user.id) {
        res.status(403).json({ error: 'Not authorized to cancel this order.' });
        return;
      }
      if (order.orderStatus === 'cancelled' || order.orderStatus === 'delivered') {
        res.status(400).json({ error: `Cannot cancel an order that is already ${order.orderStatus}.` });
        return;
      }

      for (const item of order.items) {
        const p = await db.getProductById(item.productId);
        if (p) await db.updateProduct(item.productId, { stock: p.stock + item.quantity });
      }

      const updated = await db.updateOrder(order.id, {
        orderStatus: 'cancelled',
        paymentStatus: 'refunded',
        updatedAt: new Date().toISOString(),
        trackingHistory: [
          ...order.trackingHistory,
          {
            status: 'cancelled',
            timestamp: new Date().toISOString(),
            note: 'Order cancelled and inventory restored. Refund initiated.',
            location: 'VeroMart System',
          },
        ],
      });
      if (order.paymentId) await db.updatePayment(order.paymentId, { status: 'refunded' });
      if (updated) await sendOrderCancellationEmail(updated);
      res.json({ success: true, order: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to cancel order' });
    }
  });

  router.post('/orders/:id/return', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.status(401).json({ error: 'Sign in required.' });
        return;
      }
      const order = await db.getOrderById(String(req.params.id));
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (user.role !== 'admin' && order.customerId !== user.id) {
        res.status(403).json({ error: 'Not authorized to request return for this order.' });
        return;
      }

      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim()
          : 'Product issue / not as expected';
      const resolution = req.body?.resolution === 'replace' ? 'replace' : 'refund';
      const pickupSlot =
        typeof req.body?.pickupSlot === 'string' && req.body.pickupSlot.trim()
          ? req.body.pickupSlot.trim()
          : 'Tomorrow, 10:00 AM - 2:00 PM';

      const returnId = `RET-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const returnInfo = {
        returnId,
        orderId: order.id,
        reason,
        resolution: resolution as 'refund' | 'replace',
        comments: typeof req.body?.comments === 'string' ? req.body.comments.trim() : '',
        pickupSlot,
        pickupAddress: order.shippingAddress,
        refundAmount: order.totalAmount,
        status: 'return_approved',
        requestedAt: new Date().toISOString(),
      };

      const updated = await db.updateOrder(order.id, {
        orderStatus: 'return_in_progress',
        returnInfo,
        updatedAt: new Date().toISOString(),
        trackingHistory: [
          ...order.trackingHistory,
          {
            status: 'return_initiated',
            timestamp: new Date().toISOString(),
            note: `Return #${returnId} scheduled (${resolution}). Reason: ${reason}`,
            location: 'VeroMart Return Desk',
          },
        ],
      });

      if (updated) {
        if (resolution === 'refund') {
          await sendRefundConfirmationEmail(updated, {
            amount: updated.totalAmount,
            reason,
            refundId: returnId,
          });
        } else {
          await sendReturnConfirmationEmail(updated, returnInfo);
        }
      }

      res.json({ success: true, returnRecord: returnInfo, order: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Return request failed' });
    }
  });

  // --- REVIEWS ---

  router.get('/reviews', async (req: Request, res: Response) => {
    try {
      const productId = typeof req.query.productId === 'string' ? req.query.productId : null;
      res.json({ reviews: await db.getReviews(productId) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load reviews' });
    }
  });

  router.post('/reviews', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user) {
        res.status(401).json({ error: 'Please sign in to submit a review.' });
        return;
      }
      const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
      const rating = Math.min(5, Math.max(1, parseInt(String(req.body?.rating || 5), 10) || 5));
      const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

      if (!productId || !(await db.getProductById(productId)) || !comment) {
        res.status(400).json({ error: 'Valid product and review comment are required.' });
        return;
      }

      const review: Review = {
        id: `rev_${crypto.randomUUID().slice(0, 8)}`,
        productId,
        customerId: user.id,
        customerName: user.name,
        rating,
        comment,
        verifiedPurchase: true,
        createdAt: new Date().toISOString(),
      };
      await db.addReview(review);
      res.status(201).json({ success: true, review });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to publish review' });
    }
  });

  // --- MAILBOX INSPECTOR ---

  router.get('/emails', async (_req: Request, res: Response) => {
    try {
      res.json({ emails: await db.getEmails() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch emails' });
    }
  });

  // --- ADMIN ROUTES (STRICTLY ROLE-GATED) ---

  router.get('/admin/customers', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const customers = (await db.getUsers())
        .filter((u) => u.role === 'customer')
        .map(sanitizeUser);
      res.json({ customers });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load customers' });
    }
  });

  router.post('/admin/customers/:id/approve', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const target = await db.getUserById(String(req.params.id));
      if (!target) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      const updated = await db.updateUser(target.id, {
        status: 'approved',
        verifiedAt: new Date().toISOString(),
        rejectionReason: null,
      });
      const emailSent = updated ? await sendAccountApprovedEmail(updated, getBaseUrl(req)) : null;
      res.json({
        success: true,
        message: `Approved ${target.name}. Activation email dispatched.`,
        customer: updated ? sanitizeUser(updated) : null,
        emailSent,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Approval failed' });
    }
  });

  router.post('/admin/customers/:id/reject', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const target = await db.getUserById(String(req.params.id));
      if (!target) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim()
          : 'Account details failed verification.';
      const updated = await db.updateUser(target.id, { status: 'rejected', rejectionReason: reason });
      if (updated) await sendAccountRejectedEmail(updated, reason);
      res.json({ success: true, customer: updated ? sanitizeUser(updated) : null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Reject failed' });
    }
  });

  router.post('/admin/customers/:id/send-verification-email', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const target = await db.getUserById(String(req.params.id));
      if (!target) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      const token = target.verificationToken || `tok_${crypto.randomBytes(20).toString('hex')}`;
      await db.updateUser(target.id, { verificationToken: token });
      const emailSent = await sendVerificationTokenLinkEmail(target, token, getBaseUrl(req));
      res.json({ success: true, message: 'Verification link email sent.', emailSent });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send email' });
    }
  });

  router.delete('/admin/customers/:id', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      await db.deleteUser(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Delete failed' });
    }
  });

  router.post('/admin/products', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const price = parseFloat(String(req.body?.price || 0));
      const stock = parseInt(String(req.body?.stock || 0), 10);
      const categoryId = typeof req.body?.categoryId === 'string' ? req.body.categoryId : 'cat_electronics';

      if (!name || !Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Product name and valid positive price are required.' });
        return;
      }

      const cat = await db.getCategoryById(categoryId);
      const newProduct: Product = {
        id: `prod_${crypto.randomUUID().slice(0, 8)}`,
        name,
        categoryId,
        categoryName: cat ? cat.name : 'General',
        price,
        mrp: Math.round(price * 1.25),
        stock: Number.isFinite(stock) && stock >= 0 ? stock : 10,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
        rating: 5.0,
        reviewCount: 0,
        featured: Boolean(req.body?.featured),
        image: isSafeImageUrl(req.body?.image),
        visualKey: cat?.slug || 'electronics',
        specs: Array.isArray(req.body?.specs)
          ? req.body.specs.map((s: unknown) => String(s).trim()).filter(Boolean)
          : [],
      };
      const saved = await db.addProduct(newProduct);
      res.status(201).json({ success: true, product: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Product creation failed' });
    }
  });

  router.patch('/admin/products/:id', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const id = String(req.params.id);
      const existing = await db.getProductById(id);
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const updates: Partial<Product> = {};
      if (typeof req.body?.name === 'string' && req.body.name.trim()) updates.name = req.body.name.trim();
      if (req.body?.price !== undefined && Number(req.body.price) > 0) updates.price = Number(req.body.price);
      if (req.body?.stock !== undefined && Number(req.body.stock) >= 0) {
        updates.stock = parseInt(String(req.body.stock), 10);
      }
      if (typeof req.body?.description === 'string') updates.description = req.body.description.trim();
      if (req.body?.featured !== undefined) updates.featured = Boolean(req.body.featured);

      const updated = await db.updateProduct(id, updates);
      res.json({ success: true, product: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Product update failed' });
    }
  });

  router.delete('/admin/products/:id', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      await db.deleteProduct(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Product deletion failed' });
    }
  });

  router.post('/admin/categories', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const newCat = {
        id: `cat_${slug.replace(/-/g, '_')}`,
        name,
        slug,
        description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
      };
      const saved = await db.addCategory(newCat);
      res.status(201).json({ success: true, category: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Category creation failed' });
    }
  });

  router.delete('/admin/categories/:id', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      await db.deleteCategory(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Category deletion failed' });
    }
  });

  router.post('/admin/orders/:id/status', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const order = await db.getOrderById(String(req.params.id));
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const status = String(req.body?.status || 'processing') as OrderStatus;
      const note =
        typeof req.body?.note === 'string' && req.body.note.trim()
          ? req.body.note.trim()
          : `Shipment status updated to ${status.replace(/_/g, ' ')}.`;

      const updates: Partial<Order> = {
        orderStatus: status,
        updatedAt: new Date().toISOString(),
        trackingHistory: [
          ...order.trackingHistory,
          {
            status,
            timestamp: new Date().toISOString(),
            note,
            location: 'VeroMart Logistics Hub',
          },
        ],
      };

      if (status === 'cancelled') {
        updates.paymentStatus = 'refunded';
        if (order.paymentId) await db.updatePayment(order.paymentId, { status: 'refunded' });
      } else if (status === 'delivered' && order.paymentStatus === 'pending') {
        updates.paymentStatus = 'completed';
      }

      const updated = await db.updateOrder(order.id, updates);
      if (updated) {
        if (status === 'cancelled') await sendOrderCancellationEmail(updated);
        else await sendDeliveryStatusUpdateEmail(updated, status, note);
      }
      res.json({ success: true, order: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Order status update failed' });
    }
  });

  router.get('/admin/payments', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      res.json({ payments: await db.getPayments() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load payments' });
    }
  });

  router.post('/admin/payments/:id/refund', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const paymentId = String(req.params.id);
      const updated = await db.updatePayment(paymentId, { status: 'refunded' });
      if (!updated) {
        res.status(404).json({ error: 'Payment record not found.' });
        return;
      }
      const allOrders = await db.getOrders();
      const order = allOrders.find((o) => o.paymentId === paymentId || o.id === updated.orderId);
      if (order) {
        await db.updateOrder(order.id, { paymentStatus: 'refunded', updatedAt: new Date().toISOString() });
        await sendRefundConfirmationEmail(order, {
          amount: updated.amount,
          reason: 'Payment refund processed by store administrator',
          refundId: updated.id,
        });
      }
      res.json({ success: true, payment: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Refund failed' });
    }
  });

  router.get('/admin/reports', async (req: Request, res: Response) => {
    try {
      const user = await authenticate(req);
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const [allOrders, allUsers, allCats, allProds] = await Promise.all([
        db.getOrders(),
        db.getUsers(),
        db.getCategories(),
        db.getProducts(),
      ]);
      const customers = allUsers.filter((u) => u.role === 'customer');
      const completed = allOrders.filter((o) => o.orderStatus !== 'cancelled');
      const totalRevenue = completed.reduce((sum, o) => sum + o.totalAmount, 0);

      const categorySales: Record<string, number> = {};
      allCats.forEach((c) => {
        categorySales[c.name] = 0;
      });
      const prodMap = new Map(allProds.map((p) => [p.id, p]));
      completed.forEach((o) => {
        o.items.forEach((item) => {
          const prod = prodMap.get(item.productId);
          const cat = prod?.categoryName || 'General';
          categorySales[cat] = (categorySales[cat] || 0) + item.price * item.quantity;
        });
      });

      res.json({
        totalRevenue: parseFloat(totalRevenue.toFixed(2)),
        totalOrders: allOrders.length,
        completedOrdersCount: completed.length,
        averageOrderValue: completed.length ? parseFloat((totalRevenue / completed.length).toFixed(2)) : 0,
        totalCustomers: customers.length,
        pendingCustomers: customers.filter((u) => u.status === 'pending_approval').length,
        approvedCustomers: customers.filter((u) => u.status === 'approved').length,
        categorySales,
        topProducts: allProds.slice(0, 5).map((p, idx) => ({
          id: p.id,
          name: p.name,
          categoryName: p.categoryName,
          price: p.price,
          unitsSold: Math.max(3, 14 - idx * 2),
          revenue: p.price * Math.max(3, 14 - idx * 2),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build report' });
    }
  });

  return router;
}
