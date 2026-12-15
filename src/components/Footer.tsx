import type { CustomSitePage } from '../../server/store';
import { ACADEMY_CONTACT, COURSES } from '../data/academyData';
import { ACADEMY_BRAND_NAME, ACADEMY_FOOTER_LOGO_URL } from '../data/catalogData';
import type { PageRoute } from './Header';

interface FooterProps {
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookTrial: () => void;
  hiddenPages?: string[];
  customPages?: CustomSitePage[];
}

export default function Footer({
  onNavigate,
  onBookTrial,
  hiddenPages = [],
  customPages = [],
}: FooterProps) {
  const hiddenSet = new Set(hiddenPages);

  return (
    <footer className="bg-[#08261E] text-white border-t border-[#144537]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/15">
          {/* Brand Logo & Uthmani Inspiration */}
          <div className="lg:col-span-4 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'home' }, 'top')}
              className="inline-flex items-center cursor-pointer text-left"
              aria-label={`${ACADEMY_BRAND_NAME} Home`}
            >
              <img
                src={ACADEMY_FOOTER_LOGO_URL}
                alt={`${ACADEMY_BRAND_NAME} – Rabbi Zidni Ilma`}
                loading="lazy"
                decoding="async"
                className="h-20 sm:h-24 w-auto object-contain"
              />
            </button>

            <p className="text-sm text-white/75 leading-relaxed max-w-sm">
              Founded in April 2016 by Muhammad Usman—offering live 1-on-1 Quran Reading
              with Tajweed, Memorization, Understand Quran, Islamic Studies, Arabic
              Grammar, Spoken Arabic, plus recorded courses &amp; ebooks worldwide.
            </p>

            <p lang="ar" className="font-uthmani text-xl text-[#F5D68E]">
              خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ
            </p>
            <p className="text-xs text-white/65">
              “The best among you are those who learn the Quran and teach it.” — Sahih al-Bukhari
            </p>
          </div>

          {/* Courses & Digital Learning Links */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">Live &amp; Recorded Courses</h3>
            <ul className="space-y-2 text-sm text-white/75">
              {COURSES.slice(0, 5).map((course) => (
                <li key={course.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'course', courseId: course.id })}
                    className="text-left hover:text-white transition-colors cursor-pointer"
                  >
                    {course.title.replace(' (incl. Noorani Qaida)', '')}
                  </button>
                </li>
              ))}
              {!hiddenSet.has('live-courses') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'live-courses' })}
                    className="text-left text-[#F5D68E] hover:text-white transition-colors cursor-pointer"
                  >
                    All Live 1-on-1 Courses
                  </button>
                </li>
              )}
              {!hiddenSet.has('self-paced') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'self-paced' })}
                    className="text-left text-[#F5D68E] hover:text-white transition-colors cursor-pointer"
                  >
                    Self-Paced Recorded Courses
                  </button>
                </li>
              )}
              {!hiddenSet.has('interactive') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'interactive' })}
                    className="text-left text-[#F5D68E] hover:text-white transition-colors cursor-pointer"
                  >
                    Interactive Learning App
                  </button>
                </li>
              )}
              {!hiddenSet.has('ebooks') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'ebooks' })}
                    className="text-left text-[#F5D68E] hover:text-white transition-colors cursor-pointer"
                  >
                    Islamic Ebooks &amp; Workbooks
                  </button>
                </li>
              )}
              {!hiddenSet.has('videos') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'videos' })}
                    className="text-left text-[#F5D68E] hover:text-white transition-colors cursor-pointer"
                  >
                    YouTube Video Library
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Academy, Portals & Legal Links */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-white">Academy &amp; Portals</h3>
            <ul className="space-y-2 text-sm text-white/75">
              {!hiddenSet.has('about') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'about' })}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    About Us &amp; Founder
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'home' }, 'tutors')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Our Tutors
                </button>
              </li>
              {!hiddenSet.has('blog') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'blog' })}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Blog &amp; Articles
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'home' }, 'faq')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  FAQs
                </button>
              </li>
              {!hiddenSet.has('contact') && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'contact' })}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Contact &amp; Support
                  </button>
                </li>
              )}
              {customPages
                .filter((p) => p.visible)
                .map((cp) => (
                  <li key={cp.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate({ type: 'custom-page', slug: cp.slug })}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      {cp.title}
                    </button>
                  </li>
                ))}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'portal' })}
                  className="text-[#F5D68E] hover:text-white transition-colors cursor-pointer text-left"
                >
                  Student / Teacher / Parent Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'coordinator' })}
                  className="hover:text-[#F5D68E] transition-colors cursor-pointer text-left"
                >
                  Coordinator Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'manager' })}
                  className="hover:text-[#F5D68E] transition-colors cursor-pointer text-left"
                >
                  Manager Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'accountant' })}
                  className="hover:text-[#F5D68E] transition-colors cursor-pointer text-left"
                >
                  Accountant Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'admin' })}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Admin Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Short Courses, Connect & Direct Trial */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-sm font-semibold text-white">Short Courses &amp; Connect</h3>
            <ul className="space-y-2 text-sm text-white/75">
              {COURSES.filter((c) => c.isShortCourse).map((course) => (
                <li key={course.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate({ type: 'course', courseId: course.id })}
                    className="text-left hover:text-white transition-colors cursor-pointer"
                  >
                    {course.title}
                  </button>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-white/75">
              <a
                href={ACADEMY_CONTACT.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-2"
              >
                Facebook
              </a>
              <a
                href={ACADEMY_CONTACT.socials.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-2"
              >
                YouTube
              </a>
              <a
                href={ACADEMY_CONTACT.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-2"
              >
                Instagram
              </a>
              <a
                href={ACADEMY_CONTACT.socials.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-2"
              >
                X / Twitter
              </a>
              <a
                href={ACADEMY_CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F5D68E] text-[#F5D68E] underline underline-offset-2"
              >
                WhatsApp
              </a>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={onBookTrial}
                className="px-4 py-2.5 text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Book 2 Free Trial Classes
              </button>
            </div>
          </div>
        </div>

        {/* Quiet Bottom Copyright & Legal + Footer-Only Staff Portal Links */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/65">
          <p>Copyright © {new Date().getFullYear()} {ACADEMY_BRAND_NAME} | All Rights Reserved</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'privacy' })}
              className="hover:text-white cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'cookies' })}
              className="hover:text-white cursor-pointer"
            >
              Cookie Policy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'terms' })}
              className="hover:text-white cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'disclaimer' })}
              className="hover:text-white cursor-pointer"
            >
              Disclaimer
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'portal' })}
              className="text-[#F5D68E] hover:text-white cursor-pointer"
            >
              Student &amp; Teacher Portal
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'coordinator' })}
              className="hover:text-white cursor-pointer"
            >
              Coordinator Portal
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'manager' })}
              className="hover:text-white cursor-pointer"
            >
              Manager Portal
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'accountant' })}
              className="hover:text-white cursor-pointer"
            >
              Accountant Portal
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ type: 'admin' })}
              className="hover:text-white cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
