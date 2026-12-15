import { BookOpen, Headphones, Play, Volume2, X } from 'lucide-react';
import { useEffect } from 'react';

export interface MediaModalItem {
  kind: 'tilawat' | 'demo';
  instructorName: string;
  title: string;
  subtitle?: string;
  durationLabel?: string;
  description?: string;
  mediaUrl?: string;
  mediaType?: 'audio' | 'video' | 'youtube' | 'sample';
}

interface MediaPreviewModalProps {
  item: MediaModalItem | null;
  onClose: () => void;
  onBookTrial?: () => void;
  zIndexClass?: string;
}

function toSafeEmbedUrl(rawUrl?: string): { type: 'youtube' | 'vimeo' | 'audio' | 'video' | 'none'; src: string } {
  const url = (rawUrl || '').trim();
  if (!url) return { type: 'none', src: '' };
  if (/^https?:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)/i.test(url)) {
    let vid = '';
    const vMatch = /[?&]v=([a-zA-Z0-9_-]{6,})/.exec(url);
    const shortMatch = /youtu\.be\/([a-zA-Z0-9_-]{6,})/.exec(url);
    const embedMatch = /embed\/([a-zA-Z0-9_-]{6,})/.exec(url);
    vid = vMatch?.[1] || shortMatch?.[1] || embedMatch?.[1] || '';
    if (vid) {
      return {
        type: 'youtube',
        src: `https://www.youtube.com/embed/${encodeURIComponent(vid)}?rel=0&autoplay=1`,
      };
    }
  }
  if (/^https?:\/\/(www\.|player\.)?vimeo\.com\//i.test(url)) {
    const idMatch = /(\d{6,})/.exec(url);
    if (idMatch?.[1]) {
      return {
        type: 'vimeo',
        src: `https://player.vimeo.com/video/${idMatch[1]}?autoplay=1`,
      };
    }
  }
  if (/\.(mp3|wav|ogg|m4a|aac)(\?.*)?$/i.test(url)) {
    return { type: 'audio', src: url };
  }
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(url) || url.startsWith('/api/uploads/')) {
    return { type: 'video', src: url };
  }
  return { type: 'none', src: '' };
}

export default function MediaPreviewModal({
  item,
  onClose,
  onBookTrial,
  zIndexClass = 'z-[60]',
}: MediaPreviewModalProps) {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [item, onClose]);

  if (!item) return null;

  const resolved = toSafeEmbedUrl(item.mediaUrl);
  const isTilawat = item.kind === 'tilawat';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/65 backdrop-blur-xs p-2.5 sm:p-4 overflow-y-auto`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl sm:rounded-3xl border border-[#C28E2B]/55 bg-white shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="bg-[#0B3B2E] text-white px-5 py-4 sm:px-6 sm:py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
              {isTilawat ? 'Quran Recitation Sample (Tilawat)' : 'Live Teaching Method Demo'} ·{' '}
              {item.instructorName}
            </p>
            <h3 className="text-base sm:text-lg font-bold text-white truncate mt-0.5">
              {item.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close media popup"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Embedded In-Page Player Surface */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">
          {resolved.type === 'youtube' || resolved.type === 'vimeo' ? (
            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-[var(--border)]">
              <iframe
                src={resolved.src}
                title={item.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : resolved.type === 'video' ? (
            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-[var(--border)]">
              <video
                src={resolved.src}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            </div>
          ) : resolved.type === 'audio' ? (
            <div className="rounded-2xl border border-[#C28E2B]/40 bg-[#FAF7EF] p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#0B3B2E] text-[#F5D68E] flex items-center justify-center shrink-0">
                  <Volume2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--foreground)]">
                    {item.subtitle || item.title}
                  </p>
                  {item.durationLabel && (
                    <p className="text-xs text-[var(--muted-foreground)] tabular-nums">
                      Duration: {item.durationLabel}
                    </p>
                  )}
                </div>
              </div>
              <audio src={resolved.src} controls autoPlay className="w-full" />
            </div>
          ) : (
            /* Rich In-Page Academy Sample Card when no external video/audio URL is uploaded yet */
            <div className="rounded-2xl border border-[#C28E2B]/45 bg-[#08261E] text-white p-6 sm:p-7 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#F5D68E] text-[#08261E] flex items-center justify-center shrink-0">
                    {isTilawat ? (
                      <Headphones className="w-6 h-6" aria-hidden="true" />
                    ) : (
                      <Play className="w-6 h-6" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#F5D68E]">
                      {item.subtitle || (isTilawat ? 'Tarteel Audio Sample' : 'Interactive 1-on-1 Lesson')}
                    </p>
                    <h4 className="text-lg font-bold text-white">{item.title}</h4>
                  </div>
                </div>
                {item.durationLabel && (
                  <span className="text-xs font-semibold text-[#F5D68E] tabular-nums shrink-0">
                    {item.durationLabel}
                  </span>
                )}
              </div>

              {isTilawat ? (
                <div className="rounded-xl bg-white/8 border border-white/15 p-4 space-y-2">
                  <p lang="ar" className="font-uthmani text-2xl sm:text-3xl text-[#F5D68E] text-right">
                    قَدْ أَفْلَحَ الْمُؤْمِنُونَ ۝ الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ
                  </p>
                  <p className="text-xs text-white/80 leading-relaxed">
                    Experience calm Tajweed pacing, crystal-clear Makharij articulation, and live
                    recitation modeling with {item.instructorName} during your free 1-on-1 trial session.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-white/8 border border-white/15 p-4 space-y-2 text-xs sm:text-sm text-white/85">
                  <p className="font-semibold text-[#F5D68E] inline-flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Inside the Live Digital Pen Tablet Lesson</span>
                  </p>
                  <p className="leading-relaxed">
                    During this session with {item.instructorName}, rules are highlighted live on screen
                    with color-coded Tajweed markers and English explanation tailored to students in the
                    USA, UK, Canada, Singapore, Australia, and Europe.
                  </p>
                </div>
              )}
            </div>
          )}

          {item.description && (
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              {item.description}
            </p>
          )}

          <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--muted-foreground)]">
              Want to experience {item.instructorName} live 1-on-1?
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--foreground)] border border-[var(--border)] rounded-xl hover:bg-[var(--secondary)] cursor-pointer"
              >
                Close
              </button>
              {onBookTrial && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBookTrial();
                  }}
                  className="px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl cursor-pointer"
                >
                  Book Free Trial Class
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
