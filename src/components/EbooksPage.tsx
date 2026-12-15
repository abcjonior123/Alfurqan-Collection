import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  Lock,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ACADEMY_BRAND_NAME,
  ACADEMY_ICON_URL,
  SEED_EBOOKS,
  type EbookItem,
} from '../data/catalogData';
import type { PageRoute } from './Header';
import PayPalCheckoutCard from './PayPalCheckoutCard';
import { SmartBackBar } from './SmartNavigationControls';

interface EbooksPageProps {
  ebooks?: EbookItem[];
  paypalClientId?: string;
  paypalBusinessEmail?: string;
  paypalMeHandle?: string;
  paypalSandbox?: boolean;
  onPortalAuthenticated?: (token: string) => void;
  onNavigate: (route: PageRoute, sectionId?: string) => void;
}

const EBOOK_CATEGORIES: ('All' | EbookItem['category'])[] = [
  'All',
  'Qaida & Reading',
  'Tajweed',
  'Iqra Series',
  'Arabic Grammar',
  'Islamic Studies',
];

export default function EbooksPage({
  ebooks,
  paypalClientId,
  paypalBusinessEmail,
  paypalMeHandle,
  paypalSandbox,
  onPortalAuthenticated,
  onNavigate,
}: EbooksPageProps) {
  const allEbooks = ebooks && ebooks.length > 0 ? ebooks : SEED_EBOOKS;
  const [selectedCategory, setSelectedCategory] = useState<'All' | EbookItem['category']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewEbook, setPreviewEbook] = useState<EbookItem | null>(null);
  const [checkoutEbook, setCheckoutEbook] = useState<EbookItem | null>(null);
  const [unlockedUrls, setUnlockedUrls] = useState<Record<string, string>>({});
  const [freeModalEbook, setFreeModalEbook] = useState<EbookItem | null>(null);
  const [freeName, setFreeName] = useState('');
  const [freeEmail, setFreeEmail] = useState('');
  const [freeStatusMsg, setFreeStatusMsg] = useState('');
  const [portalAccountReady, setPortalAccountReady] = useState(false);

  // Order Recovery state for paid ebooks
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupEbookId, setLookupEbookId] = useState(allEbooks[1]?.id || allEbooks[0]?.id || '');
  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupMessage, setLookupMessage] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const filteredEbooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEbooks.filter((eb) => {
      const catOk = selectedCategory === 'All' || eb.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        eb.title.toLowerCase().includes(q) ||
        eb.description.toLowerCase().includes(q) ||
        eb.category.toLowerCase().includes(q)
      );
    });
  }, [allEbooks, selectedCategory, searchQuery]);

  const handleClaimFreeEbook = async (e: FormEvent) => {
    e.preventDefault();
    if (!freeModalEbook) return;
    setFreeStatusMsg('Preparing download...');
    try {
      const resp = await fetch('/api/ebooks/claim-free', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ebookId: freeModalEbook.id,
          fullName: freeName.trim() || 'Academy Reader',
          email: freeEmail.trim(),
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        downloadUrl?: string | null;
        token?: string | null;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        setFreeStatusMsg(data.error || 'Unable to process request right now.');
        return;
      }
      if (data.token) {
        onPortalAuthenticated?.(data.token);
        setPortalAccountReady(true);
      }
      if (data.downloadUrl) {
        setUnlockedUrls((prev) => ({
          ...prev,
          [freeModalEbook.id]: data.downloadUrl!,
        }));
        setFreeStatusMsg(
          'Your free ebook download is unlocked and your Student Portal account details have been emailed!'
        );
      } else {
        setFreeStatusMsg(
          'Your free copy request is recorded and portal details emailed! Ask Admin to attach the live PDF URL.'
        );
      }
    } catch {
      setFreeStatusMsg('Network error. Please try again.');
    }
  };

  const handleUnlockPaidEbook = async (e: FormEvent) => {
    e.preventDefault();
    setLookupMessage('');
    try {
      const resp = await fetch('/api/ebooks/unlock-download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ebookId: lookupEbookId,
          orderRef: lookupRef.trim(),
          email: lookupEmail.trim(),
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        downloadUrl?: string | null;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        setLookupMessage(data.error || 'Could not verify order details.');
        return;
      }
      if (data.downloadUrl) {
        setUnlockedUrls((prev) => ({ ...prev, [lookupEbookId]: data.downloadUrl! }));
        setLookupMessage('Order verified! The PDF download button is now unlocked on that card.');
      } else {
        setLookupMessage(
          'Payment verified! The PDF file link has not yet been uploaded by Admin.'
        );
      }
    } catch {
      setLookupMessage('Network error while checking order.');
    }
  };

  return (
    <div className="bg-[var(--background)] min-h-screen">
      {/* Store Header */}
      <section className="bg-white border-b border-[var(--border)] pt-8 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SmartBackBar
            label="Back to Home"
            onBack={() => onNavigate({ type: 'home' }, 'top')}
          />

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#8C6218] mb-2">
                {ACADEMY_BRAND_NAME} Digital Bookstore · Instant PayPal Checkout
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--primary)]">
                Quran, Qaida &amp;{' '}
                <span className="text-[var(--gold-heading)]">Arabic Study Ebooks</span>
              </h1>
              <p className="mt-3 text-base sm:text-lg text-[var(--muted-foreground)] leading-relaxed">
                Download printable Digital Pen-annotated workbooks, visual Tajweed
                handbooks, and Masnoon Dua guides created by our academy teachers.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setLookupOpen((v) => !v)}
                className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/35 bg-white hover:border-[#C28E2B] rounded-xl cursor-pointer whitespace-nowrap"
              >
                Already Purchased? Retrieve PDF
              </button>
              <div className="relative w-full sm:w-64">
                <Search
                  className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ebooks..."
                  className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)]"
                />
              </div>
            </div>
          </div>

          {lookupOpen && (
            <form
              onSubmit={handleUnlockPaidEbook}
              className="mt-6 rounded-2xl border border-[#C28E2B]/40 bg-[#FFFDF8] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Select Ebook</label>
                <select
                  value={lookupEbookId}
                  onChange={(e) => setLookupEbookId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                >
                  {allEbooks
                    .filter((e) => e.priceUsd > 0)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Order Reference ID</label>
                <input
                  type="text"
                  required
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value)}
                  placeholder="AFQ-PAY-123456"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Purchase Email</label>
                <input
                  type="email"
                  required
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)] bg-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                Unlock PDF Download
              </button>
              {lookupMessage && (
                <p className="sm:col-span-4 text-xs font-medium text-[var(--primary)]">
                  {lookupMessage}
                </p>
              )}
            </form>
          )}

          {/* Category Filter Bar */}
          <div className="mt-6 flex flex-wrap gap-2">
            {EBOOK_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {cat === 'All' ? 'All Ebooks' : cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Ebooks Catalog Grid */}
      <section className="py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredEbooks.map((ebook) => {
            const isFree = ebook.priceUsd <= 0;
            const unlockedUrl = unlockedUrls[ebook.id] || (isFree ? ebook.downloadUrl : '');
            return (
              <article
                key={ebook.id}
                className="rounded-2xl border border-[var(--border)] bg-white overflow-hidden flex flex-col justify-between shadow-sm hover:border-[#C28E2B]/70 transition-colors"
              >
                <div>
                  {/* Book Cover */}
                  <div className="p-5 bg-gradient-to-br from-[#0B3B2E] to-[#145341] text-white border-b-4 border-[#C28E2B] min-h-[170px] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
                        {ebook.category}
                      </span>
                      <img
                        src={ACADEMY_ICON_URL}
                        alt=""
                        className="w-6 h-6 rounded bg-white p-0.5 object-contain"
                      />
                    </div>
                    <p
                      lang="ar"
                      className="font-uthmani text-xl text-[#F5D68E] text-right my-2"
                    >
                      {ebook.arabicAccent}
                    </p>
                    <div>
                      <h2 className="text-base font-bold text-white leading-snug">
                        {ebook.title}
                      </h2>
                      <p className="mt-1 text-[11px] text-white/75">
                        {ebook.pagesCount} Pages · Printable PDF Edition
                      </p>
                    </div>
                  </div>

                  {/* Body Details */}
                  <div className="p-5 space-y-3">
                    <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                      {ebook.description}
                    </p>
                    <ul className="space-y-1.5">
                      {ebook.highlights.slice(0, 3).map((hl) => (
                        <li
                          key={hl}
                          className="flex items-start gap-2 text-xs text-[#374151]"
                        >
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[var(--primary)] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{hl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Price + Actions */}
                <div className="p-5 pt-4 border-t border-[var(--border)] bg-[#FAFBF9] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-2">
                      {isFree ? (
                        <span className="text-xl font-bold text-[var(--primary)]">
                          Free Gift
                        </span>
                      ) : (
                        <>
                          <span className="text-2xl font-bold text-[var(--foreground)] tabular-nums">
                            ${ebook.priceUsd}
                          </span>
                          {ebook.compareAtUsd && (
                            <span className="text-xs line-through text-[var(--muted-foreground)]">
                              ${ebook.compareAtUsd}
                            </span>
                          )}
                          <span className="text-xs text-[var(--muted-foreground)]">
                            USD
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewEbook(ebook)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                  </div>

                  {unlockedUrl ? (
                    <a
                      href={unlockedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Download PDF Now</span>
                    </a>
                  ) : isFree ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFreeModalEbook(ebook);
                        setFreeStatusMsg('');
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Get Free Ebook</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCheckoutEbook(ebook)}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-[#08261E] bg-[#FFC439] hover:bg-[#F5B929] border border-[#C28E2B]/40 rounded-xl cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                      <span>Buy With PayPal (${ebook.priceUsd})</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Preview Sample Modal */}
      {previewEbook && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 space-y-4 border border-[var(--border)] shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#8C6218]">
                  Inside Preview · {previewEbook.pagesCount} Pages
                </p>
                <h3 className="text-xl font-bold text-[var(--foreground)] mt-0.5">
                  {previewEbook.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEbook(null)}
                aria-label="Close preview"
                className="p-1.5 rounded-lg hover:bg-[var(--secondary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4">
              <p lang="ar" className="font-uthmani text-2xl text-[var(--primary)] text-right">
                {previewEbook.arabicAccent}
              </p>
              <p className="mt-3 text-sm text-[#374151] leading-relaxed">
                {previewEbook.samplePreview}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--foreground)]">Included Highlights:</p>
              {previewEbook.highlights.map((h) => (
                <div key={h} className="flex items-start gap-2 text-xs sm:text-sm text-[#374151]">
                  <BookOpen className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                  <span>{h}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewEbook(null)}
                className="px-4 py-2 text-sm font-medium border border-[var(--border)] rounded-xl cursor-pointer"
              >
                Close
              </button>
              {previewEbook.priceUsd > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const eb = previewEbook;
                    setPreviewEbook(null);
                    setCheckoutEbook(eb);
                  }}
                  className="px-4 py-2 text-sm font-bold text-[#08261E] bg-[#FFC439] rounded-xl cursor-pointer"
                >
                  Buy Now (${previewEbook.priceUsd})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Free Ebook Modal */}
      {freeModalEbook && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[var(--border)] shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#8C6218]">Free Academy Gift</p>
                <h3 className="text-lg font-bold text-[var(--foreground)]">
                  {freeModalEbook.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFreeModalEbook(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-[var(--secondary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleClaimFreeEbook} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={freeName}
                  onChange={(e) => setFreeName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={freeEmail}
                  onChange={(e) => setFreeEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--input)]"
                />
              </div>
              {freeStatusMsg && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--primary)] bg-[var(--primary-tint)] p-3 rounded-xl">
                    {freeStatusMsg}
                  </p>
                  {portalAccountReady && (
                    <button
                      type="button"
                      onClick={() => {
                        setFreeModalEbook(null);
                        onNavigate({ type: 'portal' });
                      }}
                      className="w-full py-2 text-xs font-bold text-[var(--primary)] border border-[var(--primary)]/40 rounded-xl hover:bg-[var(--secondary)] cursor-pointer"
                    >
                      Open My Student Portal
                    </button>
                  )}
                </div>
              )}
              <button
                type="submit"
                className="w-full py-2.5 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                Unlock Free Download
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PayPal Ebook Checkout Modal */}
      {checkoutEbook && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 border border-[var(--border)] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--primary)]">
                <Lock className="w-4 h-4 text-[#8C6218]" />
                <span>Purchase Ebook via PayPal</span>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutEbook(null)}
                aria-label="Close checkout"
                className="p-1.5 rounded-lg hover:bg-[var(--secondary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <PayPalCheckoutCard
              itemType="ebook"
              itemId={checkoutEbook.id}
              itemTitle={checkoutEbook.title}
              amountUsd={checkoutEbook.priceUsd}
              paypalClientId={paypalClientId}
              paypalBusinessEmail={paypalBusinessEmail}
              paypalMeHandle={paypalMeHandle}
              paypalSandbox={paypalSandbox}
              onPaymentSuccess={({ unlockedDownloadUrl, token }) => {
                if (token) {
                  onPortalAuthenticated?.(token);
                  setPortalAccountReady(true);
                }
                if (unlockedDownloadUrl) {
                  setUnlockedUrls((prev) => ({
                    ...prev,
                    [checkoutEbook.id]: unlockedDownloadUrl,
                  }));
                }
              }}
            />

            {portalAccountReady && (
              <button
                type="button"
                onClick={() => {
                  setCheckoutEbook(null);
                  onNavigate({ type: 'portal' });
                }}
                className="w-full py-2.5 text-xs sm:text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
              >
                Open Student Portal (View All Courses &amp; Ebooks)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
