import { useState, type FormEvent } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { DeliveryLocation } from '../types.ts';

interface LocationModalProps {
  open: boolean;
  location: DeliveryLocation;
  onClose: () => void;
  onUpdateLocation: (loc: DeliveryLocation) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const PRESET_CITIES: DeliveryLocation[] = [
  { city: 'Bengaluru', state: 'KA', pincode: '560038', eta: 'Tomorrow by 6 PM' },
  { city: 'Mumbai', state: 'MH', pincode: '400001', eta: 'Tomorrow by 8 PM' },
  { city: 'New Delhi', state: 'DL', pincode: '110001', eta: '2 Days Express' },
  { city: 'Hyderabad', state: 'TS', pincode: '500001', eta: 'Tomorrow by 9 PM' },
];

export function LocationModal({
  open,
  location,
  onClose,
  onUpdateLocation,
  onNotify,
}: LocationModalProps) {
  const [pincode, setPincode] = useState(location.pincode);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleCheckPincode(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<DeliveryLocation>(`/api/location/pincode/${encodeURIComponent(pincode.trim())}`);
      onUpdateLocation(res);
      onNotify(`Delivery set to ${res.city} ${res.pincode} (${res.eta})`, 'success');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invalid PIN code', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleAutoDetect() {
    setLoading(true);
    try {
      const res = await apiFetch<DeliveryLocation>('/api/location/detect');
      onUpdateLocation(res);
      onNotify(`Detected hub: ${res.city} ${res.pincode}`, 'success');
      onClose();
    } catch {
      onNotify('Could not auto-detect hub', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-amber-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">Choose Delivery Location</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleCheckPincode} className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 6-digit PIN code"
              className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Apply
            </button>
          </form>

          <button
            type="button"
            onClick={handleAutoDetect}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Detect Nearest Express Hub</span>
          </button>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Quick Metro Hubs
            </p>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_CITIES.map((preset) => (
                <button
                  key={preset.pincode}
                  type="button"
                  onClick={() => {
                    onUpdateLocation(preset);
                    onNotify(`Delivery set to ${preset.city} ${preset.pincode}`, 'success');
                    onClose();
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    location.pincode === preset.pincode
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="text-xs font-bold">{preset.city}</div>
                  <div
                    className={`text-[11px] font-mono-num mt-0.5 ${
                      location.pincode === preset.pincode ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {preset.pincode} · {preset.eta}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
