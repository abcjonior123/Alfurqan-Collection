import { ChevronDown, Star } from 'lucide-react';
import { useState } from 'react';
import { FAQS, TESTIMONIALS } from '../data/academyData';

export default function TestimonialsAndFaqSection({
  section = 'all',
}: {
  section?: 'all' | 'testimonials' | 'faq';
} = {}) {
  const [openFaqId, setOpenFaqId] = useState<string>(FAQS[0].id);

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? '' : id));
  };

  const showTestimonials = section === 'all' || section === 'testimonials';
  const showFaq = section === 'all' || section === 'faq';

  return (
    <section
      id={showTestimonials ? 'reviews' : 'faq-section'}
      className={`${showTestimonials && !showFaq ? 'py-16 lg:py-24' : !showTestimonials && showFaq ? 'py-16 lg:py-20' : 'py-16 lg:py-24'} bg-white border-b border-[var(--border)]`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {showTestimonials && (
          <>
            {/* Authentic Student & Parent Reviews */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[var(--border)]">
              <div className="max-w-2xl">
                <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
                  Student Reviews &amp; Testimonials
                </p>
                <h2
                  className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--foreground)]"
                  style={{ textWrap: 'balance' }}
                >
                  What Our Students &amp; Parents Say{' '}
                  <span className="text-[var(--gold-heading)]">About Learning With Us</span>
                </h2>
              </div>

              <div className="flex items-center gap-2 text-sm text-[var(--foreground)]">
                <div className="flex items-center text-[#C28E2B]" aria-label="4.9 out of 5 stars">
                  <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                  <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                  <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                  <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                  <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                </div>
                <span className="font-semibold tabular-nums">4.9 / 5</span>
                <span className="text-[var(--muted-foreground)]">
                  Verified on Facebook &amp; Google
                </span>
              </div>
            </div>

            {/* Clean 2x2 Readable Testimonial Grid */}
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {TESTIMONIALS.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 sm:p-7 hover:border-[#C28E2B]/60 transition-colors"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--primary)]">
                      <span>{item.track}</span>
                      <span aria-hidden="true" className="text-[#C28E2B]">
                        ·
                      </span>
                      <span>{item.outcome}</span>
                    </div>

                    <blockquote className="mt-4 text-base text-[var(--foreground)] leading-relaxed">
                      “{item.quote}”
                    </blockquote>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-[var(--foreground)]">
                        {item.author}
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)]">{item.source}</div>
                    </div>
                    <div className="flex items-center text-[#C28E2B]" aria-label="5 stars">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {showFaq && (
          <div
            id="faq"
            className={`${showTestimonials ? 'mt-16 lg:mt-20 pt-14 border-t border-[var(--border)]' : ''} grid grid-cols-1 lg:grid-cols-12 gap-10`}
          >
            <div className="lg:col-span-4 rounded-2xl bg-[var(--primary-tint)] border border-[var(--primary)]/20 p-6 sm:p-7 self-start">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
                Frequently Asked Questions
              </p>
              <h3
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--primary)]"
                style={{ textWrap: 'balance' }}
              >
                Everything You Need to Know{' '}
                <span className="text-[var(--gold-heading)]">Before Your Free Trial</span>
              </h3>
              <p className="mt-3 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                Clear answers on our built-in Live Virtual Classroom, female
                instructors, flexible rescheduling, and our 10% family discount.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {FAQS.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleFaq(faq.id)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded"
                    >
                      <span className="text-base font-semibold text-[var(--foreground)]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-[var(--primary)] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-5 pr-8 text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
