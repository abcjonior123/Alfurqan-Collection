import type { CustomSitePage } from '../server/store';
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import type {
  IntegrationSettings,
  TuitionSettings,
} from './components/AdminPortalPage';
import ComingSoonOverlay, { readDevPreviewFlag } from './components/ComingSoonOverlay';
import CurriculumSection from './components/CurriculumSection';
import Footer from './components/Footer';
import Header, { type PageRoute } from './components/Header';
import HeroSection from './components/HeroSection';
import HowItWorksAndClassroom from './components/HowItWorksAndClassroom';
import LearningAppHomeSection from './components/LearningAppHomeSection';
import type { PortalRole } from './components/PortalPage';
import {
  FloatingScrollTopButton,
  SmartBackBar,
} from './components/SmartNavigationControls';
import TestimonialsAndFaqSection from './components/TestimonialsAndFaqSection';
import TuitionSection from './components/TuitionSection';
import TutorsAndTrustSection from './components/TutorsAndTrustSection';
import FeaturedTeachersSection from './components/FeaturedTeachersSection';

import PWAInstallPrompt from './components/PWAInstallPrompt';
import { usePWAInstall } from './hooks/usePWAInstall';

function isDynamicImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Loading chunk .* failed/i.test(msg) ||
    /ChunkLoadError/i.test(msg)
  );
}

function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  chunkKey: string
) {
  return lazy(async () => {
    const delays = [300, 750];
    let lastError: unknown;
    for (let attempt = 0; attempt <= delays.length; attempt += 1) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.removeItem(`afq_lazy_reload_${chunkKey}`);
          } catch {
            // Ignore storage restrictions
          }
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === delays.length) {
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
      }
    }

    if (typeof window !== 'undefined' && isDynamicImportError(lastError)) {
      try {
        const storageKey = `afq_lazy_reload_${chunkKey}`;
        const prevTs = Number(window.sessionStorage.getItem(storageKey) || '0');
        const now = Date.now();
        if (!prevTs || now - prevTs > 15_000) {
          window.sessionStorage.setItem(storageKey, String(now));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Ignore storage restrictions and fall through to ErrorBoundary
      }
    }

    throw lastError;
  });
}

class RouteErrorBoundary extends Component<
  { children: ReactNode; onReturnHome: () => void },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode; onReturnHome: () => void }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unable to load this page module.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled cleanly via fallback recovery card
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
          <div className="bg-white rounded-3xl border border-[#C28E2B]/40 p-6 sm:p-10 text-center space-y-4 shadow-sm">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F241E]">
              Page Update Needed
            </h2>
            <p className="text-sm text-[#4A6B62] leading-relaxed">
              This section was updated while your session was open or experienced a temporary connection drop. Reload to fetch the latest version.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white text-sm font-semibold cursor-pointer"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  this.props.onReturnHome();
                }}
                className="px-5 py-2.5 rounded-xl border border-[#C28E2B] text-[#0F241E] hover:bg-[#FAF7F2] text-sm font-semibold cursor-pointer"
              >
                Return to Homepage
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

const AboutPage = lazyWithRetry(
  () => import('./components/StaticPages').then((m) => ({ default: m.AboutPage })),
  'about'
);
const ContactPage = lazyWithRetry(
  () => import('./components/StaticPages').then((m) => ({ default: m.ContactPage })),
  'contact'
);
const CookiePolicyPage = lazyWithRetry(
  () => import('./components/StaticPages').then((m) => ({ default: m.CookiePolicyPage })),
  'cookies'
);
const DisclaimerPage = lazyWithRetry(
  () => import('./components/StaticPages').then((m) => ({ default: m.DisclaimerPage })),
  'disclaimer'
);
const PrivacyPolicyPage = lazyWithRetry(
  () => import('./components/StaticPages').then((m) => ({ default: m.PrivacyPolicyPage })),
  'privacy'
);
const TermsPage = lazyWithRetry(
  () => import('./components/StaticPages').then((m) => ({ default: m.TermsPage })),
  'terms'
);

const AdminPortalPage = lazyWithRetry(() => import('./components/AdminPortalPage'), 'admin');
const BlogPage = lazyWithRetry(() => import('./components/BlogPage'), 'blog');
const CourseDetailPage = lazyWithRetry(() => import('./components/CourseDetailPage'), 'course');
const EbooksPage = lazyWithRetry(() => import('./components/EbooksPage'), 'ebooks');
const FreeTrialBookingSection = lazyWithRetry(
  () => import('./components/FreeTrialBookingSection'),
  'book-trial'
);
const InstructorProfilePage = lazyWithRetry(
  () => import('./components/InstructorProfilePage'),
  'tutor'
);
const InteractiveCoursesPage = lazyWithRetry(
  () => import('./components/InteractiveCoursesPage'),
  'interactive'
);
const LiveCoursesPage = lazyWithRetry(() => import('./components/LiveCoursesPage'), 'live-courses');
const PortalPage = lazyWithRetry(() => import('./components/PortalPage'), 'portal');
const SelfPacedCoursesPage = lazyWithRetry(
  () => import('./components/SelfPacedCoursesPage'),
  'self-paced'
);
const StaffPortalPage = lazyWithRetry(() => import('./components/StaffPortalPage'), 'staff');
const VideosPage = lazyWithRetry(() => import('./components/VideosPage'), 'videos');
const VirtualClassroomStudio = lazyWithRetry(
  () => import('./components/VirtualClassroomStudio'),
  'classroom'
);
const PublicInvoicePage = lazyWithRetry(() => import('./components/PublicInvoicePage'), 'invoice');
import {
  COURSES,
  REGION_SCHEDULES,
  TUITION_PLANS,
  type CurrencyCode,
  type RegionCode,
} from './data/academyData';
import {
  BLOG_ARTICLES,
  DEFAULT_BLOG_CATEGORIES,
  type BlogArticle,
  type BlogCategoryOption,
} from './data/blogData';
import {
  SEED_EBOOKS,
  SEED_SELF_PACED_COURSES,
  SEED_VIDEOS,
  type AcademyVideo,
  type EbookItem,
  type SelfPacedCourse,
} from './data/catalogData';
import {
  SEED_FEATURED_TEACHERS,
  type FeaturedTeacherProfile,
} from './data/featuredTeachersData';
import type {
  AppSubscriptionPlan,
  InteractiveCourse,
} from './data/interactiveCoursesData';
import {
  DEFAULT_APP_SUBSCRIPTION_PLANS,
  SEED_INTERACTIVE_COURSE_PREVIEWS,
} from './data/interactiveCoursePreviews';
import { WORLD_CURRENCIES } from './data/worldCurrencies';
import {
  inferCurrencyFromCountryCode,
  inferCurrencyFromTimezone,
  readManualCurrencyOverride,
  saveManualCurrencyOverride,
} from './utils/currencyEngine';

type ConsentState = 'pending' | 'all' | 'essential';

function readCookieConsent(): ConsentState {
  if (typeof document === 'undefined') return 'pending';
  const match = document.cookie.match(/(?:^|; )afq_cookie_consent=([^;]+)/);
  if (!match) return 'pending';
  const val = decodeURIComponent(match[1]);
  if (val === 'all' || val === 'essential') return val;
  return 'pending';
}

function saveCookieConsent(choice: 'all' | 'essential') {
  document.cookie = `afq_cookie_consent=${choice}; path=/; max-age=15552000; SameSite=Lax`;
}

