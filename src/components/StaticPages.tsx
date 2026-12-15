import { ArrowRight, BookOpen, CheckCircle2, Mail, MessageCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  ACADEMY_CONTACT,
  FOUNDER_PROFILE,
  TUTORS,
} from '../data/academyData';
import type { PageRoute } from './Header';
import { SmartBackBar } from './SmartNavigationControls';

interface StaticPageProps {
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookTrial: () => void;
}

export function AboutPage({ onNavigate, onBookTrial }: StaticPageProps) {
  return (
    <div className="bg-[var(--background)]">
      <section className="bg-white border-b border-[var(--border)] pt-8 pb-14 lg:pt-12 lg:pb-18">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <SmartBackBar
            label="Back to Home"
            onBack={() => onNavigate({ type: 'home' }, 'top')}
          />

          <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
            About Alfurqan Academy
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--foreground)]">
            Making Authentic Quran &amp; Sunnah Education Accessible Worldwide
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed">
            Started by Muhammad Usman in April 2016, Alfurqan Academy began as a single-teacher
            initiative sharing lessons on Facebook and YouTube. Today, our team of dedicated male
            and female instructors teaches hundreds of children and adults globally in live 1-on-1
            online classes alongside recorded video courses and ebooks.
          </p>
        </div>
      </section>

      {/* Meet The Founder */}
      <section className="py-14 border-b border-[var(--border)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-10">
            <p className="text-xs font-semibold text-[#8C6218]">Meet The Founder</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[var(--foreground)]">
              {FOUNDER_PROFILE.name}
            </h2>
            <p className="mt-1 text-sm font-medium text-[var(--primary)]">
              {FOUNDER_PROFILE.credentials}
            </p>

            <div className="mt-6 space-y-4 text-sm sm:text-base text-[#374151] leading-relaxed">
              <p>
                Born in 1993 in Multan, Pakistan, into a family of modest means, Muhammad Usman
                began memorizing the Holy Quran at the age of 15 in Wah Cantt and completed his
                Hifz in one and a half years.
              </p>
              <p>
                At 17, he joined The Institute of Islamic Science in Islamabad—combining
                contemporary Federal Board studies with traditional Islamic Sciences under
                Wifaq ul Madaris Al-Arabia, including Quranic translation, tafsir, Arabic grammar,
                Fiqh, and Hadith. He later completed his BA (Hons) in Islamic Studies at the
                International Islamic University Islamabad (IIUI), studying under scholars from
                across the Muslim world.
              </p>
              <p>
                In April 2016, he launched Alfurqan Academy to connect families worldwide with
                affordable, judgment-free 1-on-1 instruction using modern Digital Pen Tablet
                teaching methods. Over nine years, more than 1,000 students have studied with
                his guidance and faculty team.
              </p>
            </div>
          </div>

          {/* Mission & Team Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-7">
              <h3 className="text-lg font-bold text-[var(--foreground)]">Our Mission</h3>
              <p className="mt-2.5 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                To enrich the lives of Muslims in the USA, UK, Canada, Australia, Singapore, and
                across every continent by offering an affordable, flexible way for children and
                adults to make the Quran and Sunnah central to daily life from home.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-7">
              <h3 className="text-lg font-bold text-[var(--foreground)]">
                Our Qualified Faculty ({TUTORS.length} Core Teachers)
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                Including {TUTORS.map((t) => t.name).join(', ')}—English-fluent Huffaz and
                Islamic Studies graduates committed to clarity, patience, and accuracy.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--primary)] text-white p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold text-white">
                Experience Our Teaching Style Firsthand
              </h3>
              <p className="mt-1 text-sm text-white/80">
                Book 2 free trial sessions with no credit card required.
              </p>
            </div>
            <button
              type="button"
              onClick={onBookTrial}
              className="px-5 py-3 text-sm font-semibold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book 2 Free Trials
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ContactPage({ onNavigate }: StaticPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United States');
  const [whatsapp, setWhatsapp] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{
    referenceId: string;
    whatsappDirectUrl: string;
  } | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !message.trim()) {
      setError('Please complete your name, valid email address, and inquiry message.');
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/notify-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'contact',
          fullName: name.trim(),
          email: email.trim(),
          phone: whatsapp.trim() || 'Not provided',
          regionOrCountry: country.trim() || 'International',
          notesOrMessage: message.trim(),
        }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        referenceId?: string;
        whatsappDirectUrl?: string;
        error?: string;
      };
      if (!response.ok || !result.ok || !result.referenceId) {
        setError(result.error || 'Could not send message right now. Please try WhatsApp.');
        return;
      }
      setReceipt({
        referenceId: result.referenceId,
        whatsappDirectUrl: result.whatsappDirectUrl || ACADEMY_CONTACT.whatsappUrl,
      });
    } catch {
      setError('Network error while sending inquiry. Please reach out on WhatsApp directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[var(--background)] py-12 lg:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <SmartBackBar
          label="Back to Home"
          onBack={() => onNavigate({ type: 'home' }, 'top')}
        />

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--foreground)]">
          Contact Us &amp; Student Support
        </h1>
        <p className="mt-3 text-base text-[var(--muted-foreground)] max-w-2xl">
          Whether you have questions about course levels, 10% sibling discounts, or class
          timings, we respond promptly with care and clarity.
        </p>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
                <MessageCircle className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
                <span>Quick Response via WhatsApp</span>
              </div>
              <p className="text-sm text-[var(--muted-foreground)]">
                Direct support for course registration, student scheduling, and sibling
                plans:
              </p>
              <a
                href={ACADEMY_CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors"
              >
                WhatsApp Us ({ACADEMY_CONTACT.whatsappDisplay})
              </a>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-bold text-[var(--foreground)]">
                <Mail className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                <span>Email &amp; Support</span>
              </div>
              <p className="text-[var(--muted-foreground)]">{ACADEMY_CONTACT.email}</p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Typical response time: under 24 hours (often within 2 hours).
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-white p-6 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-bold text-[var(--foreground)]">
                <BookOpen className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                <span>Explore Our Islamic Blog</span>
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">
                Read guides on Tajweed, Hifz scheduling, Arabic roots, and Fiqh.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'blog' })}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                <span>Visit Blog</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-8">
            {receipt ? (
              <div className="py-8 space-y-4">
                <div className="flex items-center gap-2 text-[var(--primary)] font-semibold">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span>Inquiry Sent · Ref {receipt.referenceId}</span>
                </div>
                <h2 className="text-2xl font-bold text-[var(--foreground)]">
                  Thank you, {name}
                </h2>
                <p className="text-sm sm:text-base text-[var(--muted-foreground)]">
                  Your message has been delivered to our academic support team and we will
                  reply to {email} shortly.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={receipt.whatsappDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Also Send on WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setReceipt(null)}
                    className="px-4 py-2.5 text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/30 rounded-xl cursor-pointer"
                  >
                    Send Another Message
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <h2 className="text-xl font-bold text-[var(--foreground)]">
                  Send an Inquiry
                </h2>
                {error && <p className="text-xs text-red-700">{error}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-sm font-medium text-[var(--foreground)] mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block text-sm font-medium text-[var(--foreground)] mb-1"
                    >
                      Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-country"
                      className="block text-sm font-medium text-[var(--foreground)] mb-1"
                    >
                      Country
                    </label>
                    <input
                      id="contact-country"
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-wa"
                      className="block text-sm font-medium text-[var(--foreground)] mb-1"
                    >
                      WhatsApp Number
                    </label>
                    <input
                      id="contact-wa"
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="contact-msg"
                    className="block text-sm font-medium text-[var(--foreground)] mb-1"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-msg"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] disabled:opacity-70 rounded-xl transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="bg-[var(--background)] py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <SmartBackBar
          label="Back to Home"
          onBack={() => onNavigate({ type: 'home' }, 'top')}
        />

        <article className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-10 space-y-6 text-sm sm:text-base text-[#374151] leading-relaxed">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">Legal &amp; AdSense Compliance</p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--primary)]">
              Privacy Policy
            </h1>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Alfurqan Academy ({ACADEMY_CONTACT.website}) · Updated 2026
            </p>
          </div>

          <p>
            At Alfurqan Academy, accessible from {ACADEMY_CONTACT.website}, the privacy and
            safety of our students, parents, and visitors is one of our main priorities. This
            Privacy Policy outlines the types of information collected and recorded by
            Alfurqan Academy, how we use it, and how cookies and advertising technologies
            (including Google AdSense and Google Analytics) operate on our website.
          </p>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              1. Information We Collect &amp; Consent
            </h2>
            <p>
              By using our website, you hereby consent to our Privacy Policy and agree to its
              terms. When you submit a Free Trial booking or Contact inquiry, we collect only
              necessary details such as parent or adult learner name, email address,
              WhatsApp/phone number, country/timezone, and preferred course track. We never
              sell, rent, or trade personal family records to third parties.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              2. Cookies, Web Beacons &amp; Analytics
            </h2>
            <p>
              Like most educational websites, Alfurqan Academy uses cookies to remember user
              preferences, measure website performance via Google Analytics, and improve
              content relevance. You can review full cookie controls on our{' '}
              <button
                type="button"
                onClick={() => onNavigate({ type: 'cookies' })}
                className="font-semibold text-[var(--primary)] underline cursor-pointer"
              >
                Cookie Policy
              </button>{' '}
              page.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              3. Google DoubleClick DART Cookie &amp; Google AdSense
            </h2>
            <p>
              Google is a third-party vendor on our site. It uses cookies—known as DART
              cookies—to serve ads to site visitors based upon their visit to{' '}
              {ACADEMY_CONTACT.website} and other sites on the internet. Visitors may decline
              the use of DART cookies by visiting the Google Ad and Content Network Privacy
              Policy at{' '}
              <a
                href="https://policies.google.com/technologies/ads"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--primary)] underline break-all"
              >
                https://policies.google.com/technologies/ads
              </a>{' '}
              or adjusting ad personalization at{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--primary)] underline"
              >
                adssettings.google.com
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              4. Third-Party Advertising Partners
            </h2>
            <p>
              Third-party ad servers or ad networks use technologies such as cookies,
              JavaScript, or Web Beacons in their respective advertisements and links that may
              appear on our website. They automatically receive your IP address when this
              occurs to measure the effectiveness of advertising campaigns and personalize ad
              content. Alfurqan Academy has no access to or control over cookies placed by
              third-party advertisers.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              5. GDPR (UK/EEA), CCPA/CPRA (USA) &amp; Children’s Privacy (COPPA)
            </h2>
            <p>
              Under GDPR (for UK/EU visitors) and CCPA (for US residents), you have the right
              to request access to, correction of, or deletion of personal inquiry data we
              hold, and to opt out of personalized advertising cookies. Additionally, all
              enrollments for students under 18 require direct parent or legal guardian consent,
              and live 1-on-1 classes run exclusively through approved family-monitored tools
              (Zoom, Microsoft Teams, or Google Meet).
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              6. Contact Regarding Privacy
            </h2>
            <p>
              If you have additional questions or wish to exercise your privacy rights, email
              us at{' '}
              <a
                href={`mailto:${ACADEMY_CONTACT.email}`}
                className="font-semibold text-[var(--primary)] underline"
              >
                {ACADEMY_CONTACT.email}
              </a>{' '}
              or reach out via our{' '}
              <button
                type="button"
                onClick={() => onNavigate({ type: 'contact' })}
                className="font-semibold text-[var(--primary)] underline cursor-pointer"
              >
                Contact Us
              </button>{' '}
              page.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}

export function CookiePolicyPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="bg-[var(--background)] py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <SmartBackBar
          label="Back to Home"
          onBack={() => onNavigate({ type: 'home' }, 'top')}
        />

        <article className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-10 space-y-6 text-sm sm:text-base text-[#374151] leading-relaxed">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">Cookies &amp; Consent</p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--primary)]">
              Cookie Policy
            </h1>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Alfurqan Academy · Updated 2026
            </p>
          </div>

          <p>
            This Cookie Policy explains how Alfurqan Academy uses cookies and similar
            technologies when you visit {ACADEMY_CONTACT.website}.
          </p>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              1. Essential Functional Cookies
            </h2>
            <p>
              Essential cookies remember your cookie consent choice and basic site state so
              forms and navigation behave reliably. These do not track you across other
              websites.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              2. Analytics Cookies (Google Analytics)
            </h2>
            <p>
              When enabled and accepted, Google Analytics cookies help us understand which
              Quran, Arabic, and blog resources are most useful to families in the USA, UK,
              Canada, Australia, Singapore, and worldwide. All traffic reports are aggregated and anonymous.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              3. Advertising Cookies (Google AdSense)
            </h2>
            <p>
              When advertising is active on informational pages or blog articles, Google
              AdSense and authorized partners may use cookies to show relevant, non-intrusive
              ads and cap ad repetition. You may opt out anytime via{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--primary)] underline"
              >
                Google Ad Settings
              </a>{' '}
              or{' '}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--primary)] underline"
              >
                aboutads.info
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              4. Managing Cookies in Your Browser
            </h2>
            <p>
              You can block or delete cookies anytime through your browser settings (Chrome,
              Safari, Firefox, or Edge). Disabling non-essential cookies will never prevent
              you from booking free trials or reading our blog articles.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}

export function TermsPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="bg-[var(--background)] py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <SmartBackBar
          label="Back to Home"
          onBack={() => onNavigate({ type: 'home' }, 'top')}
        />

        <article className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-10 space-y-6 text-sm sm:text-base text-[#374151] leading-relaxed">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">Academy Policies</p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--primary)]">
              Terms &amp; Conditions
            </h1>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Alfurqan Academy · Student &amp; Parent Enrollment Guidelines
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              1. Free Trial Classes
            </h2>
            <p>
              New students receive 2 free 1-on-1 trial classes with no credit card required
              upfront. Regular monthly tuition begins only once you confirm your preferred
              plan and schedule.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              2. Monthly Tuition &amp; Family Discount
            </h2>
            <p>
              Monthly plans ($35, $45, $60, or $70/month for 30-minute classes, or proportional
              40-minute and 60-minute rates) are billed monthly in advance. Families enrolling
              two or more household members automatically receive our sibling/family discount.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              3. Attendance, Rescheduling &amp; Make-Up Classes
            </h2>
            <p>
              Students may reschedule any class with advance notice prior to the session start
              time, and missed sessions notified ahead of time are compensated with a free
              make-up class. You may also request a different male or female tutor anytime.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              4. Classroom Conduct &amp; Intellectual Property
            </h2>
            <p>
              Both teachers and students uphold respectful Islamic etiquette (Adab) during
              live sessions via Zoom, Microsoft Teams, or Google Meet. All original written
              guides, lesson materials, and blog articles published on {ACADEMY_CONTACT.website}{' '}
              remain the intellectual property of Alfurqan Academy.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}

export function DisclaimerPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="bg-[var(--background)] py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <SmartBackBar
          label="Back to Home"
          onBack={() => onNavigate({ type: 'home' }, 'top')}
        />

        <article className="rounded-2xl border border-[var(--border)] bg-white p-7 sm:p-10 space-y-6 text-sm sm:text-base text-[#374151] leading-relaxed">
          <div>
            <p className="text-xs font-semibold text-[#8C6218]">Legal Transparency</p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--primary)]">
              Disclaimer
            </h1>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Alfurqan Academy · Educational, Religious &amp; Advertising Notice
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              1. General Educational &amp; Religious Information
            </h2>
            <p>
              All courses, curriculum guides, and blog articles published on Alfurqan Academy
              ({ACADEMY_CONTACT.website}) are provided in good faith for general Islamic
              education, Quranic literacy, and Arabic learning purposes only. Blog articles on
              Fiqh and Islamic Studies offer foundational educational context and should not
              replace personalized religious rulings (Fatwa) from a qualified local scholar
              for specific personal circumstances.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              2. Learning Progress Disclaimer
            </h2>
            <p>
              Typical completion timelines mentioned on our website (such as Noorani Qaida or
              Hifz estimates) reflect average progress based on regular attendance and daily
              home revision. Individual student outcomes vary naturally by age, consistency,
              and weekly class frequency.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              3. External Links &amp; Third-Party Services
            </h2>
            <p>
              Our website may link to third-party educational tools, social pages (Facebook,
              YouTube, Instagram, X), WhatsApp, or payment gateways. We do not control and are
              not responsible for the privacy practices or content of external websites.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
              4. Advertising &amp; Google AdSense Transparency
            </h2>
            <p>
              To help sustain free educational blog content, this website may display
              third-party advertisements through Google AdSense. Ad placements are automated
              and do not imply personal endorsement by Alfurqan Academy of any external
              advertised product or service.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}

