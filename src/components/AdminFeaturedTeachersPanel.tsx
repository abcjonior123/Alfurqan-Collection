import {
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Headphones,
  MessageCircle,
  Plus,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AdminPortalUser } from '../../server/store';
import { COURSES } from '../data/academyData';
import {
  sortFeaturedTeachers,
  type FeaturedTeacherDemoVideo,
  type FeaturedTeacherProfile,
  type FeaturedTeacherReview,
  type FeaturedTeacherTrialBooking,
} from '../data/featuredTeachersData';
import { formatSimplePrice } from '../utils/currencyEngine';

interface AdminFeaturedTeachersPanelProps {
  token: string;
  featuredTeachers: FeaturedTeacherProfile[];
  featuredTeacherLeads: FeaturedTeacherTrialBooking[];
  teachersList: AdminPortalUser[];
  onRefreshDashboard: () => Promise<void>;
  onStatusBanner: (msg: string) => void;
  onPreviewTeacherSlug: (slug: string) => void;
  onNavigateToStudentDirectory: () => void;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const HOURLY_SLOTS = [
  '06:00',
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
  '23:00',
];

const INSTRUCTOR_TZ_OPTIONS = [
  'Asia/Karachi',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Africa/Cairo',
  'Europe/London',
  'Europe/Istanbul',
  'America/New_York',
  'America/Chicago',
  'America/Toronto',
  'Asia/Singapore',
  'Australia/Sydney',
];

function createEmptyFeaturedTeacher(): FeaturedTeacherProfile {
  return {
    id: '',
    slug: '',
    portalUserId: '',
    isFounder: false,
    priorityOrder: 10,
    active: true,
    name: '',
    initials: '',
    title: 'Senior Quran & Tajweed Scholar',
    headline: 'Certified 1-on-1 Tajweed, Quran Reading & Islamic Studies Instructor',
    gender: 'male',
    photoUrl: '',
    credentials: 'Ijazah in Hafs an Asim · English-Fluent Instructor',
    yearsExperience: 7,
    studentsTaught: 200,
    rating: 4.9,
    reviewCount: 40,
    ratingSummary: 'Praised by families in the UK, USA, and Canada for clear Tajweed guidance.',
    languages: ['English', 'Arabic', 'Urdu'],
    courseIds: ['quran-reading', 'tajweed-mastery'],
    specialties: ['Quran Reading with Tajweed', 'Noorani Qaida Foundations'],
    bio: '',
    methodology: '',
    achievements: ['Certified Quran & Tajweed Instructor'],
    tilawatSample: {
      title: 'Recitation Sample',
      surahLabel: 'Surah Al-Fatihah & Al-Mulk',
      mediaUrl: '',
      mediaType: 'sample',
      durationLabel: '2:15',
      description: 'Clear Tartil recitation demonstrating proper Makharij and Madd rules.',
    },
    courseDemos: [
      {
        id: 'demo-1',
        courseId: 'quran-reading',
        courseTitle: 'Quran Reading with Tajweed',
        title: '1-on-1 Live Recitation Correction Demo',
        durationLabel: '3:00',
        mediaUrl: '',
        mediaType: 'sample',
        description: 'Step-by-step Makharij demonstration on our digital Mushaf.',
      },
    ],
    hourlyRatesByCurrency: {
      USD: 15,
      GBP: 12,
      CAD: 21,
      SGD: 20,
      AUD: 23,
      EUR: 14,
      AED: 55,
    },
    timezone: 'Asia/Karachi',
    availableSlotsByDay: {
      Mon: ['15:00', '16:00', '17:00', '18:00'],
      Tue: ['15:00', '16:00', '17:00', '18:00'],
      Wed: ['15:00', '16:00', '17:00', '18:00'],
      Thu: ['15:00', '16:00', '17:00', '18:00'],
      Fri: ['15:00', '16:00', '17:00'],
      Sat: ['10:00', '11:00', '12:00', '16:00'],
      Sun: ['10:00', '11:00', '12:00'],
    },
    reviews: [],
    updatedAt: new Date().toISOString(),
  };
}

function formatShortTime24(slot24: string): string {
  const [hStr, mStr] = slot24.split(':');
  const h = Number(hStr);
  const m = Number(mStr || '0');
  if (Number.isNaN(h)) return slot24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function sanitizeWaLink(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 ? `https://wa.me/${digits}` : null;
}

export default function AdminFeaturedTeachersPanel({
  token,
  featuredTeachers,
  featuredTeacherLeads,
  teachersList,
  onRefreshDashboard,
  onStatusBanner,
  onPreviewTeacherSlug,
  onNavigateToStudentDirectory,
}: AdminFeaturedTeachersPanelProps) {
  const [subTab, setSubTab] = useState<'leads' | 'instructors'>('leads');
  const [leadFilter, setLeadFilter] = useState<'all' | FeaturedTeacherTrialBooking['status']>('all');
  const [editingTeacher, setEditingTeacher] = useState<FeaturedTeacherProfile | null>(null);
  const [isSavingTeacher, setIsSavingTeacher] = useState(false);

  const [leadNotesDraft, setLeadNotesDraft] = useState<Record<string, string>>({});
  const [leadStatusDraft, setLeadStatusDraft] = useState<
    Record<string, FeaturedTeacherTrialBooking['status']>
  >({});
  const [savingLeadId, setSavingLeadId] = useState<string | null>(null);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const [convertModalLead, setConvertModalLead] = useState<FeaturedTeacherTrialBooking | null>(null);
  const [convertCourseTitle, setConvertCourseTitle] = useState('');
  const [convertTeacherId, setConvertTeacherId] = useState('');
  const [convertPassword, setConvertPassword] = useState('');

  const sortedTeachers = sortFeaturedTeachers(featuredTeachers);
  const pendingCount = featuredTeacherLeads.filter((l) => l.status === 'Pending').length;
  const filteredLeads = featuredTeacherLeads.filter((l) =>
    leadFilter === 'all' ? true : l.status === leadFilter
  );

  const handleSaveTeacher = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingTeacher || !token) return;
    setIsSavingTeacher(true);
    try {
      const isEdit = Boolean(editingTeacher.id);
      const url = isEdit
        ? `/api/admin/featured-teachers/${encodeURIComponent(editingTeacher.id)}`
        : '/api/admin/featured-teachers';

      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingTeacher),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusBanner(data.error || 'Could not save featured teacher profile.');
        return;
      }
      setEditingTeacher(null);
      await onRefreshDashboard();
      onStatusBanner(
        isEdit
          ? 'Featured teacher profile updated and published live.'
          : 'New featured teacher profile created and published live.'
      );
    } catch {
      onStatusBanner('Network error while saving featured teacher profile.');
    } finally {
      setIsSavingTeacher(false);
    }
  };

  const handleDeleteTeacher = async (teacher: FeaturedTeacherProfile) => {
    if (!token) return;
    setIsSavingTeacher(true);
    try {
      const res = await fetch(`/api/admin/featured-teachers/${encodeURIComponent(teacher.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusBanner(data.error || 'Could not delete featured teacher.');
        return;
      }
      await onRefreshDashboard();
      onStatusBanner(`Removed ${teacher.name} from Featured Teachers.`);
    } catch {
      onStatusBanner('Network error deleting featured teacher.');
    } finally {
      setIsSavingTeacher(false);
    }
  };

  const handleSaveLead = async (lead: FeaturedTeacherTrialBooking) => {
    if (!token) return;
    setSavingLeadId(lead.id);
    try {
      const nextStatus = leadStatusDraft[lead.id] ?? lead.status;
      const nextNotes = leadNotesDraft[lead.id] ?? lead.adminNotes ?? '';
      const res = await fetch(`/api/admin/featured-teacher-leads/${encodeURIComponent(lead.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          adminNotes: nextNotes,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusBanner(data.error || 'Could not update booking lead.');
        return;
      }
      await onRefreshDashboard();
      onStatusBanner(`Updated lead ${lead.referenceId} (${nextStatus}).`);
    } catch {
      onStatusBanner('Network error updating booking lead.');
    } finally {
      setSavingLeadId(null);
    }
  };

  const handleDeleteLead = async (lead: FeaturedTeacherTrialBooking) => {
    if (!token) return;
    setSavingLeadId(lead.id);
    try {
      const res = await fetch(`/api/admin/featured-teacher-leads/${encodeURIComponent(lead.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onStatusBanner(data.error || 'Could not delete lead.');
        return;
      }
      await onRefreshDashboard();
      onStatusBanner(`Deleted booking lead ${lead.referenceId}.`);
    } catch {
      onStatusBanner('Network error deleting lead.');
    } finally {
      setSavingLeadId(null);
    }
  };

  const openConvertModal = (lead: FeaturedTeacherTrialBooking) => {
    const matchedFt = featuredTeachers.find((t) => t.id === lead.teacherId);
    const defaultTeacherId = matchedFt?.portalUserId || teachersList[0]?.id || '';
    const defaultCourse = matchedFt?.specialties?.[0] || COURSES[0]?.title || '1-on-1 Hourly Mentorship';
    setConvertCourseTitle(defaultCourse);
    setConvertTeacherId(defaultTeacherId);
    setConvertPassword('');
    setConvertModalLead(lead);
  };

  const handleConfirmConvertLead = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !convertModalLead) return;
    setConvertingLeadId(convertModalLead.id);
    try {
      const res = await fetch(
        `/api/admin/featured-teacher-leads/${encodeURIComponent(convertModalLead.id)}/convert-student`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            courseTitle: convertCourseTitle.trim() || undefined,
            assignedTeacherId: convertTeacherId || undefined,
            password: convertPassword.trim() || undefined,
          }),
        }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        student?: { fullName?: string; email?: string; visiblePassword?: string };
      };
      if (!res.ok || !data.ok) {
        onStatusBanner(data.error || 'Could not sync student to People Directory.');
        return;
      }
      setConvertModalLead(null);
      await onRefreshDashboard();
      onStatusBanner(
        `Synced ${data.student?.fullName || convertModalLead.studentName} to People Directory, created their permanent classroom link, and scheduled their trial slot!`
      );
    } catch {
      onStatusBanner('Network error syncing student to People Directory.');
    } finally {
      setConvertingLeadId(null);
    }
  };

  const toggleTeacherCourse = (courseId: string) => {
    if (!editingTeacher) return;
    const exists = editingTeacher.courseIds.includes(courseId);
    setEditingTeacher({
      ...editingTeacher,
      courseIds: exists
        ? editingTeacher.courseIds.filter((c) => c !== courseId)
        : [...editingTeacher.courseIds, courseId],
    });
  };

  const toggleSlotDayHour = (day: string, slot: string) => {
    if (!editingTeacher) return;
    const current = editingTeacher.availableSlotsByDay[day] || [];
    const nextDay = current.includes(slot)
      ? current.filter((s) => s !== slot)
      : [...current, slot].sort();
    setEditingTeacher({
      ...editingTeacher,
      availableSlotsByDay: {
        ...editingTeacher.availableSlotsByDay,
        [day]: nextDay,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-tab Switcher */}
      <div className="rounded-2xl border border-[#C28E2B]/40 bg-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
            Hourly 1-on-1 Division · Global Markets (USA · UK · CA · SG · AU · EU)
          </p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#0F241E]">
            Featured Teachers, Founder &amp; Trial Bookings
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[var(--muted-foreground)]">
            Manage the Founder &amp; senior scholar profiles, hourly currency pricing, weekly time slots,
            and convert incoming bookings straight into the Academy People Directory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingTeacher(null);
              setSubTab('leads');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'leads'
                ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                : 'bg-[#FAF7EF] text-[#0F241E] border-[#C28E2B]/40 hover:bg-[#F5E7BC]/50'
            }`}
          >
            Trial Booking Leads ({featuredTeacherLeads.length}
            {pendingCount > 0 ? ` · ${pendingCount} pending` : ''})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('instructors')}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'instructors'
                ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                : 'bg-[#FAF7EF] text-[#0F241E] border-[#C28E2B]/40 hover:bg-[#F5E7BC]/50'
            }`}
          >
            Instructors &amp; Founder ({sortedTeachers.length})
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: INCOMING TRIAL BOOKING LEADS */}
      {subTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'Pending', 'Confirmed', 'Converted', 'Archived'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setLeadFilter(status)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer whitespace-nowrap ${
                    leadFilter === status
                      ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                      : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:bg-[#FAF7EF]'
                  }`}
                >
                  {status === 'all' ? 'All Leads' : status}
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-[var(--muted-foreground)] tabular-nums">
              Showing {filteredLeads.length} of {featuredTeacherLeads.length} bookings
            </p>
          </div>

          {filteredLeads.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-sm text-[var(--muted-foreground)]">
              No featured teacher trial bookings in this view yet. Leads submitted from any instructor profile page appear here automatically.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredLeads.map((lead) => {
                const currentStatus = leadStatusDraft[lead.id] ?? lead.status;
                const currentNotes = leadNotesDraft[lead.id] ?? lead.adminNotes ?? '';
                const waUrl = sanitizeWaLink(lead.phone);
                return (
                  <article
                    key={lead.id}
                    className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
                      lead.isFounder
                        ? 'border-[#C28E2B] bg-[#FFFDF7]'
                        : 'border-[var(--border)] bg-white'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="text-[#8C6218] tabular-nums">{lead.referenceId}</span>
                          <span className="text-slate-300">·</span>
                          <span
                            className={
                              lead.status === 'Converted'
                                ? 'text-emerald-700'
                                : lead.status === 'Confirmed'
                                  ? 'text-blue-700'
                                  : lead.status === 'Archived'
                                    ? 'text-slate-500'
                                    : 'text-[#8C6218]'
                            }
                          >
                            {lead.status}
                          </span>
                          {lead.isFounder && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="text-[#0B3B2E]">Founder Booking Priority</span>
                            </>
                          )}
                          <span className="text-slate-300">·</span>
                          <span className="text-[var(--muted-foreground)] font-medium">
                            {new Date(lead.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-[#0F241E]">
                          {lead.studentName}{' '}
                          <span className="text-sm font-medium text-[var(--muted-foreground)]">
                            — Instructor: {lead.teacherName}
                          </span>
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#2D473F]">
                          <span>Email: {lead.email}</span>
                          <span>Phone/WhatsApp: {lead.phone}</span>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WhatsApp Chat</span>
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Slot + Rate Summary Box */}
                      <div className="rounded-xl border border-[#E6DFD0] bg-[#FAF7EF] px-4 py-3 text-xs space-y-1 shrink-0 w-full lg:w-auto lg:min-w-[240px]">
                        <p className="font-bold text-[#0B3B2E] tabular-nums">
                          {formatSimplePrice(lead.hourlyRateQuoted, lead.currencyCode)}/hr ·{' '}
                          {lead.weeklyHours} hrs/week
                        </p>
                        <p className="text-[#2D473F]">
                          Student Slot:{' '}
                          <strong className="tabular-nums">
                            {lead.selectedDateIso} · {lead.selectedTimeSlotStudent}
                          </strong>{' '}
                          ({lead.studentTimezone})
                        </p>
                        <p className="text-[#5A7068]">
                          Instructor Time:{' '}
                          <span className="tabular-nums">{lead.selectedTimeSlotTeacher}</span> (
                          {lead.teacherTimezone})
                        </p>
                      </div>
                    </div>

                    {/* Controls & Directory Sync */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-[var(--border)] items-end">
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8C6218] mb-1">
                          Lead Status
                        </label>
                        <select
                          value={currentStatus}
                          onChange={(e) =>
                            setLeadStatusDraft({
                              ...leadStatusDraft,
                              [lead.id]: e.target.value as FeaturedTeacherTrialBooking['status'],
                            })
                          }
                          className="w-full px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-[var(--input)] bg-white"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Converted">Converted</option>
                          <option value="Archived">Archived</option>
                        </select>
                      </div>

                      <div className="lg:col-span-5">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8C6218] mb-1">
                          Admin Notes
                        </label>
                        <input
                          type="text"
                          value={currentNotes}
                          onChange={(e) =>
                            setLeadNotesDraft({
                              ...leadNotesDraft,
                              [lead.id]: e.target.value,
                            })
                          }
                          placeholder="Notes on timezone confirmation, fee invoice, or trial outcome..."
                          className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[var(--input)] bg-white"
                        />
                      </div>

                      <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingLeadId === lead.id}
                          onClick={() => handleSaveLead(lead)}
                          className="px-3.5 py-2 text-xs font-bold rounded-xl border border-[var(--primary)]/40 text-[var(--primary)] hover:bg-[#FAF7EF] cursor-pointer whitespace-nowrap"
                        >
                          {savingLeadId === lead.id ? 'Saving...' : 'Save Status'}
                        </button>

                        {lead.convertedStudentId ? (
                          <button
                            type="button"
                            onClick={onNavigateToStudentDirectory}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Synced · View Student</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openConvertModal(lead)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#0B3B2E] text-white hover:bg-[#082B21] cursor-pointer whitespace-nowrap"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-[#F5D68E]" aria-hidden="true" />
                            <span>Confirm &amp; Sync Student</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={savingLeadId === lead.id}
                          onClick={() => handleDeleteLead(lead)}
                          aria-label={`Delete lead ${lead.referenceId}`}
                          className="p-2 text-red-700 border border-red-200 hover:bg-red-50 rounded-xl cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: INSTRUCTORS & FOUNDER PROFILES */}
      {subTab === 'instructors' && !editingTeacher && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
              The Founder profile stays pinned first on the Homepage and Course pages. Edit any profile&apos;s hourly currency rates, audio/video links, or open weekly hours below.
            </p>
            <button
              type="button"
              onClick={() => setEditingTeacher(createEmptyFeaturedTeacher())}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0B3B2E] hover:bg-[#082B21] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-[#F5D68E]" aria-hidden="true" />
              <span>Add Featured Teacher</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedTeachers.map((teacher) => {
              const slotCount = Object.values(teacher.availableSlotsByDay || {}).reduce(
                (acc, arr) => acc + arr.length,
                0
              );
              return (
                <div
                  key={teacher.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                    teacher.isFounder
                      ? 'border-[#C28E2B] bg-[#FFFDF7]'
                      : 'border-[var(--border)] bg-white'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden ${
                            teacher.isFounder
                              ? 'bg-[#0B3B2E] text-[#F5D68E]'
                              : 'bg-[#FAF7EF] text-[#0B3B2E] border border-[#C28E2B]/40'
                          }`}
                        >
                          {teacher.photoUrl ? (
                            <img
                              src={teacher.photoUrl}
                              alt={teacher.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            teacher.initials
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                            {teacher.isFounder && (
                              <span className="text-[#8C6218] uppercase tracking-wider">
                                Founder · #1 Priority
                              </span>
                            )}
                            {!teacher.isFounder && (
                              <span className="text-[var(--muted-foreground)]">
                                Order #{teacher.priorityOrder}
                              </span>
                            )}
                            <span className="text-slate-300">·</span>
                            <span className={teacher.active ? 'text-emerald-700' : 'text-red-700'}>
                              {teacher.active ? 'Visible Live' : 'Hidden'}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#0F241E]">{teacher.name}</h3>
                          <p className="text-xs font-medium text-[#2D473F]">{teacher.title}</p>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[var(--muted-foreground)]">
                      {teacher.yearsExperience}+ yrs exp · {teacher.studentsTaught}+ students ·{' '}
                      {teacher.rating}/5 ({teacher.reviewCount} reviews) · {slotCount} weekly open slots
                    </p>

                    <div className="rounded-xl bg-[#FAF7EF] border border-[#E6DFD0] px-3 py-2 text-xs font-semibold text-[#0B3B2E] tabular-nums">
                      Hourly Rates: ${teacher.hourlyRatesByCurrency?.USD ?? 15} USD · £
                      {teacher.hourlyRatesByCurrency?.GBP ?? 12} GBP · CA$
                      {teacher.hourlyRatesByCurrency?.CAD ?? 21} CAD · S$
                      {teacher.hourlyRatesByCurrency?.SGD ?? 20} SGD
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                    <button
                      type="button"
                      onClick={() => onPreviewTeacherSlug(teacher.slug)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0B3B2E] hover:underline cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Live Profile</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTeacher(
                            JSON.parse(JSON.stringify(teacher)) as FeaturedTeacherProfile
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[var(--primary)] border border-[var(--primary)]/30 hover:bg-[#FAF7EF] rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit Profile</span>
                      </button>

                      {!teacher.isFounder && (
                        <button
                          type="button"
                          disabled={isSavingTeacher}
                          onClick={() => handleDeleteTeacher(teacher)}
                          aria-label={`Remove ${teacher.name}`}
                          className="p-1.5 text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* INSTRUCTOR EDITOR FORM */}
      {subTab === 'instructors' && editingTeacher && (
        <form
          onSubmit={handleSaveTeacher}
          className="rounded-2xl border border-[#C28E2B]/50 bg-white p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                {editingTeacher.isFounder ? 'Founder Executive Profile' : 'Featured Instructor Profile'}
              </p>
              <h3 className="text-xl font-bold text-[#0F241E]">
                {editingTeacher.id ? `Edit: ${editingTeacher.name}` : 'Create Featured Teacher'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditingTeacher(null)}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--muted-foreground)] hover:text-[#0F241E] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>

          {/* 1. Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editingTeacher.name}
                onChange={(e) => setEditingTeacher({ ...editingTeacher, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">URL Slug (#tutor/slug)</label>
              <input
                type="text"
                value={editingTeacher.slug}
                onChange={(e) => setEditingTeacher({ ...editingTeacher, slug: e.target.value })}
                placeholder="auto-generated-from-name"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Title / Designation</label>
              <input
                type="text"
                required
                value={editingTeacher.title}
                onChange={(e) => setEditingTeacher({ ...editingTeacher, title: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Profile Headline</label>
              <input
                type="text"
                required
                value={editingTeacher.headline}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, headline: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Photo URL (optional HTTPS)</label>
              <input
                type="url"
                value={editingTeacher.photoUrl || ''}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, photoUrl: e.target.value })
                }
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Credentials Line</label>
              <input
                type="text"
                value={editingTeacher.credentials}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, credentials: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Link to Portal Teacher Account</label>
              <select
                value={editingTeacher.portalUserId || ''}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, portalUserId: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              >
                <option value="">-- Not Linked --</option>
                {teachersList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.email})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Stats & Priority Flags */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 rounded-xl bg-[#FAF7EF] border border-[#E6DFD0] p-4">
            <div>
              <label className="block text-[11px] font-bold mb-1">Experience (Yrs)</label>
              <input
                type="number"
                min={1}
                value={editingTeacher.yearsExperience}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    yearsExperience: Number(e.target.value) || 1,
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Students Taught</label>
              <input
                type="number"
                min={1}
                value={editingTeacher.studentsTaught}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    studentsTaught: Number(e.target.value) || 1,
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Rating (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                step={0.1}
                value={editingTeacher.rating}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    rating: Number(e.target.value) || 5,
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Review Count</label>
              <input
                type="number"
                min={0}
                value={editingTeacher.reviewCount}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    reviewCount: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Priority Order</label>
              <input
                type="number"
                min={1}
                value={editingTeacher.priorityOrder}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    priorityOrder: Number(e.target.value) || 10,
                  })
                }
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-[var(--input)] bg-white tabular-nums"
              />
            </div>
            <div className="flex flex-col justify-center gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingTeacher.active}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, active: e.target.checked })
                  }
                />
                <span>Visible on Website</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingTeacher.isFounder}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, isFounder: e.target.checked })
                  }
                />
                <span>Founder Card (#1)</span>
              </label>
            </div>
          </div>

          {/* 3. Multi-Currency Hourly Rates */}
          <div className="rounded-xl border border-[#C28E2B]/40 bg-[#FFFDF7] p-4 space-y-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                Hourly Tuition Rates (Profile Page Only — Hidden on Home Cards)
              </p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Set explicit hourly rates for core Western &amp; Asia-Pacific currencies. Other world currencies convert automatically from USD.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {(['USD', 'GBP', 'CAD', 'SGD', 'AUD', 'EUR', 'AED'] as const).map((code) => (
                <div key={code}>
                  <label className="block text-[11px] font-bold mb-1">{code} / hr</label>
                  <input
                    type="number"
                    min={1}
                    value={editingTeacher.hourlyRatesByCurrency?.[code] ?? ''}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        hourlyRatesByCurrency: {
                          ...editingTeacher.hourlyRatesByCurrency,
                          [code]: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full px-3 py-1.5 text-sm font-bold rounded-lg border border-[var(--input)] bg-white tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 4. Bio, Methodology, Specialties, Courses, Achievements */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Full Instructor Biography</label>
              <textarea
                rows={4}
                required
                value={editingTeacher.bio}
                onChange={(e) => setEditingTeacher({ ...editingTeacher, bio: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Teaching Methodology</label>
              <textarea
                rows={4}
                required
                value={editingTeacher.methodology}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, methodology: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Specialties (one per line)
              </label>
              <textarea
                rows={3}
                value={editingTeacher.specialties.join('\n')}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    specialties: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Achievements &amp; Certifications (one per line)
              </label>
              <textarea
                rows={3}
                value={editingTeacher.achievements.join('\n')}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    achievements: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Languages (comma-separated)</label>
              <input
                type="text"
                value={editingTeacher.languages.join(', ')}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    languages: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Home Card Review Summary</label>
              <input
                type="text"
                value={editingTeacher.ratingSummary}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, ratingSummary: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
              />
            </div>
          </div>

          {/* Courses Taught Checkboxes */}
          <div className="space-y-2">
            <label className="block text-xs font-bold">Courses Displayed On (Course Accordions)</label>
            <div className="flex flex-wrap gap-2">
              {COURSES.map((c) => {
                const checked = editingTeacher.courseIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleTeacherCourse(c.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      checked
                        ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                        : 'bg-white text-[var(--foreground)] border-[var(--border)]'
                    }`}
                  >
                    {c.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. In-Page Audio Tilawat & Video Course Demos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 rounded-xl border border-[var(--border)] bg-[#FAF7EF] p-4">
            <div className="space-y-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E]">
                <Headphones className="w-4 h-4 text-[#C28E2B]" aria-hidden="true" />
                <span>In-Page Tilawat Audio Sample</span>
              </p>
              <input
                type="text"
                placeholder="Tilawat Title"
                value={editingTeacher.tilawatSample.title}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    tilawatSample: { ...editingTeacher.tilawatSample, title: e.target.value },
                  })
                }
                className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Surah Label"
                  value={editingTeacher.tilawatSample.surahLabel}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      tilawatSample: {
                        ...editingTeacher.tilawatSample,
                        surahLabel: e.target.value,
                      },
                    })
                  }
                  className="px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                />
                <select
                  value={editingTeacher.tilawatSample.mediaType}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      tilawatSample: {
                        ...editingTeacher.tilawatSample,
                        mediaType: e.target.value as 'audio' | 'video' | 'youtube' | 'sample',
                      },
                    })
                  }
                  className="px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
                >
                  <option value="sample">Interactive Sample Preview</option>
                  <option value="audio">Direct MP3 / Audio URL</option>
                  <option value="youtube">YouTube Embed URL</option>
                  <option value="video">Direct MP4 Video URL</option>
                </select>
              </div>
              <input
                type="url"
                placeholder="Audio/Video URL (optional — opens inside modal popup)"
                value={editingTeacher.tilawatSample.mediaUrl}
                onChange={(e) =>
                  setEditingTeacher({
                    ...editingTeacher,
                    tilawatSample: { ...editingTeacher.tilawatSample, mediaUrl: e.target.value },
                  })
                }
                className="w-full px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-[var(--input)] bg-white"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E]">
                  <Video className="w-4 h-4 text-[#C28E2B]" aria-hidden="true" />
                  <span>Course Demo Clips ({editingTeacher.courseDemos.length})</span>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setEditingTeacher({
                      ...editingTeacher,
                      courseDemos: [
                        ...editingTeacher.courseDemos,
                        {
                          id: `demo-${Date.now().toString(36)}`,
                          courseTitle: COURSES[0]?.title || 'Tajweed Class',
                          title: 'New Teaching Demo',
                          durationLabel: '3:00',
                          mediaUrl: '',
                          mediaType: 'sample',
                        },
                      ],
                    })
                  }
                  className="text-xs font-bold text-[#0B3B2E] hover:underline cursor-pointer"
                >
                  + Add Demo
                </button>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {editingTeacher.courseDemos.map((demo, idx) => (
                  <div
                    key={demo.id}
                    className="rounded-lg border border-[var(--border)] bg-white p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={demo.title}
                        onChange={(e) => {
                          const next = [...editingTeacher.courseDemos];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setEditingTeacher({ ...editingTeacher, courseDemos: next });
                        }}
                        placeholder="Demo title"
                        className="flex-1 px-2.5 py-1 text-xs rounded border border-[var(--input)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTeacher({
                            ...editingTeacher,
                            courseDemos: editingTeacher.courseDemos.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-xs text-red-700 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={demo.courseTitle}
                        onChange={(e) => {
                          const next = [...editingTeacher.courseDemos];
                          next[idx] = { ...next[idx], courseTitle: e.target.value };
                          setEditingTeacher({ ...editingTeacher, courseDemos: next });
                        }}
                        placeholder="Course name"
                        className="px-2.5 py-1 text-xs rounded border border-[var(--input)]"
                      />
                      <select
                        value={demo.mediaType}
                        onChange={(e) => {
                          const next = [...editingTeacher.courseDemos];
                          next[idx] = {
                            ...next[idx],
                            mediaType: e.target.value as FeaturedTeacherDemoVideo['mediaType'],
                          };
                          setEditingTeacher({ ...editingTeacher, courseDemos: next });
                        }}
                        className="px-2.5 py-1 text-xs rounded border border-[var(--input)]"
                      >
                        <option value="sample">Sample Modal Card</option>
                        <option value="youtube">YouTube URL</option>
                        <option value="video">MP4 Video URL</option>
                        <option value="audio">Audio URL</option>
                      </select>
                    </div>
                    <input
                      type="url"
                      value={demo.mediaUrl}
                      onChange={(e) => {
                        const next = [...editingTeacher.courseDemos];
                        next[idx] = { ...next[idx], mediaUrl: e.target.value };
                        setEditingTeacher({ ...editingTeacher, courseDemos: next });
                      }}
                      placeholder="https://... (plays inside profile popup)"
                      className="w-full px-2.5 py-1 text-xs rounded border border-[var(--input)]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 6. Instructor Timezone & Weekly Trial Slots */}
          <div className="rounded-xl border border-[var(--border)] bg-white p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E]">
                  <Clock className="w-4 h-4 text-[#C28E2B]" aria-hidden="true" />
                  <span>Instructor Timezone &amp; Weekly Trial Slots</span>
                </p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Visitors automatically see these slots converted into their local USA, UK, Canada, Singapore, Australia, or Europe clock.
                </p>
              </div>
              <select
                value={editingTeacher.timezone}
                onChange={(e) =>
                  setEditingTeacher({ ...editingTeacher, timezone: e.target.value })
                }
                className="px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-[var(--input)] bg-[#FAF7EF]"
              >
                {!INSTRUCTOR_TZ_OPTIONS.includes(editingTeacher.timezone) && (
                  <option value={editingTeacher.timezone}>{editingTeacher.timezone}</option>
                )}
                {INSTRUCTOR_TZ_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {WEEK_DAYS.map((day) => {
                const activeDaySlots = editingTeacher.availableSlotsByDay[day] || [];
                return (
                  <div key={day} className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className="w-12 text-xs font-bold text-[#0F241E] shrink-0">{day}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {HOURLY_SLOTS.map((slot) => {
                        const selected = activeDaySlots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => toggleSlotDayHour(day, slot)}
                            className={`px-2 py-1 text-[11px] font-semibold rounded-md border cursor-pointer tabular-nums ${
                              selected
                                ? 'bg-[#0B3B2E] text-white border-[#0B3B2E]'
                                : 'bg-[#FAF7EF] text-[#5A7068] border-[#E6DFD0] hover:border-[#C28E2B]'
                            }`}
                          >
                            {formatShortTime24(slot)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7. Verified Student / Parent Reviews */}
          <div className="rounded-xl border border-[var(--border)] bg-[#FAF7EF] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E]">
                <Star className="w-4 h-4 text-[#C28E2B] fill-[#C28E2B]" aria-hidden="true" />
                <span>Verified Family Reviews ({editingTeacher.reviews.length})</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  const nextRev: FeaturedTeacherReview = {
                    id: `rev-${Date.now().toString(36)}`,
                    authorName: 'Parent Name',
                    location: 'London, UK',
                    rating: 5,
                    courseTitle: 'Quran Reading & Tajweed',
                    quote: '',
                    verifiedDate: 'Recent Family',
                  };
                  setEditingTeacher({
                    ...editingTeacher,
                    reviews: [...editingTeacher.reviews, nextRev],
                  });
                }}
                className="text-xs font-bold text-[#0B3B2E] hover:underline cursor-pointer"
              >
                + Add Review
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {editingTeacher.reviews.map((rev, rIdx) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-[var(--border)] bg-white p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={rev.authorName}
                      onChange={(e) => {
                        const next = [...editingTeacher.reviews];
                        next[rIdx] = { ...next[rIdx], authorName: e.target.value };
                        setEditingTeacher({ ...editingTeacher, reviews: next });
                      }}
                      placeholder="Author Name"
                      className="flex-1 px-2.5 py-1 text-xs rounded border border-[var(--input)] font-semibold"
                    />
                    <input
                      type="text"
                      value={rev.location}
                      onChange={(e) => {
                        const next = [...editingTeacher.reviews];
                        next[rIdx] = { ...next[rIdx], location: e.target.value };
                        setEditingTeacher({ ...editingTeacher, reviews: next });
                      }}
                      placeholder="City, Country"
                      className="w-32 px-2.5 py-1 text-xs rounded border border-[var(--input)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTeacher({
                          ...editingTeacher,
                          reviews: editingTeacher.reviews.filter((_, i) => i !== rIdx),
                        })
                      }
                      className="text-xs text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={rev.quote}
                    onChange={(e) => {
                      const next = [...editingTeacher.reviews];
                      next[rIdx] = { ...next[rIdx], quote: e.target.value };
                      setEditingTeacher({ ...editingTeacher, reviews: next });
                    }}
                    placeholder="Verified parent / adult learner review quote..."
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-[var(--input)]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={isSavingTeacher}
              className="px-6 py-2.5 text-sm font-bold text-white bg-[#0B3B2E] hover:bg-[#082B21] disabled:opacity-60 rounded-xl cursor-pointer"
            >
              {isSavingTeacher ? 'Saving Profile...' : 'Save & Publish Instructor Profile'}
            </button>
            <button
              type="button"
              onClick={() => setEditingTeacher(null)}
              className="px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] border border-[var(--border)] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* SYNC & CONVERT TO PEOPLE DIRECTORY MODAL */}
      {convertModalLead && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Sync Trial Lead to People Directory"
        >
          <form
            onSubmit={handleConfirmConvertLead}
            className="w-full max-w-lg my-auto rounded-3xl border border-[#C28E2B] bg-white p-5 sm:p-7 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218]">
                  One-Click Academy Onboarding
                </p>
                <h3 className="text-lg font-bold text-[#0F241E]">
                  Confirm &amp; Sync {convertModalLead.studentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConvertModalLead(null)}
                className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:bg-[#FAF7EF] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FAF7EF] border border-[#E6DFD0] p-3.5 text-xs space-y-1 text-[#2D473F]">
              <p>
                <strong>Creates:</strong> Student Portal Account + Permanent Virtual Classroom Link + Initial 1-on-1 Class Schedule.
              </p>
              <p>
                <strong>Hourly Billing Setup:</strong>{' '}
                {formatSimplePrice(convertModalLead.hourlyRateQuoted, convertModalLead.currencyCode)}/hr ·{' '}
                {convertModalLead.weeklyHours} hrs/week ({convertModalLead.selectedTimeSlotStudent}{' '}
                {convertModalLead.studentTimezone})
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Course Assignment</label>
                <select
                  value={convertCourseTitle}
                  onChange={(e) => setConvertCourseTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                >
                  {COURSES.map((c) => (
                    <option key={c.id} value={c.title}>
                      {c.title}
                    </option>
                  ))}
                  <option value="1-on-1 Hourly Mentorship">1-on-1 Hourly Mentorship</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Assigned Portal Teacher Account
                </label>
                <select
                  value={convertTeacherId}
                  onChange={(e) => setConvertTeacherId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                >
                  <option value="">Auto-Match by Instructor Name</option>
                  {teachersList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Portal Password (Optional — auto-generates if blank)
                </label>
                <input
                  type="text"
                  value={convertPassword}
                  onChange={(e) => setConvertPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate e.g. Alfurqan@4821"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConvertModalLead(null)}
                className="px-4 py-2 text-xs sm:text-sm font-semibold border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={convertingLeadId === convertModalLead.id}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#0B3B2E] hover:bg-[#082B21] disabled:opacity-60 rounded-xl cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-[#F5D68E]" aria-hidden="true" />
                <span>
                  {convertingLeadId === convertModalLead.id
                    ? 'Syncing Account...'
                    : 'Confirm & Add to Directory'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
