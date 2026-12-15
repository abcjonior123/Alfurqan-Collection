import {
  PlayCircle,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ACADEMY_BRAND_NAME,
  ACADEMY_ICON_URL,
  extractYouTubeVideoId,
  SEED_VIDEOS,
  type AcademyVideo,
} from '../data/catalogData';
import type { PageRoute } from './Header';
import { SmartBackBar } from './SmartNavigationControls';

interface VideosPageProps {
  videos?: AcademyVideo[];
  onNavigate: (route: PageRoute, sectionId?: string) => void;
  onBookTrial: () => void;
}

const VIDEO_CATEGORIES: ('All' | AcademyVideo['category'])[] = [
  'All',
  'Tajweed & Qaida',
  'Recitation & Hifz',
  'Arabic Language',
  'Islamic Studies',
];

export default function VideosPage({
  videos,
  onNavigate,
  onBookTrial,
}: VideosPageProps) {
  const allVideos = videos && videos.length > 0 ? videos : SEED_VIDEOS;
  const [selectedCategory, setSelectedCategory] = useState<'All' | AcademyVideo['category']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideoId, setActiveVideoId] = useState<string>(allVideos[0]?.id || '');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allVideos.filter((v) => {
      const catOk = selectedCategory === 'All' || v.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });
  }, [allVideos, selectedCategory, searchQuery]);

  const activeVideo =
    allVideos.find((v) => v.id === activeVideoId) ||
    filteredVideos[0] ||
    allVideos[0];

  const embedId = activeVideo ? extractYouTubeVideoId(activeVideo.youtubeUrl) : null;

  return (
    <div className="bg-[var(--background)] min-h-screen">
      {/* Top YouTube-Style Channel Header */}
      <section className="bg-white border-b border-[var(--border)] pt-8 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SmartBackBar
            label="Back to Home"
            onBack={() => onNavigate({ type: 'home' }, 'top')}
          />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <img
                src={ACADEMY_ICON_URL}
                alt={`${ACADEMY_BRAND_NAME} Channel Avatar`}
                className="w-14 h-14 rounded-2xl border border-[#C28E2B]/50 bg-[#F8FAF8] p-1 object-contain shrink-0"
              />
              <div>
                <p className="text-xs font-semibold text-[#8C6218]">
                  Official Video Library · @OnlineAlfurqanAcademy
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--primary)]">
                  Quran, Tajweed &amp;{' '}
                  <span className="text-[var(--gold-heading)]">Arabic Video Library</span>
                </h1>
                <p className="mt-1 text-sm text-[var(--muted-foreground)] max-w-2xl">
                  Watch sample Digital Pen Tablet lessons, Tajweed breakdowns, Hifz tips,
                  and Arabic root guides straight from our official academy channel.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate({ type: 'self-paced' })}
                className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--primary)] border border-[var(--primary)]/35 bg-white hover:border-[#C28E2B] rounded-xl cursor-pointer whitespace-nowrap"
              >
                Full Recorded Courses
              </button>
            </div>
          </div>

          {/* Search + Category Pills Row */}
          <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {VIDEO_CATEGORIES.map((cat) => {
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
                    {cat === 'All' ? 'All Videos' : cat}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Tajweed, Hifz, Arabic..."
                className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-[var(--input)] bg-[var(--background)] text-[var(--foreground)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main YouTube-Style Theater Player + Up-Next Queue */}
      <section className="py-10 lg:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Primary Video Player Column */}
          <div className="lg:col-span-8 space-y-5">
            {activeVideo ? (
              <div className="rounded-2xl overflow-hidden border border-[var(--border)] bg-white shadow-sm">
                <div className="aspect-video bg-[#08261E] relative flex items-center justify-center">
                  {embedId ? (
                    <iframe
                      title={activeVideo.title}
                      src={`https://www.youtube-nocookie.com/embed/${embedId}?rel=0`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="w-full h-full p-6 sm:p-10 flex flex-col items-center justify-center text-center bg-gradient-to-br from-[#08261E] via-[#0B3B2E] to-[#145341] text-white">
                      <img
                        src={ACADEMY_ICON_URL}
                        alt={ACADEMY_BRAND_NAME}
                        className="w-16 h-16 rounded-2xl bg-white p-1.5 mb-4 object-contain shadow-md"
                      />
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#F5D68E]">
                        {activeVideo.category} · {activeVideo.duration}
                      </span>
                      <h2 className="mt-2 text-xl sm:text-2xl font-bold text-white max-w-xl">
                        {activeVideo.title}
                      </h2>
                      <p className="mt-2 text-xs sm:text-sm text-white/80 max-w-lg leading-relaxed">
                        {activeVideo.description}
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#8C6218]">
                    <span>
                      {activeVideo.category} · {activeVideo.duration}
                    </span>
                    <span className="text-[var(--muted-foreground)] font-medium">
                      {activeVideo.publishedLabel}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)]">
                    {activeVideo.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                    {activeVideo.description}
                  </p>
                  <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={ACADEMY_ICON_URL}
                        alt={ACADEMY_BRAND_NAME}
                        className="w-8 h-8 rounded-lg object-contain border border-[var(--border)]"
                      />
                      <span className="text-xs font-bold text-[var(--foreground)]">
                        {ACADEMY_BRAND_NAME}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onBookTrial}
                      className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                    >
                      Book 2 Free Live Trial Classes
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Filtered Video Grid Below Theater Player */}
            <div>
              <h3 className="text-lg font-bold text-[var(--foreground)] mb-4">
                All Channel Lessons ({filteredVideos.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredVideos.map((video) => {
                  const vId = extractYouTubeVideoId(video.youtubeUrl);
                  const isCurrent = activeVideo?.id === video.id;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => {
                        setActiveVideoId(video.id);
                        window.scrollTo({ top: 140, behavior: 'smooth' });
                      }}
                      className={`text-left rounded-2xl border overflow-hidden transition-colors cursor-pointer bg-white ${
                        isCurrent
                          ? 'border-[#C28E2B] ring-2 ring-[#C28E2B]/30'
                          : 'border-[var(--border)] hover:border-[var(--primary)]/50'
                      }`}
                    >
                      <div className="aspect-video bg-[#0B3B2E] relative flex items-center justify-center overflow-hidden">
                        {vId ? (
                          <img
                            src={`https://i.ytimg.com/vi/${vId}/hqdefault.jpg`}
                            alt={video.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="p-4 text-center text-white space-y-1.5">
                            <PlayCircle
                              className="w-9 h-9 text-[#F5D68E] mx-auto"
                              aria-hidden="true"
                            />
                            <p className="text-[11px] font-semibold text-[#F5D68E]">
                              {video.category}
                            </p>
                          </div>
                        )}
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 text-[11px] font-bold bg-black/80 text-white rounded-md tabular-nums">
                          {video.duration}
                        </span>
                      </div>
                      <div className="p-4">
                        <div className="text-[11px] font-semibold text-[#8C6218]">
                          {video.category}
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-[var(--foreground)] line-clamp-2">
                          {video.title}
                        </h4>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)] line-clamp-2">
                          {video.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Sidebar: Up-Next Queue & Structured Learning Options */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--foreground)] uppercase tracking-wider">
                Up Next Playlist
              </h3>
              <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                {allVideos.map((vid) => {
                  const selected = activeVideo?.id === vid.id;
                  return (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => setActiveVideoId(vid.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                        selected
                          ? 'bg-[var(--primary-tint)] border-[var(--primary)]/40'
                          : 'bg-[var(--background)] border-[var(--border)] hover:border-[var(--primary)]/30'
                      }`}
                    >
                      <PlayCircle
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          selected ? 'text-[var(--primary)]' : 'text-[#8C6218]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--foreground)] line-clamp-2">
                          {vid.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                          {vid.category} · {vid.duration}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--primary)] text-white p-6 space-y-3 border border-[#C28E2B]/40">
              <p className="text-xs font-semibold text-[#F5D68E]">
                Structured Step-by-Step Courses
              </p>
              <h3 className="text-lg font-bold text-white">
                Want Complete Recorded Modules Instead of Single Videos?
              </h3>
              <p className="text-xs text-white/80 leading-relaxed">
                Explore our full self-paced Noorani Qaida, Tajweed, Iqra Books 1–6, Arabic
                Grammar, and Spoken Arabic recorded courses with lesson checklists.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ type: 'self-paced' })}
                className="w-full py-2.5 px-4 text-xs sm:text-sm font-bold text-[#08261E] bg-[#F5D68E] hover:bg-[#E7C26E] rounded-xl cursor-pointer"
              >
                Browse Recorded Courses
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