function parseHashRoute(hash: string): PageRoute | null {
  if (hash === '#admin') return { type: 'admin' };
  if (hash === '#portal') return { type: 'portal' };
  if (hash === '#manager') return { type: 'manager' };
  if (hash === '#coordinator') return { type: 'coordinator' };
  if (hash === '#accountant') return { type: 'accountant' };
  if (hash === '#book-trial') return { type: 'book-trial' };
  if (hash === '#live-courses') return { type: 'live-courses' };
  if (hash === '#videos') return { type: 'videos' };
  if (hash === '#ebooks') return { type: 'ebooks' };
  if (hash === '#self-paced') return { type: 'self-paced' };
  if (hash.startsWith('#self-paced/')) {
    return { type: 'self-paced', courseId: hash.slice('#self-paced/'.length) };
  }
  if (hash === '#interactive' || hash === '#learning-app') return { type: 'interactive' };
  if (hash.startsWith('#interactive/')) {
    return { type: 'interactive', courseId: hash.slice('#interactive/'.length) };
  }
  if (hash === '#classroom') return { type: 'classroom' };
  if (hash.startsWith('#classroom/')) {
    return {
      type: 'classroom',
      roomCode: decodeURIComponent(hash.slice('#classroom/'.length)),
    };
  }
  if (hash.startsWith('#invoice/')) {
    return {
      type: 'invoice',
      invoiceId: decodeURIComponent(hash.slice('#invoice/'.length)),
    };
  }
  if (hash.startsWith('#page/')) {
    return { type: 'custom-page', slug: decodeURIComponent(hash.slice('#page/'.length)) };
  }
  if (hash.startsWith('#tutor/')) {
    return { type: 'tutor', slug: decodeURIComponent(hash.slice('#tutor/'.length)) };
  }
  if (hash.startsWith('#course/')) {
    return { type: 'course', courseId: decodeURIComponent(hash.slice('#course/'.length)) };
  }
  if (hash === '#blog') return { type: 'blog' };
  if (hash.startsWith('#blog/')) {
    return { type: 'blog', articleId: decodeURIComponent(hash.slice('#blog/'.length)) };
  }
  if (hash === '#about') return { type: 'about' };
  if (hash === '#contact') return { type: 'contact' };
  if (hash === '#privacy') return { type: 'privacy' };
  if (hash === '#cookies') return { type: 'cookies' };
  if (hash === '#terms') return { type: 'terms' };
  if (hash === '#disclaimer') return { type: 'disclaimer' };
  return null;
}

function buildUrlForRoute(nextRoute: PageRoute, sectionId?: string): string {
  if (nextRoute.type === 'admin') return '#admin';
  if (nextRoute.type === 'portal') return '#portal';
  if (nextRoute.type === 'manager') return '#manager';
  if (nextRoute.type === 'coordinator') return '#coordinator';
  if (nextRoute.type === 'accountant') return '#accountant';
  if (nextRoute.type === 'book-trial') return '#book-trial';
  if (nextRoute.type === 'live-courses') return '#live-courses';
  if (nextRoute.type === 'videos') return '#videos';
  if (nextRoute.type === 'ebooks') return '#ebooks';
  if (nextRoute.type === 'about') return '#about';
  if (nextRoute.type === 'contact') return '#contact';
  if (nextRoute.type === 'privacy') return '#privacy';
  if (nextRoute.type === 'cookies') return '#cookies';
  if (nextRoute.type === 'terms') return '#terms';
  if (nextRoute.type === 'disclaimer') return '#disclaimer';
  if (nextRoute.type === 'blog') {
    return nextRoute.articleId ? `#blog/${encodeURIComponent(nextRoute.articleId)}` : '#blog';
  }
  if (nextRoute.type === 'course') {
    return `#course/${encodeURIComponent(nextRoute.courseId)}`;
  }
  if (nextRoute.type === 'self-paced') {
    return nextRoute.courseId ? `#self-paced/${nextRoute.courseId}` : '#self-paced';
  }
  if (nextRoute.type === 'interactive') {
    return nextRoute.courseId ? `#interactive/${nextRoute.courseId}` : '#interactive';
  }
  if (nextRoute.type === 'classroom') {
    return nextRoute.roomCode
      ? `#classroom/${encodeURIComponent(nextRoute.roomCode)}`
      : '#classroom';
  }
  if (nextRoute.type === 'invoice') {
    return `#invoice/${encodeURIComponent(nextRoute.invoiceId)}`;
  }
  if (nextRoute.type === 'custom-page') {
    return `#page/${encodeURIComponent(nextRoute.slug)}`;
  }
  if (nextRoute.type === 'tutor') {
    return `#tutor/${encodeURIComponent(nextRoute.slug)}`;
  }
  if (nextRoute.type === 'home' && sectionId && sectionId !== 'top') {
    return `#${sectionId}`;
  }
  if (typeof window !== 'undefined') {
    return window.location.pathname + window.location.search;
  }
  return '/';
}

function parseInitialRoute(): PageRoute {
  if (typeof window === 'undefined') return { type: 'home' };
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  if (pathname.startsWith('/virtual-class/')) {
    const code = decodeURIComponent(pathname.slice('/virtual-class/'.length));
    if (code) return { type: 'classroom', roomCode: code };
  }
  if (pathname === '/learning-app' || pathname === '/interactive') {
    return { type: 'interactive' };
  }
  if (pathname.startsWith('/learning-app/')) {
    return {
      type: 'interactive',
      courseId: decodeURIComponent(pathname.slice('/learning-app/'.length)),
    };
  }
  if (pathname.startsWith('/interactive/')) {
    return {
      type: 'interactive',
      courseId: decodeURIComponent(pathname.slice('/interactive/'.length)),
    };
  }
  if (pathname === '/self-paced' || pathname === '/recorded-courses') {
    return { type: 'self-paced' };
  }
  if (pathname.startsWith('/self-paced/')) {
    return {
      type: 'self-paced',
      courseId: decodeURIComponent(pathname.slice('/self-paced/'.length)),
    };
  }
  if (pathname.startsWith('/recorded-courses/')) {
    return {
      type: 'self-paced',
      courseId: decodeURIComponent(pathname.slice('/recorded-courses/'.length)),
    };
  }
  if (pathname === '/live-courses') return { type: 'live-courses' };
  if (pathname.startsWith('/course/')) {
    const courseId = decodeURIComponent(pathname.slice('/course/'.length));
    if (courseId) return { type: 'course', courseId };
  }
  if (pathname === '/videos') return { type: 'videos' };
  if (pathname === '/ebooks') return { type: 'ebooks' };
  if (pathname === '/blog') return { type: 'blog' };
  if (pathname.startsWith('/blog/')) {
    const articleId = decodeURIComponent(pathname.slice('/blog/'.length));
    if (articleId) return { type: 'blog', articleId };
  }
  if (pathname === '/about') return { type: 'about' };
  if (pathname === '/contact') return { type: 'contact' };
  if (pathname === '/privacy') return { type: 'privacy' };
  if (pathname === '/cookies') return { type: 'cookies' };
  if (pathname === '/terms') return { type: 'terms' };
  if (pathname === '/disclaimer') return { type: 'disclaimer' };
  if (pathname === '/book-trial') return { type: 'book-trial' };
  if (pathname.startsWith('/page/')) {
    const slug = decodeURIComponent(pathname.slice('/page/'.length));
    if (slug) return { type: 'custom-page', slug };
  }
  if (pathname.startsWith('/tutor/')) {
    const slug = decodeURIComponent(pathname.slice('/tutor/'.length));
    if (slug) return { type: 'tutor', slug };
  }
  if (pathname === '/admin') return { type: 'admin' };
  if (pathname === '/portal') return { type: 'portal' };
  if (pathname === '/manager') return { type: 'manager' };
  if (pathname === '/coordinator') return { type: 'coordinator' };
  if (pathname === '/accountant') return { type: 'accountant' };

  const params = new URLSearchParams(window.location.search);
  const qInv = params.get('invoice');
  if (qInv) return { type: 'invoice', invoiceId: qInv };
  const qRoom = params.get('classroom') || params.get('room');
  if (qRoom) return { type: 'classroom', roomCode: qRoom };
  return parseHashRoute(window.location.hash) || { type: 'home' };
}

