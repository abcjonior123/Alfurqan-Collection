import { Calendar, CheckCircle2, ShieldCheck, Sparkles, User, type LucideIcon } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

interface PortalGreetingHeaderProps {
  fullName: string;
  role: 'admin' | 'teacher' | 'student' | 'parent' | 'manager' | 'coordinator' | 'accountant' | string;
  roleLabel?: string;
  secondaryInfo?: string;
  avatarUrl?: string;
  badgeText?: string;
  actionSlot?: ReactNode;
}

const ROLE_META: Record<string, { label: string; icon: LucideIcon; badgeBg: string }> = {
  admin: {
    label: 'Head of Academy & Executive Admin',
    icon: ShieldCheck,
    badgeBg: 'bg-[#C28E2B] text-white',
  },
  manager: {
    label: 'Academy Operations Manager',
    icon: ShieldCheck,
    badgeBg: 'bg-[#C28E2B] text-white',
  },
  coordinator: {
    label: 'Academic & Faculty Coordinator',
    icon: Sparkles,
    badgeBg: 'bg-[#0B3B2E] text-[#F5D68E] border border-[#C28E2B]/50',
  },
  accountant: {
    label: 'Academy Finance & Billing Department',
    icon: ShieldCheck,
    badgeBg: 'bg-emerald-800 text-white',
  },
  teacher: {
    label: 'Quran & Tajweed Faculty Instructor',
    icon: Sparkles,
    badgeBg: 'bg-[#C28E2B] text-white',
  },
  student: {
    label: 'Enrolled Quran & Arabic Student',
    icon: User,
    badgeBg: 'bg-[#F5D68E] text-[#08261E]',
  },
  parent: {
    label: 'Verified Parent / Guardian Account',
    icon: ShieldCheck,
    badgeBg: 'bg-[#F5D68E] text-[#08261E]',
  },
};

export default function PortalGreetingHeader({
  fullName,
  role,
  roleLabel,
  secondaryInfo,
  avatarUrl,
  badgeText,
  actionSlot,
}: PortalGreetingHeaderProps) {
  const [imgErr, setImgErr] = useState(false);

  const meta = ROLE_META[role] || {
    label: roleLabel || 'Portal Member',
    icon: User,
    badgeBg: 'bg-[#F5D68E] text-[#08261E]',
  };

  const resolvedRoleLabel = roleLabel || meta.label;
  const RoleIcon = meta.icon;

  const initials = useMemo(() => {
    return (fullName || 'Member')
      .split(' ')
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }, [fullName]);

  const formattedDate = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  return (
    <div className="rounded-2xl border-2 border-[#C28E2B]/50 bg-gradient-to-br from-[#0B3B2E] via-[#0E4939] to-[#08261E] text-white p-5 sm:p-6 shadow-elegant relative overflow-hidden">
      {/* Decorative subtle Islamic background lattice */}
      <div
        className="absolute inset-0 islamic-lattice-bg opacity-15 pointer-events-none"
        aria-hidden="true"
      />

      {/* Decorative Gold Accent Glow */}
      <div
        className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#C28E2B]/15 blur-2xl pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: User Avatar + Calligraphy + Greeting + Meta */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4.5 min-w-0 flex-1">
          {avatarUrl && !imgErr ? (
            <img
              src={avatarUrl}
              alt={fullName}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-[#F5D68E] shadow-sm shrink-0"
            />
          ) : (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#08261E] border-2 border-[#F5D68E] text-[#F5D68E] font-bold text-base sm:text-lg flex items-center justify-center shrink-0 shadow-sm">
              {initials}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            {/* Arabic Welcome Calligraphy with Today's Date */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-naskh text-xs sm:text-sm text-[#F5D68E] font-semibold tracking-wide">
                السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ ٱللَّهِ وَبَرَكَاتُهُ
              </span>
              <span className="hidden sm:inline text-white/40" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/80 tabular-nums">
                <Calendar className="w-3 h-3 text-[#F5D68E] shrink-0" aria-hidden="true" />
                <span>{formattedDate}</span>
              </span>
            </div>

            {/* Main Greeting Heading - always shows full text cleanly */}
            <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold text-white tracking-tight leading-snug break-words">
              Assalamu Alaikum, {fullName || 'Welcome'}!
            </h1>

            {/* Subtitle / Role / Secondary Info - always wraps completely on every viewport */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm text-white/90 pt-0.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold leading-snug ${meta.badgeBg}`}
              >
                <RoleIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="break-words">{resolvedRoleLabel}</span>
              </span>

              {secondaryInfo && (
                <span className="text-white/90 font-medium text-xs sm:text-[13px] leading-relaxed break-words">
                  {secondaryInfo}
                </span>
              )}

              {badgeText && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{badgeText}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Slot: Optional Call-to-Action (e.g. Join Live Studio, Fast Action) */}
        {actionSlot && (
          <div className="w-full md:w-auto flex flex-wrap items-center gap-2 shrink-0 pt-2 md:pt-0">
            {actionSlot}
          </div>
        )}
      </div>
    </div>
  );
}
