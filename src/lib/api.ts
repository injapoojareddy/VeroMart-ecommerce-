let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }

  return data as T;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export const PROMO_COUPONS = [
  { code: 'WELCOME10', label: '10% OFF', detail: 'All orders' },
  { code: 'FESTIVE20', label: '20% OFF', detail: 'Festive offer' },
  { code: 'FLAT500', label: '₹500 OFF', detail: 'Min ₹1,500' },
  { code: 'FREESHIP', label: 'Free Delivery', detail: 'Saves ₹99' },
  { code: 'VERO25', label: '25% OFF', detail: 'Min ₹2,000' },
  { code: 'MEGA50', label: '50% OFF', detail: 'Demo offer' },
];