export default function App() {
  const { isInstalled: isStandaloneApp } = usePWAInstall();
  const [route, setRoute] = useState<PageRoute>(() => parseInitialRoute());
  const [selectedRegion, setSelectedRegion] = useState<RegionCode>('USA');
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    const saved = readManualCurrencyOverride();
    return saved || 'USD';
  });
  const [isManualCurrencyOverride, setIsManualCurrencyOverride] = useState<boolean>(() =>
    Boolean(readManualCurrencyOverride())
  );
  const [detectedCountryName, setDetectedCountryName] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('quran-reading');
  const [preferredTutorGender, setPreferredTutorGender] = useState<'any' | 'male' | 'female'>('any');
  const [selectedPlanSummary, setSelectedPlanSummary] = useState<string>('');

  const [featuredTeachers, setFeaturedTeachers] = useState<FeaturedTeacherProfile[]>(
    SEED_FEATURED_TEACHERS
  );
  const [liveBlogCategories, setLiveBlogCategories] = useState<BlogCategoryOption[]>(
    DEFAULT_BLOG_CATEGORIES
  );
  const [liveBlogArticles, setLiveBlogArticles] = useState<BlogArticle[]>(BLOG_ARTICLES);
  const [liveSelfPacedCourses, setLiveSelfPacedCourses] =
    useState<SelfPacedCourse[]>(SEED_SELF_PACED_COURSES);
  const [liveEbooks, setLiveEbooks] = useState<EbookItem[]>(SEED_EBOOKS);
  const [liveVideos, setLiveVideos] = useState<AcademyVideo[]>(SEED_VIDEOS);
  const [liveInteractiveCourses, setLiveInteractiveCourses] = useState<InteractiveCourse[]>(
    SEED_INTERACTIVE_COURSE_PREVIEWS
  );
  const [liveAppSubscriptionPlans, setLiveAppSubscriptionPlans] = useState<
    AppSubscriptionPlan[]
  >(DEFAULT_APP_SUBSCRIPTION_PLANS);
  const [hiddenPages, setHiddenPages] = useState<string[]>([]);
  const [comingSoonPages, setComingSoonPages] = useState<string[]>([]);
  const [customPages, setCustomPages] = useState<CustomSitePage[]>([]);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [devPreviewEnabled, setDevPreviewEnabled] = useState<boolean>(() => readDevPreviewFlag());
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [isPortalAuthenticated, setIsPortalAuthenticated] = useState(false);
  const [portalImpersonation, setPortalImpersonation] = useState<{
    token: string;
    userName: string;
    role: PortalRole;
  } | null>(null);
  const [liveTuitionSettings, setLiveTuitionSettings] = useState<TuitionSettings>({
    familyDiscountPercent: 10,
    plans: TUITION_PLANS,
  });
  const [liveIntegrations, setLiveIntegrations] = useState<IntegrationSettings>({
    ga4MeasurementId: '',
    adsensePublisherId: '',
    googleSiteVerification: '',
    paypalClientId: '',
    paypalBusinessEmail: '',
    paypalMeHandle: '',
    paypalSandbox: true,
  });
  const [cookieConsent, setCookieConsent] = useState<ConsentState>(() =>
    readCookieConsent()
  );

  const refreshPublicContent = useCallback(async () => {
    try {
      const res = await fetch('/api/public/content');
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        featuredTeachers?: FeaturedTeacherProfile[];
        blogCategories?: BlogCategoryOption[];
        blogArticles?: BlogArticle[];
        selfPacedCourses?: SelfPacedCourse[];
        ebooks?: EbookItem[];
        videos?: AcademyVideo[];
        interactiveCourses?: InteractiveCourse[];
        appSubscriptionPlans?: AppSubscriptionPlan[];
        tuitionSettings?: TuitionSettings;
        integrations?: IntegrationSettings;
        hiddenPages?: string[];
        comingSoonPages?: string[];
        customPages?: CustomSitePage[];
      };
      if (data.ok) {
        if (Array.isArray(data.featuredTeachers) && data.featuredTeachers.length > 0) {
          setFeaturedTeachers(data.featuredTeachers);
        }
        if (Array.isArray(data.blogCategories) && data.blogCategories.length > 0) {
          setLiveBlogCategories(data.blogCategories);
        }
        if (Array.isArray(data.blogArticles) && data.blogArticles.length > 0) {
          setLiveBlogArticles(data.blogArticles);
        }
        if (Array.isArray(data.selfPacedCourses) && data.selfPacedCourses.length > 0) {
          setLiveSelfPacedCourses(data.selfPacedCourses);
        }
        if (Array.isArray(data.ebooks) && data.ebooks.length > 0) {
          setLiveEbooks(data.ebooks);
        }
        if (Array.isArray(data.videos) && data.videos.length > 0) {
          setLiveVideos(data.videos);
        }
        if (Array.isArray(data.interactiveCourses) && data.interactiveCourses.length > 0) {
          setLiveInteractiveCourses(data.interactiveCourses);
        }
        if (Array.isArray(data.appSubscriptionPlans) && data.appSubscriptionPlans.length > 0) {
          setLiveAppSubscriptionPlans(data.appSubscriptionPlans);
        }
        if (Array.isArray(data.hiddenPages)) {
          setHiddenPages(data.hiddenPages);
        }
        if (Array.isArray(data.comingSoonPages)) {
          setComingSoonPages(data.comingSoonPages);
        }
        if (Array.isArray(data.customPages)) {
          setCustomPages(data.customPages);
        }
        if (data.tuitionSettings && Array.isArray(data.tuitionSettings.plans)) {
          setLiveTuitionSettings(data.tuitionSettings);
        }
        if (data.integrations) {
          setLiveIntegrations({
            ga4MeasurementId: data.integrations.ga4MeasurementId || '',
            adsensePublisherId: data.integrations.adsensePublisherId || '',
            googleSiteVerification: data.integrations.googleSiteVerification || '',
            paypalClientId: data.integrations.paypalClientId || '',
            paypalBusinessEmail: data.integrations.paypalBusinessEmail || '',
            paypalMeHandle: data.integrations.paypalMeHandle || '',
            paypalSandbox: data.integrations.paypalSandbox ?? true,
          });
        }
      }
    } catch {
      // Fall back to static defaults seamlessly
    }
  }, []);

  useEffect(() => {
    refreshPublicContent();
  }, [refreshPublicContent]);

  // Automatic visitor IP + browser timezone currency detection (respecting manual selector override)
  useEffect(() => {
    let active = true;
    const browserTz =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '';

    const resolveRegionName = (cc?: string): string => {
      if (!cc) return '';
      try {
        if (typeof Intl !== 'undefined' && 'DisplayNames' in Intl) {
          const dn = new Intl.DisplayNames(['en'], { type: 'region' });
          return dn.of(cc.toUpperCase()) || cc.toUpperCase();
        }
      } catch {
        // Ignore DisplayNames fallback
      }
      return cc.toUpperCase();
    };

    const detectCurrency = async () => {
      try {
        const res = await fetch('/api/geo');
        if (res.ok && active) {
          const geo = (await res.json()) as {
            countryCode?: string;
            timezone?: string;
            currencyCode?: string;
          };
          if (geo.countryCode) {
            setDetectedCountryName(resolveRegionName(geo.countryCode));
          }
          if (!readManualCurrencyOverride()) {
            const candidate =
              geo.currencyCode ||
              inferCurrencyFromCountryCode(geo.countryCode) ||
              inferCurrencyFromTimezone(geo.timezone || browserTz) ||
              'USD';
            const supported = WORLD_CURRENCIES.some((c) => c.code === candidate)
              ? candidate
              : 'USD';
            setCurrency(supported);
            return;
          }
        }
      } catch {
        // Fall through to timezone detection
      }
      if (active && !readManualCurrencyOverride()) {
        const tzCur = inferCurrencyFromTimezone(browserTz) || 'USD';
        const supported = WORLD_CURRENCIES.some((c) => c.code === tzCur) ? tzCur : 'USD';
        setCurrency(supported);
      }
    };

    detectCurrency();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed) setRoute(parsed);
    };
    const syncPreviewFlag = () => {
      setDevPreviewEnabled(readDevPreviewFlag());
    };
    const onSwMessage = (ev: MessageEvent<{ type?: string; url?: string }>) => {
      if (ev.data?.type !== 'AFQ_PUSH_NAVIGATE' || typeof ev.data.url !== 'string') return;
      const rawUrl = ev.data.url;
      const hashIdx = rawUrl.indexOf('#');
      if (hashIdx >= 0) {
        const hashPart = rawUrl.slice(hashIdx);
        const parsed = parseHashRoute(hashPart);
        if (parsed) {
          try {
            window.history.pushState({ route: parsed, scrollY: 0 }, '', hashPart);
          } catch {
            window.location.hash = hashPart;
          }
          setRoute(parsed);
          return;
        }
      }
      window.location.href = rawUrl;
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('storage', syncPreviewFlag);
    window.addEventListener('alfurqan:preview-flag-changed', syncPreviewFlag);
    navigator.serviceWorker?.addEventListener('message', onSwMessage);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('storage', syncPreviewFlag);
      window.removeEventListener('alfurqan:preview-flag-changed', syncPreviewFlag);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, []);

  // Safely mount Google Search Console verification, GA4, and Google AdSense using strictly regex-validated IDs
  useEffect(() => {
    const verificationToken = liveIntegrations.googleSiteVerification.trim();
    if (verificationToken && /^[a-zA-Z0-9_-]{10,120}$/.test(verificationToken)) {
      let meta = document.querySelector(
        'meta[name="google-site-verification"]'
      ) as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'google-site-verification';
        document.head.appendChild(meta);
      }
      meta.content = verificationToken;
    }

    // Load GA4 & AdSense when user consents (or avoids non-essential tracking if declined)
    if (cookieConsent !== 'all') return;

    const gaId = liveIntegrations.ga4MeasurementId.trim();
    if (gaId && /^(G-[A-Z0-9]{6,16}|AW-[0-9]{6,14})$/.test(gaId)) {
      const existingGa = document.getElementById('afq-ga4-script');
      if (!existingGa) {
        const gaScript = document.createElement('script');
        gaScript.id = 'afq-ga4-script';
        gaScript.async = true;
        gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
        document.head.appendChild(gaScript);

        const win = window as unknown as {
          dataLayer?: unknown[];
          gtag?: (...args: unknown[]) => void;
        };
        win.dataLayer = win.dataLayer || [];
        win.gtag = function gtag(...args: unknown[]) {
          win.dataLayer?.push(args);
        };
        win.gtag('js', new Date());
        win.gtag('config', gaId);
      }
    }

    const pubId = liveIntegrations.adsensePublisherId.trim();
    if (pubId && /^ca-pub-[0-9]{10,20}$/.test(pubId)) {
      const existingAds = document.getElementById('afq-adsense-script');
      if (!existingAds) {
        const adScript = document.createElement('script');
        adScript.id = 'afq-adsense-script';
        adScript.async = true;
        adScript.crossOrigin = 'anonymous';
        adScript.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
          pubId
        )}`;
        document.head.appendChild(adScript);
      }
    }
  }, [liveIntegrations, cookieConsent]);

  // Dynamic SEO <title> and <meta name="description"> sync per active page
  useEffect(() => {
    let title = 'Alfurqan Academy – Live 1-on-1 Online Quran Classes';
    let description =
      'Learn Quran Reading with Tajweed, Hifz, Understand Quran, Islamic Studies, Arabic Grammar & Spoken Arabic 1-on-1 online. Plans from $35/mo. Book 2 free trials.';

    if (route.type === 'live-courses') {
      title = 'Live 1-on-1 Quran, Tajweed, Arabic & Islamic Courses | Alfurqan Academy';
      description =
        'Browse all 9 live 1-on-1 courses with certified male & female teachers—Quran Reading, Tajweed, Hifz, Arabic Grammar, Spoken Arabic & Short Courses.';
    } else if (route.type === 'course') {
      const course = COURSES.find((c) => c.id === route.courseId);
      if (course) {
        title = course.seoTitle.replace(/Al-Furqan/gi, 'Alfurqan');
        description = course.seoDescription.replace(/Al-Furqan/gi, 'Alfurqan');
      }
    } else if (route.type === 'self-paced') {
      title = 'Self-Paced Recorded Quran & Arabic Courses | Alfurqan Academy';
      description =
        'Enroll in pre-recorded Qaida, Tajweed, Iqra Books 1–6, Arabic Grammar & Spoken Arabic courses and learn inside our student course player.';
    } else if (route.type === 'videos') {
      title = 'Video Library – Quran, Tajweed & Arabic Lessons | Alfurqan Academy';
      description =
        'Watch curated Tajweed, Noorani Qaida, Quran recitation, and Arabic lessons from Alfurqan Academy.';
    } else if (route.type === 'ebooks') {
      title = 'Digital Ebooks Store – Qaida, Tajweed & Arabic PDFs | Alfurqan Academy';
      description =
        'Purchase printable Quranic & Arabic study workbooks, Tajweed guides, and free starter PDFs at Alfurqan Academy.';
    } else if (route.type === 'interactive') {
      const intCourse = route.courseId
        ? liveInteractiveCourses.find(
            (c) => c.id === route.courseId || c.slug === route.courseId
          )
        : undefined;
      if (intCourse) {
        title = `${intCourse.title} Roadmap | Alfurqan Learning App`;
        description = intCourse.summary;
      } else {
        title = 'Spoken Arabic 200-Level Interactive Learning App | Alfurqan Academy';
        description =
          'Learn Spoken Arabic from beginner to fluent across 200 interactive levels with illustrated pages, age-matched native Arabic voices, Al-Noor Family dialogues, and speaking drills.';
      }
    } else if (route.type === 'blog') {
      const article = route.articleId
        ? liveBlogArticles.find((a) => a.id === route.articleId || a.slug === route.articleId)
        : undefined;
      if (article) {
        title = article.seoTitle?.trim() || `${article.title} | Alfurqan Academy Blog`;
        description = article.seoDescription;
      } else {
        title = 'Islamic & Quranic Learning Blog | Alfurqan Academy';
        description =
          'Read guides on Islamic Jurisprudence (Fiqh), Noorani Qaida timelines, Tajweed rules for Salah, Hifz alongside school, and Quranic Arabic roots.';
      }
    } else if (route.type === 'about') {
      title = 'About Us & Founder Muhammad Usman | Alfurqan Academy';
      description =
        'Founded in April 2016 by Muhammad Usman, Alfurqan Academy provides affordable 1-on-1 online Quran, Tajweed, Hifz, Arabic & Islamic Studies worldwide.';
    } else if (route.type === 'contact') {
      title = 'Contact Us & Student Support | Alfurqan Academy';
      description =
        'Contact Alfurqan Academy via WhatsApp or inquiry form for 2 free trial Quran classes, custom family plans, and 10% sibling discounts.';
    } else if (route.type === 'privacy') {
      title = 'Privacy Policy | Alfurqan Academy';
      description =
        'Read how Alfurqan Academy protects family privacy, complies with GDPR/CCPA/COPPA, and discloses Google Analytics & AdSense DART cookies.';
    } else if (route.type === 'cookies') {
      title = 'Cookie Policy | Alfurqan Academy';
      description =
        'Understand essential, analytics, and advertising cookies used by Alfurqan Academy and how to manage cookie preferences.';
    } else if (route.type === 'terms') {
      title = 'Terms & Conditions | Alfurqan Academy';
      description =
        'Enrollment guidelines, 2 free trial policy, monthly plans, make-up classes, and family discount terms at Alfurqan Academy.';
    } else if (route.type === 'disclaimer') {
      title = 'Disclaimer | Alfurqan Academy';
      description =
        'Educational, religious information, external link, and advertising transparency disclaimer for Alfurqan Academy.';
    } else if (route.type === 'book-trial') {
      title = 'Book 2 Free 1-on-1 Trial Classes | Alfurqan Academy';
      description =
        'Schedule 2 free live 1-on-1 online Quran, Tajweed, Hifz, or Arabic trial classes with automatic timezone matching and male or female teachers.';
    } else if (route.type === 'portal') {
      title = 'Student, Teacher & Parent Portal | Alfurqan Academy';
      description =
        'Sign in to your Alfurqan Academy Student, Teacher, or Parent portal for live 1-on-1 schedules, Tajweed progress, recorded courses, and PayPal billing.';
    } else if (route.type === 'manager') {
      title = 'Manager Operations Portal | Alfurqan Academy';
      description =
        'Alfurqan Academy Manager portal for overseeing teachers, coordinators, admissions, schedules, and student support.';
    } else if (route.type === 'coordinator') {
      title = 'Coordinator Operations Portal | Alfurqan Academy';
      description =
        'Alfurqan Academy Coordinator portal for managing trial bookings, student admissions, schedules, and parent inquiries.';
    } else if (route.type === 'accountant') {
      title = 'Accountant Finance & Payroll Portal | Alfurqan Academy';
      description =
        'Alfurqan Academy Accountant portal for tuition invoices, fee ledger receipts, teacher PKR salaries, and financial reporting.';
    } else if (route.type === 'admin') {
      title = 'Admin Management Portal | Alfurqan Academy';
      description =
        'Manage trial leads, recorded courses, ebooks, videos, blog articles, PayPal payments, and analytics settings.';
    } else if (route.type === 'classroom') {
      title = `Live Virtual Classroom${route.roomCode ? ` · ${route.roomCode}` : ''} | Alfurqan Academy`;
      description =
        'Join live 1-on-1 HD video, personalized recitation audio, multi-screen share & infinite whiteboard classroom.';
    } else if (route.type === 'custom-page') {
      const cp = customPages.find((p) => p.slug === route.slug && p.visible);
      if (cp) {
        title = `${cp.title} | Alfurqan Academy`;
        description = cp.body.slice(0, 155);
      }
    } else if (route.type === 'tutor') {
      const ft = featuredTeachers.find(
        (t) => t.slug === route.slug || t.id === route.slug
      );
      if (ft) {
        title = `${ft.name} — ${ft.title} | Alfurqan Academy`;
        description = `${ft.headline} ${ft.yearsExperience}+ years experience · ${ft.rating}/5 rating (${ft.reviewCount} reviews).`;
      }
    }

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', description);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', title);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', description);
    }
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) {
      twTitle.setAttribute('content', title);
    }
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) {
      twDesc.setAttribute('content', description);
    }

    // Keep canonical URL and og:url synchronized with the active public route
    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      const routePath =
        route.type === 'home'
          ? '/'
          : route.type === 'course'
          ? `/course/${encodeURIComponent(route.courseId)}`
          : route.type === 'tutor'
          ? `/tutor/${encodeURIComponent(route.slug)}`
          : route.type === 'blog'
          ? route.articleId
            ? `/blog/${encodeURIComponent(route.articleId)}`
            : '/blog'
          : route.type === 'interactive'
          ? route.courseId
            ? `/learning-app/${encodeURIComponent(route.courseId)}`
            : '/learning-app'
          : route.type === 'self-paced'
          ? route.courseId
            ? `/self-paced/${encodeURIComponent(route.courseId)}`
            : '/self-paced'
          : route.type === 'custom-page'
          ? `/page/${encodeURIComponent(route.slug)}`
          : route.type === 'classroom'
          ? route.roomCode
            ? `/virtual-class/${encodeURIComponent(route.roomCode)}`
            : '/#classroom'
          : route.type === 'invoice'
          ? `/#invoice/${encodeURIComponent(route.invoiceId)}`
          : `/${route.type}`;
      const canonicalHref = `${origin}${routePath}`;
      const canonicalEl = document.querySelector('link[rel="canonical"]');
      if (canonicalEl) {
        canonicalEl.setAttribute('href', canonicalHref);
      }
      const ogUrlEl = document.querySelector('meta[property="og:url"]');
      if (ogUrlEl) {
        ogUrlEl.setAttribute('content', canonicalHref);
      }
    }
  }, [route, liveBlogArticles, liveInteractiveCourses, customPages, featuredTeachers]);

  const historyStackRef = useRef<Array<{ route: PageRoute; scrollY: number }>>([]);
  const routeRef = useRef<PageRoute>(route);
  routeRef.current = route;
  const [sectionReturnState, setSectionReturnState] = useState<{
    scrollY: number;
    label: string;
  } | null>(null);

  const restoreScrollExact = useCallback((targetY: number) => {
    const safeY = Math.max(0, Math.round(targetY));
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: safeY, behavior: 'auto' });
      window.setTimeout(() => {
        window.scrollTo({ top: safeY, behavior: 'auto' });
      }, 75);
    });
  }, []);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      setSectionReturnState(null);
      const stateRoute = event.state?.route as PageRoute | undefined;
      const nextRoute = stateRoute || parseInitialRoute();
      setRoute(nextRoute);
      if (typeof event.state?.scrollY === 'number') {
        restoreScrollExact(event.state.scrollY);
      } else if (typeof event.state?.sectionId === 'string' && event.state.sectionId !== 'top') {
        const targetId = event.state.sectionId;
        window.setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [restoreScrollExact]);

  const jumpHomeSection = useCallback((targetSectionId: string, returnLabel: string) => {
    const outgoingY = typeof window !== 'undefined' ? window.scrollY : 0;
    historyStackRef.current.push({ route: { type: 'home' }, scrollY: outgoingY });
    if (historyStackRef.current.length > 40) {
      historyStackRef.current.shift();
    }
    try {
      window.history.replaceState(
        { route: { type: 'home' }, scrollY: outgoingY },
        '',
        buildUrlForRoute({ type: 'home' })
      );
      window.history.pushState(
        { route: { type: 'home' }, sectionId: targetSectionId, scrollY: 0 },
        '',
        buildUrlForRoute({ type: 'home' }, targetSectionId)
      );
    } catch {
      // Ignore restricted history frames
    }
    setSectionReturnState({ scrollY: outgoingY, label: returnLabel });
    const el = document.getElementById(targetSectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const navigateTo = (nextRoute: PageRoute, sectionId?: string) => {
    const outgoingY = typeof window !== 'undefined' ? window.scrollY : 0;
    const outgoingRoute = routeRef.current;
    setSectionReturnState(null);

    try {
      window.history.replaceState(
        { route: outgoingRoute, scrollY: outgoingY },
        '',
        buildUrlForRoute(outgoingRoute)
      );
    } catch {
      // Ignore restricted history frames
    }

    historyStackRef.current.push({ route: outgoingRoute, scrollY: outgoingY });
    if (historyStackRef.current.length > 40) {
      historyStackRef.current.shift();
    }

    const nextUrl = buildUrlForRoute(nextRoute, sectionId);
    try {
      window.history.pushState(
        { route: nextRoute, scrollY: 0, sectionId },
        '',
        nextUrl
      );
    } catch {
      // Fallback to hash update if pushState is restricted
    }

    setRoute(nextRoute);
    window.setTimeout(() => {
      if (sectionId && sectionId !== 'top') {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, 35);
  };

  const goBack = useCallback(
    (fallbackRoute: PageRoute = { type: 'home' }, fallbackSectionId?: string) => {
      setSectionReturnState(null);
      const prev = historyStackRef.current.pop();
      if (prev) {
        try {
          window.history.replaceState(
            { route: prev.route, scrollY: prev.scrollY },
            '',
            buildUrlForRoute(prev.route)
          );
        } catch {
          // Ignore restricted history frames
        }
        setRoute(prev.route);
        restoreScrollExact(prev.scrollY);
        return;
      }
      navigateTo(fallbackRoute, fallbackSectionId);
    },
    [restoreScrollExact]
  );

  const scrollToTrialForm = () => {
    navigateTo({ type: 'book-trial' }, 'top');
  };

  const handleManualCurrencyChange = (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    setIsManualCurrencyOverride(true);
    saveManualCurrencyOverride(nextCurrency);
  };

  const handleRegionChange = (region: RegionCode) => {
    setSelectedRegion(region);
    const matchingRegion = REGION_SCHEDULES.find((r) => r.code === region);
    if (matchingRegion && !isManualCurrencyOverride) {
      setCurrency(matchingRegion.currency);
    }
  };

  const handleSelectCourseForTrial = (courseId: string) => {
    setSelectedCourseId(courseId);
    scrollToTrialForm();
  };

  const handleSelectTutorGenderForTrial = (gender: 'male' | 'female') => {
    setPreferredTutorGender(gender);
    scrollToTrialForm();
  };

  const handleSelectPlanForTrial = (planName: string) => {
    setSelectedPlanSummary(planName);
    scrollToTrialForm();
  };

  const handleConsentAction = (choice: 'all' | 'essential') => {
    saveCookieConsent(choice);
    setCookieConsent(choice);
  };

  const activeCourse =
    route.type === 'course'
      ? COURSES.find((c) => c.id === route.courseId) ?? COURSES[0]
      : null;

  const isDistractionFreeApp =
    (route.type === 'interactive' && Boolean(route.courseId)) ||
    route.type === 'classroom' ||
    route.type === 'invoice';
  const isPortalRoute =
    route.type === 'portal' ||
    route.type === 'manager' ||
    route.type === 'coordinator' ||
    route.type === 'accountant' ||
    route.type === 'admin';

  useEffect(() => {
    if (!isPortalRoute) {
      setIsPortalAuthenticated(false);
    }
  }, [isPortalRoute]);

  const hideGlobalChrome =
    isDistractionFreeApp ||
    (isPortalRoute &&
      (isPortalAuthenticated || Boolean(portalImpersonation) || isStandaloneApp));

  const hasAdminPreviewAccess = Boolean(adminToken) || devPreviewEnabled;
  const isRouteHiddenByAdmin = hiddenPages.includes(route.type);
  const PAGE_DISPLAY_LABELS: Record<string, string> = {
    'live-courses': 'Live 1-on-1 Courses',
    'self-paced': 'Self-Paced Recorded Courses',
    interactive: 'Interactive Learning App',
    videos: 'Video Library',
    ebooks: 'Digital Ebooks Store',
    blog: 'Islamic Learning Blog',
    tuition: 'Tuition Plans',
    about: 'About Academy',
    contact: 'Contact & Support',
    'book-trial': 'Free Trial Booking',
  };
  const isWholeRouteComingSoon = comingSoonPages.includes(route.type);
  const comingSoonPageLabel = PAGE_DISPLAY_LABELS[route.type] || 'This Page';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      {!hideGlobalChrome && (
        <Header
          currentRoute={route}
          onNavigate={navigateTo}
          onBookTrial={scrollToTrialForm}
          hiddenPages={hiddenPages}
          customPages={customPages}
        />
      )}

      <main className="flex-1 min-w-0 w-full overflow-x-clip">
        <RouteErrorBoundary
          key={route.type}
          onReturnHome={() => navigateTo({ type: 'home' }, 'top')}
        >
        <Suspense
          fallback={
            <div className="min-h-[55vh] flex flex-col items-center justify-center gap-3 px-4 py-16 text-[#0D4D3B]">
              <div className="w-9 h-9 rounded-full border-3 border-[#C28E2B]/30 border-t-[#0D4D3B] animate-spin" />
              <p className="text-xs font-semibold tracking-wide text-[#4A6B62]">
                Loading Alfurqan Academy...
              </p>
            </div>
          }
        >
        {isRouteHiddenByAdmin ? (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
            <SmartBackBar
              label="Back to Home"
              onBack={() => navigateTo({ type: 'home' }, 'top')}
            />
            <div className="bg-white rounded-3xl border border-[#C28E2B]/40 p-8 sm:p-10 text-center space-y-4 shadow-sm">
              <h1 className="text-2xl font-bold text-[#0F241E]">
                This Page Is Currently Unavailable
              </h1>
              <p className="text-sm text-[#4A6B62]">
                An administrator has temporarily hidden this section. Please return to the homepage or book a free trial class below.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'home' }, 'top')}
                  className="px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white text-sm font-semibold cursor-pointer"
                >
                  Return to Homepage
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'book-trial' }, 'top')}
                  className="px-5 py-2.5 rounded-xl border border-[#C28E2B] text-[#0F241E] hover:bg-[#FAF7F2] text-sm font-semibold cursor-pointer"
                >
                  Book 2 Free Trials
                </button>
              </div>
            </div>
          </section>
        ) : (
          <>
            {route.type === 'home' && (
              <>
                <HeroSection onBookTrial={scrollToTrialForm} />

                <CurriculumSection
                  onSelectCourseForTrial={handleSelectCourseForTrial}
                  onViewCoursePage={(courseId) =>
                    navigateTo({ type: 'course', courseId })
                  }
                  onOpenAllLiveCourses={() => navigateTo({ type: 'live-courses' })}
                  onOpenSelfPaced={() => navigateTo({ type: 'self-paced' })}
                  selfPacedCourses={liveSelfPacedCourses}
                  onSelectSelfPacedCourse={(courseId) =>
                    navigateTo({ type: 'self-paced', courseId })
                  }
                />

                <LearningAppHomeSection
                  courses={liveInteractiveCourses}
                  onOpenLearningApp={() => navigateTo({ type: 'interactive' })}
                  onOpenCourse={(courseId) => navigateTo({ type: 'interactive', courseId })}
                />

                <HowItWorksAndClassroom
                  selectedRegion={selectedRegion}
                  onRegionChange={handleRegionChange}
                  onBookTrial={scrollToTrialForm}
                />

                <TutorsAndTrustSection
                  onSelectTutorGenderForTrial={handleSelectTutorGenderForTrial}
                  onOpenAboutPage={() => navigateTo({ type: 'about' })}
                  onBookTrialWithFounder={() =>
                    navigateTo({
                      type: 'tutor',
                      slug:
                        featuredTeachers.find((t) => t.isFounder)?.slug ||
                        'muhammad-usman',
                    })
                  }
                />

                <FeaturedTeachersSection
                  teachers={featuredTeachers}
                  currency={currency}
                  onSelectTeacher={(teacher) =>
                    navigateTo({ type: 'tutor', slug: teacher.slug })
                  }
                  onExploreMonthlyPlans={() =>
                    jumpHomeSection('tuition', 'Back to Teachers Section')
                  }
                />

                {!hiddenPages.includes('tuition') && (
                  <ComingSoonOverlay
                    active={comingSoonPages.includes('tuition')}
                    hasAdminAccess={hasAdminPreviewAccess}
                    targetType="page"
                    targetId="tuition"
                    targetLabel="Tuition Plans & Monthly Packages"
                    subtitle="Website Page Under Active Update"
                    backLabel="Continue Exploring"
                    onBack={() => navigateTo({ type: 'live-courses' })}
                    onOpenAdmin={() => navigateTo({ type: 'admin' })}
                  >
                    <TuitionSection
                      currency={currency}
                      onCurrencyChange={handleManualCurrencyChange}
                      onSelectPlanForTrial={handleSelectPlanForTrial}
                      onExploreFeaturedTeachers={() =>
                        jumpHomeSection(
                          'featured-teachers',
                          'Back to Monthly Plans'
                        )
                      }
                      detectedCountryName={detectedCountryName}
                      isManualCurrencyOverride={isManualCurrencyOverride}
                      plans={liveTuitionSettings.plans}
                      familyDiscountPercent={liveTuitionSettings.familyDiscountPercent}
                    />
                  </ComingSoonOverlay>
                )}

                <TestimonialsAndFaqSection section="testimonials" />

                {/* End-of-Homepage High-Trust Free Trial Conversion Section (Before FAQ) */}
                <section
                  aria-label="Book your 2 free trial classes"
                  className="py-14 lg:py-20 bg-[#0B3B2E] text-white border-b-4 border-[#C28E2B]"
                >
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                    <div className="max-w-2xl">
                      <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F5D68E]">
                        Start Risk-Free · No Credit Card Required
                      </p>
                      <h2
                        className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white"
                        style={{ textWrap: 'balance' }}
                      >
                        Book Your 2 Free 1-on-1 Live Trial Classes Today
                      </h2>
                      <p className="mt-3 text-sm sm:text-base text-emerald-100/90 leading-relaxed">
                        Meet your matched male or female Al-Azhar certified Quran &amp; Arabic tutor
                        in your own local timezone, evaluate our Digital Pen Tablet classroom
                        firsthand, and receive a personalized learning roadmap before choosing a plan.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={scrollToTrialForm}
                        className="px-7 py-4 text-sm sm:text-base font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl shadow-lg cursor-pointer transition-colors"
                      >
                        Book Your 2 Free Trial Classes →
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo({ type: 'live-courses' })}
                        className="px-5 py-4 text-sm font-semibold text-white border border-white/30 hover:border-[#F5D68E] rounded-xl cursor-pointer transition-colors"
                      >
                        Explore All Courses
                      </button>
                    </div>
                  </div>
                </section>

                <TestimonialsAndFaqSection section="faq" />
              </>
            )}

            {(route.type === 'book-trial' ||
              route.type === 'live-courses' ||
              route.type === 'course' ||
              route.type === 'blog' ||
              route.type === 'about' ||
              route.type === 'contact' ||
              route.type === 'privacy' ||
              route.type === 'cookies' ||
              route.type === 'terms' ||
              route.type === 'disclaimer' ||
              route.type === 'self-paced' ||
              route.type === 'interactive' ||
              route.type === 'videos' ||
              route.type === 'ebooks') && (
              <ComingSoonOverlay
                active={isWholeRouteComingSoon}
                hasAdminAccess={hasAdminPreviewAccess}
                targetType="page"
                targetId={route.type}
                targetLabel={comingSoonPageLabel}
                subtitle="Page Under Active Development"
                backLabel="Return to Homepage"
                onBack={() => navigateTo({ type: 'home' }, 'top')}
                browseLiveLabel="Explore Live 1-on-1 Courses"
                onBrowseLive={() => navigateTo({ type: 'live-courses' })}
                onOpenAdmin={() => navigateTo({ type: 'admin' })}
              >
                <>
                  {route.type === 'book-trial' && (
                    <FreeTrialBookingSection
                      isStandalonePage
                      onBackHome={() => goBack({ type: 'home' }, 'top')}
                      selectedCourseId={selectedCourseId}
                      selectedRegion={selectedRegion}
                      preferredTutorGender={preferredTutorGender}
                      selectedPlanSummary={selectedPlanSummary}
                      onRegionChange={handleRegionChange}
                      featuredTeachers={featuredTeachers}
                      currency={currency}
                      onCurrencyChange={handleManualCurrencyChange}
                      detectedCountryName={detectedCountryName}
                      isManualCurrencyOverride={isManualCurrencyOverride}
                      tuitionPlans={liveTuitionSettings.plans}
                      familyDiscountPercent={liveTuitionSettings.familyDiscountPercent}
                      onNavigate={navigateTo}
                    />
                  )}

                  {route.type === 'live-courses' && (
                    <LiveCoursesPage
                      onNavigate={navigateTo}
                      onSelectCourseForTrial={handleSelectCourseForTrial}
                    />
                  )}

                  {route.type === 'course' && activeCourse && (
                    <CourseDetailPage
                      course={activeCourse}
                      onNavigate={navigateTo}
                      onBookTrialForCourse={handleSelectCourseForTrial}
                      featuredTeachers={featuredTeachers}
                      currency={currency}
                      onCurrencyChange={(next) =>
                        handleManualCurrencyChange(next as CurrencyCode)
                      }
                      detectedCountryName={detectedCountryName}
                      isManualCurrencyOverride={isManualCurrencyOverride}
                      tuitionPlans={liveTuitionSettings.plans}
                      familyDiscountPercent={liveTuitionSettings.familyDiscountPercent}
                      onSelectPlanForTrial={handleSelectPlanForTrial}
                      onGoBack={() => goBack({ type: 'live-courses' })}
                    />
                  )}

                  {route.type === 'blog' && (
                    <BlogPage
                      initialArticleId={route.articleId}
                      articles={liveBlogArticles}
                      blogCategories={liveBlogCategories}
                      selfPacedCourses={liveSelfPacedCourses}
                      ebooks={liveEbooks}
                      interactiveCourses={liveInteractiveCourses}
                      featuredTeachers={featuredTeachers}
                      onNavigate={navigateTo}
                      onBookTrialForCourse={handleSelectCourseForTrial}
                    />
                  )}

                  {route.type === 'about' && (
                    <AboutPage onNavigate={navigateTo} onBookTrial={scrollToTrialForm} />
                  )}

                  {route.type === 'contact' && (
                    <ContactPage onNavigate={navigateTo} onBookTrial={scrollToTrialForm} />
                  )}

                  {route.type === 'privacy' && (
                    <PrivacyPolicyPage onNavigate={navigateTo} onBookTrial={scrollToTrialForm} />
                  )}

                  {route.type === 'cookies' && (
                    <CookiePolicyPage onNavigate={navigateTo} onBookTrial={scrollToTrialForm} />
                  )}

                  {route.type === 'terms' && (
                    <TermsPage onNavigate={navigateTo} onBookTrial={scrollToTrialForm} />
                  )}

                  {route.type === 'disclaimer' && (
                    <DisclaimerPage onNavigate={navigateTo} onBookTrial={scrollToTrialForm} />
                  )}

                  {route.type === 'self-paced' && (
                    <SelfPacedCoursesPage
                      initialCourseId={route.courseId}
                      courses={liveSelfPacedCourses}
                      portalToken={portalToken || undefined}
                      paypalClientId={liveIntegrations.paypalClientId}
                      paypalBusinessEmail={liveIntegrations.paypalBusinessEmail}
                      paypalMeHandle={liveIntegrations.paypalMeHandle}
                      paypalSandbox={liveIntegrations.paypalSandbox}
                      hasAdminAccess={hasAdminPreviewAccess}
                      isPageComingSoon={isWholeRouteComingSoon}
                      onOpenAdmin={() => navigateTo({ type: 'admin' })}
                      onPortalAuthenticated={(nextToken) => setPortalToken(nextToken)}
                      onNavigate={navigateTo}
                      onBookLiveTrial={scrollToTrialForm}
                    />
                  )}

                  {route.type === 'interactive' && (
                    <InteractiveCoursesPage
                      initialCourseId={route.courseId}
                      courses={liveInteractiveCourses}
                      subscriptionPlans={liveAppSubscriptionPlans}
                      portalToken={portalToken || undefined}
                      paypalClientId={liveIntegrations.paypalClientId}
                      paypalBusinessEmail={liveIntegrations.paypalBusinessEmail}
                      paypalMeHandle={liveIntegrations.paypalMeHandle}
                      paypalSandbox={liveIntegrations.paypalSandbox}
                      hasAdminAccess={hasAdminPreviewAccess}
                      isPageComingSoon={isWholeRouteComingSoon}
                      onOpenAdmin={() => navigateTo({ type: 'admin' })}
                      onPortalAuthenticated={(nextToken) => setPortalToken(nextToken)}
                      onNavigate={navigateTo}
                      onBookLiveTrial={() => scrollToTrialForm()}
                    />
                  )}

                  {route.type === 'videos' && (
                    <VideosPage
                      videos={liveVideos}
                      onNavigate={navigateTo}
                      onBookTrial={scrollToTrialForm}
                    />
                  )}

                  {route.type === 'ebooks' && (
                    <EbooksPage
                      ebooks={liveEbooks}
                      paypalClientId={liveIntegrations.paypalClientId}
                      paypalBusinessEmail={liveIntegrations.paypalBusinessEmail}
                      paypalMeHandle={liveIntegrations.paypalMeHandle}
                      paypalSandbox={liveIntegrations.paypalSandbox}
                      onPortalAuthenticated={(nextToken) => setPortalToken(nextToken)}
                      onNavigate={navigateTo}
                    />
                  )}
                </>
              </ComingSoonOverlay>
            )}

            {route.type === 'custom-page' && (() => {
              const cp = customPages.find((p) => p.slug === route.slug && p.visible);
              return (
                <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
                  <SmartBackBar
                    label="Back to Home"
                    onBack={() => navigateTo({ type: 'home' }, 'top')}
                  />
                  {cp ? (
                    <article className="bg-white rounded-3xl border border-[#C28E2B]/40 p-7 sm:p-11 shadow-sm space-y-6">
                      {cp.arabicAccent && (
                        <p
                          lang="ar"
                          dir="rtl"
                          className="font-arabic text-2xl sm:text-3xl text-[#0D4D3B]"
                        >
                          {cp.arabicAccent}
                        </p>
                      )}
                      <h1 className="text-3xl sm:text-4xl font-bold text-[#0F241E]">
                        {cp.title}
                      </h1>
                      <div className="prose prose-emerald max-w-none text-sm sm:text-base text-[#2D473F] leading-relaxed whitespace-pre-line">
                        {cp.body}
                      </div>
                      {cp.ctaLabel && (
                        <div className="pt-4 border-t border-[#E6DED0]">
                          <button
                            type="button"
                            onClick={() => {
                              const target = cp.ctaRoute || 'book-trial';
                              navigateTo({ type: target }, 'top');
                            }}
                            className="px-6 py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white text-sm font-semibold shadow-sm cursor-pointer"
                          >
                            {cp.ctaLabel}
                          </button>
                        </div>
                      )}
                    </article>
                  ) : (
                    <div className="bg-white rounded-3xl border border-[#C28E2B]/40 p-8 text-center space-y-3">
                      <h1 className="text-xl font-bold text-[#0F241E]">Page Not Found</h1>
                      <p className="text-sm text-[#4A6B62]">
                        The requested page is unavailable or has been moved.
                      </p>
                    </div>
                  )}
                </section>
              );
            })()}

            {route.type === 'tutor' && (() => {
              const matchedTeacher =
                featuredTeachers.find(
                  (t) => t.slug === route.slug || t.id === route.slug
                ) ||
                featuredTeachers.find((t) => t.isFounder) ||
                featuredTeachers[0];
              if (!matchedTeacher) return null;
              return (
                <InstructorProfilePage
                  teacher={matchedTeacher}
                  allTeachers={featuredTeachers}
                  currency={currency}
                  onCurrencyChange={(next) =>
                    handleManualCurrencyChange(next as CurrencyCode)
                  }
                  detectedCountryName={detectedCountryName}
                  isManualCurrencyOverride={isManualCurrencyOverride}
                  onNavigate={navigateTo}
                  onGoBack={() => goBack({ type: 'home' }, 'featured-teachers')}
                />
              );
            })()}

            {route.type === 'portal' && (
              <PortalPage
                paypalClientId={liveIntegrations.paypalClientId}
                paypalBusinessEmail={liveIntegrations.paypalBusinessEmail}
                paypalMeHandle={liveIntegrations.paypalMeHandle}
                paypalSandbox={liveIntegrations.paypalSandbox}
                persistedToken={portalToken}
                onTokenChange={setPortalToken}
                impersonatedSession={portalImpersonation}
                onAuthChange={setIsPortalAuthenticated}
                onReturnToAdmin={() => {
                  setPortalImpersonation(null);
                  navigateTo({ type: 'admin' });
                }}
                onOpenSelfPacedCourse={(courseId) =>
                  navigateTo({ type: 'self-paced', courseId })
                }
                onNavigate={navigateTo}
                onBookTrial={scrollToTrialForm}
              />
            )}

            {(route.type === 'manager' ||
              route.type === 'coordinator' ||
              route.type === 'accountant') && (
              <StaffPortalPage
                portalMode={route.type}
                persistedToken={portalToken}
                onTokenChange={setPortalToken}
                impersonatedSession={portalImpersonation}
                onAuthChange={setIsPortalAuthenticated}
                onReturnToAdmin={() => {
                  setPortalImpersonation(null);
                  navigateTo({ type: 'admin' });
                }}
                onNavigate={navigateTo}
              />
            )}

            {route.type === 'admin' && (
              <AdminPortalPage
                persistedToken={adminToken}
                onTokenChange={setAdminToken}
                onAuthChange={setIsPortalAuthenticated}
                onImpersonateUser={(sess) => {
                  setPortalImpersonation(sess);
                  if (
                    sess.role === 'manager' ||
                    sess.role === 'coordinator' ||
                    sess.role === 'accountant'
                  ) {
                    navigateTo({ type: sess.role });
                  } else {
                    navigateTo({ type: 'portal' });
                  }
                }}
                onNavigate={navigateTo}
                onContentUpdated={refreshPublicContent}
              />
            )}

            {route.type === 'classroom' && (
              <VirtualClassroomStudio
                initialRoomCode={route.roomCode}
                authToken={portalImpersonation?.token || portalToken || adminToken || undefined}
                onAuthTokenChange={(nextToken, roleKind) => {
                  if (roleKind === 'admin') {
                    setAdminToken(nextToken);
                  } else {
                    setPortalToken(nextToken);
                  }
                }}
                onExitStudio={() => navigateTo({ type: 'home' }, 'top')}
              />
            )}

            {route.type === 'invoice' && (
              <PublicInvoicePage
                invoiceId={route.invoiceId}
                onBackHome={() => navigateTo({ type: 'home' }, 'top')}
              />
            )}
          </>
        )}
        </Suspense>
        </RouteErrorBoundary>
      </main>

      {!hideGlobalChrome && (
        <Footer
          onNavigate={navigateTo}
          onBookTrial={scrollToTrialForm}
          hiddenPages={hiddenPages}
          customPages={customPages}
        />
      )}

      {!isDistractionFreeApp && <FloatingScrollTopButton />}

      {route.type === 'home' && sectionReturnState && (
        <div className="fixed bottom-6 left-4 sm:left-6 z-40">
          <button
            type="button"
            onClick={() => {
              const y = sectionReturnState.scrollY;
              setSectionReturnState(null);
              window.scrollTo({ top: y, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#08261E]/95 hover:bg-[#0B3B2E] text-[#F5D68E] border border-[#C28E2B] text-xs font-bold shadow-xl backdrop-blur-md cursor-pointer transition-transform hover:-translate-y-0.5 whitespace-nowrap"
          >
            <span aria-hidden="true">←</span>
            <span>{sectionReturnState.label}</span>
          </button>
        </div>
      )}

      <PWAInstallPrompt
        autoPromptForClassroom={route.type === 'classroom'}
        portalMode={isPortalRoute && !isPortalAuthenticated}
      />

      {/* Quiet GDPR / UK / US Cookie Consent Notice */}
      {cookieConsent === 'pending' &&
        !isDistractionFreeApp &&
        !isPortalRoute && (
        <aside
          aria-label="Cookie preferences"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 rounded-2xl border border-[#C28E2B]/40 bg-white p-5 shadow-elegant"
        >
          <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
            We use essential cookies for booking reliability and optional analytics/advertising
            cookies to improve our resources. See our{' '}
            <button
              type="button"
              onClick={() => navigateTo({ type: 'cookies' })}
              className="font-semibold text-[var(--primary)] underline cursor-pointer"
            >
              Cookie Policy
            </button>{' '}
            &amp;{' '}
            <button
              type="button"
              onClick={() => navigateTo({ type: 'privacy' })}
              className="font-semibold text-[var(--primary)] underline cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleConsentAction('all')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg cursor-pointer"
            >
              Accept Cookies
            </button>
            <button
              type="button"
              onClick={() => handleConsentAction('essential')}
              className="px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--secondary)] rounded-lg cursor-pointer"
            >
              Essential Only
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
