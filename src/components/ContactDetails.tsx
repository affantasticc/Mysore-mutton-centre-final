import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import {
  buildShopMapsUrl,
  formatPhoneDisplay,
  getShopOpenStatus,
  normalizeIndianPhone,
} from '../lib/shop-data.ts';
import type { ShopSettings } from '../types/shop.ts';

interface ContactDetailsProps {
  settings: ShopSettings;
  compact?: boolean;
  tone?: 'light' | 'dark';
}

export function ContactDetails({ settings, compact = false, tone = 'light' }: ContactDetailsProps) {
  const openStatus = getShopOpenStatus();
  const hoursLines = (settings.hours || '').split('\n').filter(Boolean);
  const phoneDisplay = formatPhoneDisplay(settings.phone || '9945396936');
  const waDisplay = formatPhoneDisplay(settings.whatsapp || '8073765624');
  const waDigits = normalizeIndianPhone(settings.whatsapp || '8073765624');
  const mapsUrl = buildShopMapsUrl(settings.address);

  const isDark = tone === 'dark';
  const labelClass = isDark ? 'text-white/60' : 'text-stone-500';
  const valueClass = isDark ? 'text-white' : 'text-[#2B1D1B]';
  const linkClass = isDark
    ? 'text-white hover:text-[#F8E7D2] underline-offset-4 hover:underline'
    : 'text-[#8B1A1F] hover:underline underline-offset-4';
  const borderClass = isDark ? 'border-white/15' : 'border-stone-200';
  const fssaiTextClass = isDark ? 'text-[#F8E7D2]' : 'text-[#5C1014]';

  if (compact) {
    return (
      <div className={`space-y-2.5 text-sm ${valueClass}`}>
        <div className="flex items-start gap-2.5">
          <MapPin className={`mt-0.5 h-4 w-4 shrink-0 ${isDark ? 'text-[#E8B8B0]' : 'text-[#8B1A1F]'}`} />
          <div>
            <p className="leading-relaxed">{settings.address}</p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${linkClass}`}
            >
              Open in Google Maps <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1">
          <a href={`tel:${settings.phone}`} className={`inline-flex items-center gap-1.5 font-medium ${linkClass}`}>
            <Phone className="h-3.5 w-3.5" /> {phoneDisplay}
          </a>
          <a
            href={`https://wa.me/${waDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 font-medium ${linkClass}`}
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp {waDisplay}
          </a>
          <a href={`mailto:${settings.email}`} className={`inline-flex items-center gap-1.5 font-medium ${linkClass}`}>
            <Mail className="h-3.5 w-3.5" /> {settings.email}
          </a>
        </div>
        <div className={`flex items-center gap-2 pt-1 text-xs font-medium ${fssaiTextClass}`}>
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>FSSAI Reg. No. {settings.fssai || '21226199000799'}</span>
        </div>
      </div>
    );
  }

  return (
    <dl className={`divide-y ${borderClass} border ${borderClass} ${isDark ? 'bg-white/5' : 'bg-white'} rounded-xl overflow-hidden`}>
      <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:gap-4">
        <dt className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] ${labelClass}`}>
          <Phone className="h-3.5 w-3.5" /> Phone
        </dt>
        <dd className={`text-sm font-medium ${valueClass}`}>
          <a href={`tel:${settings.phone}`} className={linkClass}>
            {phoneDisplay}
          </a>
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:gap-4">
        <dt className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] ${labelClass}`}>
          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
        </dt>
        <dd className={`text-sm font-medium ${valueClass}`}>
          <a
            href={`https://wa.me/${waDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 ${linkClass}`}
          >
            {waDisplay} <ExternalLink className="h-3 w-3" />
          </a>
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:gap-4">
        <dt className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] ${labelClass}`}>
          <MapPin className="h-3.5 w-3.5" /> Address
        </dt>
        <dd className={`text-sm ${valueClass}`}>
          <p className="leading-relaxed">{settings.address}</p>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-1.5 inline-flex items-center gap-1 text-xs font-semibold ${linkClass}`}
          >
            Directions on Google Maps <ExternalLink className="h-3 w-3" />
          </a>
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:gap-4">
        <dt className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] ${labelClass}`}>
          <Mail className="h-3.5 w-3.5" /> Email
        </dt>
        <dd className={`text-sm font-medium ${valueClass}`}>
          <a href={`mailto:${settings.email}`} className={`break-all ${linkClass}`}>
            {settings.email}
          </a>
        </dd>
      </div>

      <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:gap-4">
        <dt className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] ${labelClass}`}>
          <Clock className="h-3.5 w-3.5" /> Hours
        </dt>
        <dd className={`text-sm ${valueClass}`}>
          <div className="mb-1.5 flex items-center gap-2">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                openStatus.isOpen ? 'bg-emerald-600' : 'bg-[#B1242B]'
              }`}
            />
            <span className="font-semibold">{openStatus.label}</span>
            <span className={`text-xs ${labelClass}`}>· {openStatus.detail}</span>
          </div>
          <div className="space-y-0.5 text-sm">
            {hoursLines.map((line, i) => (
              <p key={i} className={isDark ? 'text-white/85' : 'text-stone-700'}>
                {line}
              </p>
            ))}
          </div>
        </dd>
      </div>

      <div className={`grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:gap-4 ${isDark ? 'bg-white/5' : 'bg-[#F8F3EC]'}`}>
        <dt className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] ${fssaiTextClass}`}>
          <ShieldCheck className="h-4 w-4" /> FSSAI
        </dt>
        <dd className={`text-sm font-semibold tracking-wide ${fssaiTextClass}`}>
          Reg. No. {settings.fssai || '21226199000799'}
        </dd>
      </div>
    </dl>
  );
}
