import { useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Briefcase,
  Coffee,
  Cpu,
  Glasses,
  Headphones,
  Keyboard,
  Lamp,
  Mouse,
  Package,
  Shirt,
  Sparkles,
  Speaker,
  Watch,
} from 'lucide-react';

interface ProductVisualProps {
  image?: string;
  visualKey?: string;
  name: string;
  categoryName?: string;
  className?: string;
}

const VISUAL_STYLES: Record<
  string,
  { bg: string; accent: string; Icon: typeof Headphones; subtitle: string }
> = {
  keyboard: {
    bg: 'from-slate-100 via-slate-50 to-zinc-100',
    accent: 'text-slate-700',
    Icon: Keyboard,
    subtitle: '75% CNC Aluminum · Tactile',
  },
  mouse: {
    bg: 'from-zinc-100 via-slate-50 to-stone-100',
    accent: 'text-slate-800',
    Icon: Mouse,
    subtitle: '54g Ultralight · 26K DPI',
  },
  powerbank: {
    bg: 'from-slate-100 via-stone-50 to-amber-50/60',
    accent: 'text-amber-700',
    Icon: BatteryCharging,
    subtitle: '65W PD · 20,000mAh GaN',
  },
  gaming_headset: {
    bg: 'from-slate-900 via-slate-800 to-zinc-900',
    accent: 'text-amber-400',
    Icon: Headphones,
    subtitle: '7.1 Spatial Surround',
  },
  speaker: {
    bg: 'from-stone-100 via-slate-50 to-stone-200/70',
    accent: 'text-slate-700',
    Icon: Speaker,
    subtitle: '360° IP67 Acoustic',
  },
  smart_ring: {
    bg: 'from-zinc-900 via-slate-900 to-stone-900',
    accent: 'text-amber-300',
    Icon: Watch,
    subtitle: 'Grade-5 Titanium Ring',
  },
  duffel: {
    bg: 'from-stone-100 via-amber-50/40 to-stone-200/70',
    accent: 'text-amber-900',
    Icon: Briefcase,
    subtitle: 'Full-Grain Heritage Leather',
  },
  hoodie: {
    bg: 'from-slate-100 via-zinc-50 to-slate-200/60',
    accent: 'text-slate-800',
    Icon: Shirt,
    subtitle: '420GSM Organic Terry',
  },
  tshirt: {
    bg: 'from-stone-50 via-slate-100 to-zinc-100',
    accent: 'text-slate-700',
    Icon: Shirt,
    subtitle: '220GSM Supima Cotton',
  },
  sunglasses: {
    bg: 'from-slate-100 via-amber-50/40 to-stone-100',
    accent: 'text-slate-800',
    Icon: Glasses,
    subtitle: 'Titanium UV400 Polarized',
  },
  lamp: {
    bg: 'from-amber-50/60 via-stone-50 to-stone-100',
    accent: 'text-amber-800',
    Icon: Lamp,
    subtitle: 'Brushed Brass CRI 95+',
  },
  diffuser: {
    bg: 'from-stone-50 via-emerald-50/40 to-stone-100',
    accent: 'text-emerald-800',
    Icon: Coffee,
    subtitle: '300ml Porcelain Ultrasonic',
  },
  fitness: {
    bg: 'from-slate-100 via-orange-50/40 to-stone-100',
    accent: 'text-amber-700',
    Icon: Activity,
    subtitle: '5-Level Woven Resistance',
  },
  yogamat: {
    bg: 'from-stone-100 via-emerald-50/30 to-amber-50/40',
    accent: 'text-emerald-800',
    Icon: Activity,
    subtitle: '5mm Cork & Natural Rubber',
  },
  headphones: {
    bg: 'from-stone-100 to-slate-100',
    accent: 'text-slate-800',
    Icon: Headphones,
    subtitle: 'Active Noise Cancelling',
  },
  smartwatch: {
    bg: 'from-stone-100 to-zinc-100',
    accent: 'text-slate-800',
    Icon: Watch,
    subtitle: 'Sapphire AMOLED',
  },
  sneakers: {
    bg: 'from-stone-100 to-amber-50/50',
    accent: 'text-amber-800',
    Icon: Activity,
    subtitle: 'Carbon Propulsion',
  },
  pour_over: {
    bg: 'from-stone-100 to-amber-50/40',
    accent: 'text-amber-900',
    Icon: Coffee,
    subtitle: 'Handcrafted Stoneware',
  },
  serum: {
    bg: 'from-amber-50/60 to-stone-100',
    accent: 'text-amber-900',
    Icon: Sparkles,
    subtitle: 'Cold-Pressed Botanical',
  },
  electronics: {
    bg: 'from-slate-100 to-zinc-100',
    accent: 'text-slate-700',
    Icon: Cpu,
    subtitle: 'Precision Hardware',
  },
};

export function ProductVisual({
  image,
  visualKey = 'electronics',
  name,
  categoryName,
  className = '',
}: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  const hasValidImage = Boolean(image && image.trim().length > 0 && !imgError);

  if (hasValidImage) {
    return (
      <div className={`relative overflow-hidden bg-stone-100 ${className}`}>
        <img
          src={image}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const style = VISUAL_STYLES[visualKey] || VISUAL_STYLES.electronics;
  const Icon = style.Icon || Package;
  const isDark = style.bg.includes('slate-900') || style.bg.includes('zinc-900');

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${style.bg} flex flex-col items-center justify-center p-4 select-none ${className}`}
    >
      <div
        className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${
          isDark
            ? 'bg-white/10 border-white/15'
            : 'bg-white/80 border-slate-200/80 shadow-xs'
        }`}
      >
        <Icon className={`w-8 h-8 ${style.accent}`} strokeWidth={1.6} />
      </div>
      <span
        className={`mt-3 text-[11px] font-medium tracking-wide text-center line-clamp-1 ${
          isDark ? 'text-slate-300' : 'text-slate-500'
        }`}
      >
        {style.subtitle || categoryName || 'VeroMart Studio'}
      </span>
    </div>
  );
}
