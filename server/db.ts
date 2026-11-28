import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from './auth.ts';
import type {
  AdminCredential,
  Category,
  EmailRecord,
  Order,
  Payment,
  Product,
  Review,
  StoreData,
  User,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'store.json');

const IMG_HEADPHONES = '/src/assets/images/prod_audio_headphones_1795858519488.jpg';
const IMG_WATCH = '/src/assets/images/prod_wearable_watch_1795858519322.jpg';
const IMG_SNEAKERS = '/src/assets/images/prod_fashion_sneakers_1795858519630.jpg';
const IMG_HOME = '/src/assets/images/prod_home_ceramic_1795858522817.jpg';
const IMG_BEAUTY = '/src/assets/images/prod_beauty_serum_1795858521926.jpg';

function getInitialData(): StoreData {
  const johnCred = hashPassword('customer123');
  const aliceCred = hashPassword('alice123');
  const bobCred = hashPassword('bob123');

  return {
    adminCredential: null,
    users: [
      {
        id: 'usr_john',
        name: 'John Doe',
        email: 'john@example.com',
        salt: johnCred.salt,
        passwordHash: johnCred.hash,
        role: 'customer',
        status: 'approved',
        phone: '+91 98450 11223',
        address: { street: '42 Indiranagar 100ft Rd', city: 'Bengaluru', state: 'KA', zip: '560038' },
        verificationToken: null,
        verifiedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        rejectionReason: null,
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      },
      {
        id: 'usr_alice',
        name: 'Alice Walker',
        email: 'alice@example.com',
        salt: aliceCred.salt,
        passwordHash: aliceCred.hash,
        role: 'customer',
        status: 'pending_approval',
        phone: '+91 98201 44556',
        address: { street: '18 Bandra West', city: 'Mumbai', state: 'MH', zip: '400050' },
        verificationToken: 'tok_alice_verify_2026',
        verifiedAt: null,
        rejectionReason: null,
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
      {
        id: 'usr_bob',
        name: 'Bob Miller',
        email: 'bob@example.com',
        salt: bobCred.salt,
        passwordHash: bobCred.hash,
        role: 'customer',
        status: 'pending_approval',
        phone: '+91 99100 77889',
        address: { street: '12 Connaught Place', city: 'New Delhi', state: 'DL', zip: '110001' },
        verificationToken: 'tok_bob_verify_2026',
        verifiedAt: null,
        rejectionReason: null,
        createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
      },
    ],
    categories: [
      {
        id: 'cat_audio',
        name: 'Audio & Sound',
        slug: 'audio',
        description: 'ANC headphones, studio monitors, wireless earbuds, and portable speakers.',
        icon: 'Headphones',
      },
      {
        id: 'cat_wearables',
        name: 'Wearables & Watches',
        slug: 'wearables',
        description: 'Titanium smartwatches, AMOLED fitness bands, and health rings.',
        icon: 'Watch',
      },
      {
        id: 'cat_electronics',
        name: 'Electronics & Gadgets',
        slug: 'electronics',
        description: 'Mechanical keyboards, gaming mice, GaN chargers, and USB-C hubs.',
        icon: 'Cpu',
      },
      {
        id: 'cat_fashion',
        name: 'Fashion & Apparel',
        slug: 'fashion',
        description: 'Heavyweight cotton essentials, leather duffels, and footwear.',
        icon: 'Shirt',
      },
      {
        id: 'cat_home',
        name: 'Home & Kitchen',
        slug: 'home-living',
        description: 'Stoneware coffeeware, brass task lamps, and ultrasonic diffusers.',
        icon: 'Home',
      },
      {
        id: 'cat_beauty',
        name: 'Beauty & Wellness',
        slug: 'beauty',
        description: 'Botanical serums, cold-pressed elixirs, and restorative skincare.',
        icon: 'Sparkles',
      },
      {
        id: 'cat_sports',
        name: 'Sports & Outdoors',
        slug: 'sports',
        description: 'Carbon running shoes, eco yoga mats, and resistance training kits.',
        icon: 'Activity',
      },
    ],
    products: [
      {
        id: 'prod_1',
        name: 'AuraPulse ANC Wireless Headphones',
        categoryId: 'cat_audio',
        categoryName: 'Audio & Sound',
        price: 2999,
        mrp: 4499,
        stock: 35,
        rating: 4.8,
        reviewCount: 42,
        featured: true,
        image: IMG_HEADPHONES,
        visualKey: 'headphones',
        description: 'High-fidelity over-ear headphones with hybrid active noise cancellation, 40-hour battery life, and spatial audio tuning.',
        specs: ['Bluetooth 5.3', '40hr Battery Life', '40mm Neodymium Drivers', 'USB-C Fast Charge'],
      },
      {
        id: 'prod_2',
        name: 'Horizon Pro Smartwatch Ultra',
        categoryId: 'cat_wearables',
        categoryName: 'Wearables & Watches',
        price: 4499,
        mrp: 5999,
        stock: 22,
        rating: 4.9,
        reviewCount: 58,
        featured: true,
        image: IMG_WATCH,
        visualKey: 'smartwatch',
        description: 'Brushed titanium smartwatch featuring sapphire glass, dual-band GPS, continuous SpO2 & ECG tracking, and 10-day battery.',
        specs: ['Sapphire AMOLED', 'Titanium Case', '5ATM Waterproof', '10-Day Battery'],
      },
      {
        id: 'prod_5',
        name: 'AeroGlide Carbon Running Shoes',
        categoryId: 'cat_sports',
        categoryName: 'Sports & Outdoors',
        price: 3999,
        mrp: 5499,
        stock: 28,
        rating: 4.9,
        reviewCount: 64,
        featured: true,
        image: IMG_SNEAKERS,
        visualKey: 'sneakers',
        description: 'Responsive nitrogen-infused midsole with full-length carbon plate propulsion and engineered breathable mesh upper.',
        specs: ['Carbon Fiber Plate', '210g Featherweight', 'Breathable Knit', 'High-Grip Outsole'],
      },
      {
        id: 'prod_7',
        name: 'Artisan Stoneware Pour-Over & Brass Lamp Set',
        categoryId: 'cat_home',
        categoryName: 'Home & Kitchen',
        price: 1499,
        mrp: 2199,
        stock: 30,
        rating: 4.7,
        reviewCount: 33,
        featured: true,
        image: IMG_HOME,
        visualKey: 'pour_over',
        description: 'Hand-glazed matte ceramic pour-over dripper paired with walnut handle and oak trivet for balanced morning extraction.',
        specs: ['600ml Ceramic Carafe', 'Walnut Handle', 'Heat-Retaining Stoneware', 'Oak Base'],
      },
      {
        id: 'prod_8',
        name: 'Aurea Botanical Radiance Serum (50ml)',
        categoryId: 'cat_beauty',
        categoryName: 'Beauty & Wellness',
        price: 799,
        mrp: 1199,
        stock: 54,
        rating: 4.8,
        reviewCount: 91,
        featured: true,
        image: IMG_BEAUTY,
        visualKey: 'serum',
        description: 'Concentrated Vitamin C and cold-pressed sea buckthorn facial elixir formulated to brighten tone and lock in barrier hydration.',
        specs: ['15% Stabilized Vitamin C', 'Sea Buckthorn Oil', 'Dermatologist Tested', 'Amber UV Glass'],
      },
      {
        id: 'prod_3',
        name: 'ZenMechanical 75% Aluminum Keyboard',
        categoryId: 'cat_electronics',
        categoryName: 'Electronics & Gadgets',
        price: 3299,
        mrp: 4299,
        stock: 19,
        rating: 4.8,
        reviewCount: 47,
        featured: true,
        image: '',
        visualKey: 'keyboard',
        description: 'Gasket-mounted CNC aluminum mechanical keyboard with hot-swappable tactile switches and tri-mode wireless connectivity.',
        specs: ['CNC Aluminum Frame', 'Hot-Swappable PCB', 'PBT Keycaps', 'Tri-Mode Wireless'],
      },
      {
        id: 'prod_audio_2',
        name: 'BassBeats Foldable Wireless On-Ear Headphones',
        categoryId: 'cat_audio',
        categoryName: 'Audio & Sound',
        price: 899,
        mrp: 1499,
        stock: 45,
        rating: 4.6,
        reviewCount: 64,
        featured: false,
        image: IMG_HEADPHONES,
        visualKey: 'headphones',
        description: 'Punchy deep-bass wireless on-ear headphones with memory-protein earcups, HD voice mic, and 30-hour battery.',
        specs: ['30hr Playtime', 'Foldable Hinge', 'Dual-Device Pairing', 'USB-C Quick Charge'],
      },
      {
        id: 'prod_audio_4',
        name: 'RogueX 7.1 Surround Gaming Headset',
        categoryId: 'cat_audio',
        categoryName: 'Audio & Sound',
        price: 1299,
        mrp: 1999,
        stock: 30,
        rating: 4.7,
        reviewCount: 51,
        featured: false,
        image: '',
        visualKey: 'gaming_headset',
        description: 'Low-latency 7.1 spatial gaming headset with detachable noise-cancelling boom microphone and cooling gel cushions.',
        specs: ['7.1 Spatial Audio', 'Detachable Boom Mic', 'Cooling Gel Pads', 'Multi-Platform USB'],
      },
      {
        id: 'prod_10',
        name: 'SonicBoom IP67 Portable Speaker',
        categoryId: 'cat_audio',
        categoryName: 'Audio & Sound',
        price: 2499,
        mrp: 3299,
        stock: 26,
        rating: 4.7,
        reviewCount: 39,
        featured: false,
        image: '',
        visualKey: 'speaker',
        description: '360-degree acoustic dispersion speaker with dual passive radiators, dustproof fabric weave, and 18-hour playback.',
        specs: ['24W RMS Output', 'IP67 Waterproof', '18hr Playtime', 'Stereo Pair Mode'],
      },
      {
        id: 'prod_9',
        name: 'HyperSpeed 26K Wireless Gaming Mouse',
        categoryId: 'cat_electronics',
        categoryName: 'Electronics & Gadgets',
        price: 1899,
        mrp: 2599,
        stock: 38,
        rating: 4.8,
        reviewCount: 72,
        featured: true,
        image: '',
        visualKey: 'mouse',
        description: 'Ultralight 54g wireless esports mouse with optical switches, 26,000 DPI sensor, and 80-hour PTFE glide endurance.',
        specs: ['54g Ultralight', '26,000 DPI Optical', '80hr Battery', '1000Hz Wireless'],
      },
      {
        id: 'prod_11',
        name: 'PowerCore 20,000mAh 65W GaN Power Bank',
        categoryId: 'cat_electronics',
        categoryName: 'Electronics & Gadgets',
        price: 1999,
        mrp: 2799,
        stock: 44,
        rating: 4.9,
        reviewCount: 112,
        featured: true,
        image: '',
        visualKey: 'powerbank',
        description: 'Airline-safe 65W USB-C PD laptop and phone power bank with smart wattage OLED readout and dual fast-charge ports.',
        specs: ['65W Laptop PD', '20,000mAh Capacity', 'OLED Wattage Display', 'Dual USB-C + USB-A'],
      },
      {
        id: 'prod_21',
        name: 'Apex Pulse Pro AMOLED Fitness Band',
        categoryId: 'cat_wearables',
        categoryName: 'Wearables & Watches',
        price: 1899,
        mrp: 2499,
        stock: 40,
        rating: 4.6,
        reviewCount: 49,
        featured: false,
        image: IMG_WATCH,
        visualKey: 'smartwatch',
        description: 'Slim 1.47-inch AMOLED fitness tracker with 120 sport modes, sleep staging, and 14-day magnetic charge.',
        specs: ['1.47" AMOLED', '120 Sport Modes', '14-Day Battery', '5ATM Water Resistant'],
      },
      {
        id: 'prod_23',
        name: 'Aura Ring Smart Health & Sleep Tracker',
        categoryId: 'cat_wearables',
        categoryName: 'Wearables & Watches',
        price: 3799,
        mrp: 4999,
        stock: 16,
        rating: 4.8,
        reviewCount: 28,
        featured: false,
        image: '',
        visualKey: 'smart_ring',
        description: 'Grade-5 titanium smart ring that tracks HRV, recovery readiness, skin temperature trends, and REM sleep cycles.',
        specs: ['Grade-5 Titanium', '2.8g Featherweight', '7-Day Battery', 'HRV & Sleep Staging'],
      },
      {
        id: 'prod_4',
        name: 'Voyager Heritage Full-Grain Leather Duffel',
        categoryId: 'cat_fashion',
        categoryName: 'Fashion & Apparel',
        price: 2499,
        mrp: 3699,
        stock: 18,
        rating: 4.8,
        reviewCount: 41,
        featured: true,
        image: '',
        visualKey: 'duffel',
        description: 'Cabin-sized weekender duffel crafted from vegetable-tanned leather with brass hardware and padded 16-inch laptop sleeve.',
        specs: ['Full-Grain Leather', 'Cabin Carry-On Size', '16" Laptop Sleeve', 'Solid Brass Zippers'],
      },
      {
        id: 'prod_12',
        name: 'PureComfort 420GSM Heavyweight Hoodie',
        categoryId: 'cat_fashion',
        categoryName: 'Fashion & Apparel',
        price: 1799,
        mrp: 2399,
        stock: 52,
        rating: 4.7,
        reviewCount: 84,
        featured: false,
        image: '',
        visualKey: 'hoodie',
        description: 'Combed organic French terry oversized hoodie pre-shrunk for structured drape and all-season warmth.',
        specs: ['420GSM Organic Cotton', 'Pre-Shrunk Fit', 'Double-Lined Hood', 'Reinforced Ribbing'],
      },
      {
        id: 'prod_13',
        name: 'Essential Supima Crewneck T-Shirt',
        categoryId: 'cat_fashion',
        categoryName: 'Fashion & Apparel',
        price: 299,
        mrp: 599,
        stock: 90,
        rating: 4.6,
        reviewCount: 132,
        featured: false,
        image: '',
        visualKey: 'tshirt',
        description: 'Ultra-soft 220GSM Supima cotton tee tailored with a clean collar rib and breathable weave.',
        specs: ['100% Supima Cotton', '220GSM Combed Jersey', 'Bio-Washed Finish', 'Tagless Neck'],
      },
      {
        id: 'prod_14',
        name: 'Aviator Titanium Polarized Sunglasses',
        categoryId: 'cat_fashion',
        categoryName: 'Fashion & Apparel',
        price: 1299,
        mrp: 1999,
        stock: 34,
        rating: 4.7,
        reviewCount: 36,
        featured: false,
        image: '',
        visualKey: 'sunglasses',
        description: 'Featherweight titanium frame fitted with CR-39 polarized UV400 lenses and anti-reflective inner coating.',
        specs: ['UV400 Polarized', 'Titanium Frame', 'Anti-Smudge Coating', 'Hard Travel Case'],
      },
      {
        id: 'prod_6',
        name: 'Nordic Brushed Brass Architectural Desk Lamp',
        categoryId: 'cat_home',
        categoryName: 'Home & Kitchen',
        price: 1899,
        mrp: 2599,
        stock: 22,
        rating: 4.8,
        reviewCount: 29,
        featured: false,
        image: IMG_HOME,
        visualKey: 'lamp',
        description: 'Articulated brushed brass task lamp with stepless warm-to-daylight dimming and weighted travertine base.',
        specs: ['Stepless Dimming', 'CRI 95+ Warm LED', 'Brushed Brass', 'Weighted Base'],
      },
      {
        id: 'prod_15',
        name: 'ZenAroma Ceramic Ultrasonic Diffuser',
        categoryId: 'cat_home',
        categoryName: 'Home & Kitchen',
        price: 1199,
        mrp: 1699,
        stock: 41,
        rating: 4.7,
        reviewCount: 55,
        featured: false,
        image: '',
        visualKey: 'diffuser',
        description: 'Whisper-quiet ultrasonic essential oil diffuser with matte porcelain sleeve and auto shut-off timer.',
        specs: ['300ml Reservoir', 'Auto Shut-Off', '24dB Whisper Quiet', 'Warm Ambient Glow'],
      },
      {
        id: 'prod_18',
        name: 'ProFit 5-Level Fabric Resistance Bands Kit',
        categoryId: 'cat_sports',
        categoryName: 'Sports & Outdoors',
        price: 899,
        mrp: 1299,
        stock: 60,
        rating: 4.7,
        reviewCount: 68,
        featured: false,
        image: '',
        visualKey: 'fitness',
        description: 'Non-slip woven cotton-latex resistance bands with anodized carabiners, door anchor, and travel mesh pouch.',
        specs: ['5 Resistance Levels', 'Non-Slip Weave', 'Door Anchor Included', 'Washable'],
      },
      {
        id: 'prod_19',
        name: 'GripMaster Cork & Natural Rubber Yoga Mat',
        categoryId: 'cat_sports',
        categoryName: 'Sports & Outdoors',
        price: 1399,
        mrp: 1999,
        stock: 32,
        rating: 4.8,
        reviewCount: 44,
        featured: false,
        image: '',
        visualKey: 'yogamat',
        description: '5mm antimicrobial Portuguese cork surface bonded to high-density natural tree rubber for wet-grip stability.',
        specs: ['5mm Cushion', 'Natural Tree Rubber', 'Antimicrobial Cork', 'Carry Strap Included'],
      },
      {
        id: 'prod_20',
        name: 'AyurVeda Cold-Pressed Botanical Hair Elixir',
        categoryId: 'cat_beauty',
        categoryName: 'Beauty & Wellness',
        price: 649,
        mrp: 899,
        stock: 48,
        rating: 4.7,
        reviewCount: 63,
        featured: false,
        image: IMG_BEAUTY,
        visualKey: 'serum',
        description: 'Lightweight rosemary, bhringraj, and argan oil scalp treatment crafted without silicones or mineral oil.',
        specs: ['Cold-Pressed Botanicals', 'Silicone-Free', '100ml Glass Dropper', 'Cruelty-Free'],
      },
      {
        id: 'prod_22',
        name: 'StrideLite Daily Knit Walkers',
        categoryId: 'cat_sports',
        categoryName: 'Sports & Outdoors',
        price: 389,
        mrp: 799,
        stock: 70,
        rating: 4.5,
        reviewCount: 88,
        featured: false,
        image: IMG_SNEAKERS,
        visualKey: 'sneakers',
        description: 'Breathable everyday slip-on walking sneakers with memory-foam footbed and flexible EVA sole.',
        specs: ['Memory Foam Insole', 'Slip-On Knit', 'Machine Washable', 'Lightweight EVA'],
      },
      {
        id: 'prod_24',
        name: 'Clarity Niacinamide 10% + Zinc Barrier Drops',
        categoryId: 'cat_beauty',
        categoryName: 'Beauty & Wellness',
        price: 549,
        mrp: 799,
        stock: 65,
        rating: 4.8,
        reviewCount: 74,
        featured: false,
        image: IMG_BEAUTY,
        visualKey: 'serum',
        description: 'Oil-balancing daily serum formulated to refine pores, calm redness, and reinforce skin barrier moisture.',
        specs: ['10% Niacinamide', '1% Zinc PCA', 'Fragrance-Free', '30ml Dropper'],
      },
    ],
    orders: [
      {
        id: 'ORD-9821',
        customerId: 'usr_john',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        items: [
          {
            productId: 'prod_1',
            name: 'AuraPulse ANC Wireless Headphones',
            price: 2999,
            quantity: 1,
            image: IMG_HEADPHONES,
            visualKey: 'headphones',
          },
        ],
        subtotal: 2999,
        coupon: 'WELCOME10',
        discount: 300,
        shippingFee: 0,
        tax: 485.82,
        totalAmount: 3184.82,
        shippingAddress: {
          name: 'John Doe',
          phone: '+91 98450 11223',
          street: '42 Indiranagar 100ft Rd',
          city: 'Bengaluru',
          state: 'KA',
          zip: '560038',
        },
        paymentMethod: 'Credit Card (ending in 4242)',
        paymentStatus: 'completed',
        paymentId: 'PAY-882194',
        orderStatus: 'delivered',
        trackingNumber: 'TRK-IN-994821',
        deliveryPartner: 'BlueDart Express',
        trackingHistory: [
          {
            status: 'placed',
            timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
            note: 'Order placed by customer.',
            location: 'Bengaluru Storefront',
          },
          {
            status: 'confirmed',
            timestamp: new Date(Date.now() - 5 * 86400000 + 300000).toISOString(),
            note: 'Payment authorized via VeroPay Gateway.',
            location: 'Payment Gateway',
          },
          {
            status: 'processing',
            timestamp: new Date(Date.now() - 4 * 86400000).toISOString(),
            note: 'Quality checked & packed at Bengaluru Fulfillment Hub.',
            location: 'Bengaluru Hub',
          },
          {
            status: 'shipped',
            timestamp: new Date(Date.now() - 3 * 86400000).toISOString(),
            note: 'Handed over to BlueDart Express.',
            location: 'Bengaluru Airport Hub',
          },
          {
            status: 'out_for_delivery',
            timestamp: new Date(Date.now() - 2 * 86400000 - 14400000).toISOString(),
            note: 'Courier out for delivery in Indiranagar.',
            location: 'Indiranagar Dispatch',
          },
          {
            status: 'delivered',
            timestamp: new Date(Date.now() - 2 * 86400000).toISOString(),
            note: 'Package signed and delivered.',
            location: 'Bengaluru, KA',
          },
        ],
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ],
    payments: [
      {
        id: 'PAY-882194',
        orderId: 'ORD-9821',
        customerId: 'usr_john',
        customerName: 'John Doe',
        amount: 3184.82,
        discount: 300,
        coupon: 'WELCOME10',
        paymentMethod: 'Credit Card (ending in 4242)',
        gatewayRef: 'GW_TXN_9918237192',
        status: 'success',
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
    ],
    reviews: [
      {
        id: 'rev_1',
        productId: 'prod_1',
        customerId: 'usr_john',
        customerName: 'John Doe',
        rating: 5,
        comment: 'Outstanding noise cancellation on flights and crisp vocal clarity. Ear pads stay cool for hours.',
        verifiedPurchase: true,
        createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      },
    ],
    emails: [
      {
        id: 'eml_1',
        to: 'alice@example.com',
        recipientName: 'Alice Walker',
        subject: 'Registration received — pending admin approval · VeroMart',
        type: 'admin_approval_request',
        status: 'sent',
        body: `<div style="font-family:system-ui,sans-serif;padding:24px;background:#ffffff;color:#334155;">
          <h2 style="color:#0f172a;margin-top:0;">Welcome to VeroMart, Alice!</h2>
          <p>Your registration has been received and queued for store administrator verification.</p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:16px 0;">
            <strong>Status:</strong> Pending Admin Approval
          </div>
          <p>You will receive an activation email as soon as your profile is approved.</p>
        </div>`,
        sentAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ],
  };
}

class Database {
  private data: StoreData;

  constructor() {
    this.data = this.load();
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as StoreData;
        if (parsed && Array.isArray(parsed.products)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seeded store
    }
    const seeded = getInitialData();
    this.persist(seeded);
    return seeded;
  }

  private persist(target: StoreData = this.data): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(target, null, 2), 'utf-8');
    } catch {
      // State remains in memory if filesystem is read-only
    }
  }

  // Admin credential bootstrap
  getAdminCredential(): AdminCredential | null {
    return this.data.adminCredential;
  }

  setAdminCredential(cred: AdminCredential): void {
    this.data.adminCredential = cred;
    this.persist();
  }

  // Users
  getUsers(): User[] {
    return this.data.users;
  }
  getUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.id === id);
  }
  getUserByEmail(email: string): User | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }
  getUserByToken(token: string): User | undefined {
    return this.data.users.find((u) => u.verificationToken === token);
  }
  addUser(user: User): User {
    this.data.users.push(user);
    this.persist();
    return user;
  }
  updateUser(id: string, updates: Partial<User>): User | null {
    const idx = this.data.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.data.users[idx] = { ...this.data.users[idx], ...updates };
    this.persist();
    return this.data.users[idx];
  }
  deleteUser(id: string): void {
    this.data.users = this.data.users.filter((u) => u.id !== id);
    this.persist();
  }

  // Categories
  getCategories(): Category[] {
    return this.data.categories;
  }
  getCategoryById(id: string): Category | undefined {
    return this.data.categories.find((c) => c.id === id);
  }
  addCategory(cat: Category): Category {
    this.data.categories.push(cat);
    this.persist();
    return cat;
  }
  deleteCategory(id: string): void {
    this.data.categories = this.data.categories.filter((c) => c.id !== id);
    this.persist();
  }

  // Products
  getProducts(): Product[] {
    return this.data.products;
  }
  getProductById(id: string): Product | undefined {
    return this.data.products.find((p) => p.id === id);
  }
  addProduct(prod: Product): Product {
    this.data.products.unshift(prod);
    this.persist();
    return prod;
  }
  updateProduct(id: string, updates: Partial<Product>): Product | null {
    const idx = this.data.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.data.products[idx] = { ...this.data.products[idx], ...updates };
    this.persist();
    return this.data.products[idx];
  }
  deleteProduct(id: string): void {
    this.data.products = this.data.products.filter((p) => p.id !== id);
    this.data.reviews = this.data.reviews.filter((r) => r.productId !== id);
    this.persist();
  }

  // Orders
  getOrders(): Order[] {
    return this.data.orders;
  }
  getOrderById(id: string): Order | undefined {
    return this.data.orders.find((o) => o.id === id);
  }
  getOrdersByCustomer(customerId: string): Order[] {
    return this.data.orders.filter((o) => o.customerId === customerId);
  }
  addOrder(order: Order): Order {
    this.data.orders.unshift(order);
    this.persist();
    return order;
  }
  updateOrder(id: string, updates: Partial<Order>): Order | null {
    const idx = this.data.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    this.data.orders[idx] = { ...this.data.orders[idx], ...updates };
    this.persist();
    return this.data.orders[idx];
  }

  // Payments
  getPayments(): Payment[] {
    return this.data.payments;
  }
  updatePayment(id: string, updates: Partial<Payment>): Payment | null {
    const idx = this.data.payments.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    this.data.payments[idx] = { ...this.data.payments[idx], ...updates };
    this.persist();
    return this.data.payments[idx];
  }
  addPayment(payment: Payment): Payment {
    this.data.payments.unshift(payment);
    this.persist();
    return payment;
  }

  // Reviews
  getReviews(productId?: string | null): Review[] {
    if (!productId) return this.data.reviews;
    return this.data.reviews.filter((r) => r.productId === productId);
  }
  addReview(review: Review): Review {
    this.data.reviews.unshift(review);
    const prodReviews = this.data.reviews.filter((r) => r.productId === review.productId);
    const avg = prodReviews.reduce((sum, r) => sum + r.rating, 0) / prodReviews.length;
    this.updateProduct(review.productId, {
      rating: parseFloat(avg.toFixed(1)),
      reviewCount: prodReviews.length,
    });
    this.persist();
    return review;
  }

  // Emails
  getEmails(): EmailRecord[] {
    return this.data.emails;
  }
  addEmail(email: EmailRecord): EmailRecord {
    this.data.emails.unshift(email);
    this.persist();
    return email;
  }
}

export const db = new Database();
