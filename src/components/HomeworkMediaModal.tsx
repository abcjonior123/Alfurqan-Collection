import { ExternalLink, FileText, Film, Image as ImageIcon, X } from 'lucide-react';
import { useEffect } from 'react';

export interface HomeworkMediaTarget {
  kind: 'video' | 'image' | 'pdf';
  url: string;
  title: string;
}

interface HomeworkMediaModalProps {
  media: HomeworkMediaTarget | null;
  onClose: () => void;
}

function safeHttpsOrUploadUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\/api\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function resolveEmbeddedVideo(
  rawUrl: string
): { mode: 'iframe' | 'html5' | 'external-fallback'; src: string } {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') {
      return { mode: 'external-fallback', src: '' };
    }
    const host = u.hostname.toLowerCase();

    // YouTube
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      let videoId = '';
      if (host.includes('youtu.be')) {
        videoId = u.pathname.replace(/^\//, '').split('/')[0] || '';
      } else if (u.pathname.startsWith('/shorts/')) {
        videoId = u.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else if (u.pathname.startsWith('/embed/')) {
        videoId = u.pathname.split('/embed/')[1]?.split('/')[0] || '';
      } else {
        videoId = u.searchParams.get('v') || '';
      }
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          mode: 'iframe',
          src: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
        };
      }
    }

    // Vimeo
    if (host.includes('vimeo.com')) {
      const segments = u.pathname.split('/').filter(Boolean);
      const id = segments[segments.length - 1] || '';
      if (/^\d{5,15}$/.test(id)) {
        return {
          mode: 'iframe',
          src: `https://player.vimeo.com/video/${id}`,
        };
      }
    }

    // Loom
    if (host.includes('loom.com')) {
      const match = /\/(?:share|embed)\/([a-zA-Z0-9]+)/.exec(u.pathname);
      if (match?.[1]) {
        return {
          mode: 'iframe',
          src: `https://www.loom.com/embed/${match[1]}`,
        };
      }
    }

    // Google Drive preview
    if (host === 'drive.google.com') {
      const match = /\/file\/d\/([a-zA-Z0-9_-]+)/.exec(u.pathname);
      if (match?.[1]) {
        return {
          mode: 'iframe',
          src: `https://drive.google.com/file/d/${match[1]}/preview`,
        };
      }
    }

    // Direct HTML5 video files
    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(u.pathname)) {
      return { mode: 'html5', src: u.toString() };
    }

    return { mode: 'iframe', src: u.toString() };
  } catch {
    return { mode: 'external-fallback', src: '' };
  }
}

export default function HomeworkMediaModal({
  media,
  onClose,
}: HomeworkMediaModalProps) {
  useEffect(() => {
    if (!media) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [media, onClose]);

  if (!media) return null;
  const safeUrl = safeHttpsOrUploadUrl(media.url);
  if (!safeUrl) return null;

  const videoInfo = media.kind === 'video' ? resolveEmbeddedVideo(safeUrl) : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={media.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl rounded-2xl bg-white border border-[#C28E2B]/40 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-[var(--primary)] text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {media.kind === 'video' ? (
              <Film className="w-4 h-4 text-[#F5D68E] shrink-0" aria-hidden="true" />
            ) : media.kind === 'pdf' ? (
              <FileText className="w-4 h-4 text-[#F5D68E] shrink-0" aria-hidden="true" />
            ) : (
              <ImageIcon className="w-4 h-4 text-[#F5D68E] shrink-0" aria-hidden="true" />
            )}
            <h3 className="text-sm sm:text-base font-bold truncate">{media.title}</h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-[#F5D68E] whitespace-nowrap"
            >
              <span>Open Tab</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              aria-label="Close media popup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-[#FAF9F5] overflow-auto flex-1 flex flex-col items-center justify-center">
          {media.kind === 'image' && (
            <img
              src={safeUrl}
              alt={media.title}
              className="max-w-full max-h-[75vh] rounded-xl border border-[var(--border)] bg-white object-contain shadow-sm"
            />
          )}

          {media.kind === 'pdf' && (
            <iframe
              src={safeUrl}
              title={media.title}
              className="w-full h-[72vh] rounded-xl border border-[var(--border)] bg-white"
            />
          )}

          {media.kind === 'video' && videoInfo && (
            <>
              {videoInfo.mode === 'html5' && (
                <video
                  src={videoInfo.src}
                  controls
                  playsInline
                  autoPlay
                  className="w-full max-h-[72vh] rounded-xl bg-black shadow-sm"
                />
              )}
              {videoInfo.mode === 'iframe' && (
                <div className="w-full aspect-video rounded-xl overflow-hidden bg-black shadow-sm">
                  <iframe
                    src={videoInfo.src}
                    title={media.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                    className="w-full h-full border-0"
                  />
                </div>
              )}
              {videoInfo.mode === 'external-fallback' && (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-[var(--muted-foreground)]">
                    This resource cannot be embedded inside the frame. Open it directly below:
                  </p>
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--primary)] text-white text-xs font-bold"
                  >
                    <span>Open Resource</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
