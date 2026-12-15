import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  FileArchive,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';

export interface ContentSyncItemRef {
  id: string;
  label: string;
}

export interface ContentSyncSummary {
  blogs: ContentSyncItemRef[];
  selfPacedCourses: ContentSyncItemRef[];
  ebooks: ContentSyncItemRef[];
  interactiveCourses: ContentSyncItemRef[];
  videos: ContentSyncItemRef[];
  featuredTeachers: ContentSyncItemRef[];
  customPages: ContentSyncItemRef[];
}

interface StorageStatsResponse {
  ok?: boolean;
  stats?: {
    dbBytes: number;
    uploadsBytes: number;
    totalBytes: number;
    uploadFileCount: number;
    counts: {
      users: number;
      leads: number;
      blogs?: number;
      selfPacedCourses?: number;
      ebooks?: number;
      interactiveCourses?: number;
      videos?: number;
    };
  };
}

interface MergeResultResponse {
  ok?: boolean;
  error?: string;
  result?: {
    conflictMode: 'skip_existing' | 'update_matching';
    totalAdded: number;
    totalUpdated: number;
    totalSkipped: number;
    uploadedFilesAdded: number;
    breakdown: Record<string, { added: number; updated: number; skipped: number }>;
  };
}

type CategoryKey = keyof ContentSyncSummary;

const CATEGORY_LABELS: Array<{ key: CategoryKey; label: string }> = [
  { key: 'blogs', label: 'Blogs & Categories' },
  { key: 'selfPacedCourses', label: 'Recorded Courses' },
  { key: 'ebooks', label: 'eBooks & Guides' },
  { key: 'interactiveCourses', label: 'Interactive Learning Apps' },
  { key: 'videos', label: 'Videos' },
  { key: 'featuredTeachers', label: 'Featured Teachers' },
  { key: 'customPages', label: 'Custom Pages' },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface AdminBackupAndSyncPanelProps {
  token: string;
  contentSummary?: ContentSyncSummary;
  onContentSynced?: () => void;
  onStatusMessage: (msg: string) => void;
}

export function AdminBackupAndSyncPanel({
  token,
  contentSummary,
  onContentSynced,
  onStatusMessage,
}: AdminBackupAndSyncPanelProps) {
  const [stats, setStats] = useState<StorageStatsResponse['stats'] | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const [isDownloadingFull, setIsDownloadingFull] = useState(false);
  const [isExportingContent, setIsExportingContent] = useState(false);
  const [isImportingContent, setIsImportingContent] = useState(false);

  const [selectedCategories, setSelectedCategories] = useState<Record<CategoryKey, boolean>>({
    blogs: true,
    selfPacedCourses: true,
    ebooks: true,
    interactiveCourses: true,
    videos: true,
    featuredTeachers: false,
    customPages: false,
  });

  const [showItemPicker, setShowItemPicker] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<Record<CategoryKey, string[]>>({
    blogs: [],
    selfPacedCourses: [],
    ebooks: [],
    interactiveCourses: [],
    videos: [],
    featuredTeachers: [],
    customPages: [],
  });

  const [conflictMode, setConflictMode] = useState<'skip_existing' | 'update_matching'>(
    'skip_existing'
  );
  const [selectedZipFile, setSelectedZipFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    details?: string[];
  } | null>(null);

  const loadStorageStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await fetch('/api/admin/storage-stats', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as StorageStatsResponse;
      if (res.ok && data.ok && data.stats) {
        setStats(data.stats);
      }
    } catch {
      // ignore transient stats error
    } finally {
      setLoadingStats(false);
    }
  }, [token]);

  useEffect(() => {
    void loadStorageStats();
  }, [loadStorageStats]);

  const triggerZipDownload = async (res: Response, fallbackFilename: string) => {
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = /filename="([^"]+)"/i.exec(disposition);
    const filename = match?.[1] || fallbackFilename;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadFullBackup = async () => {
    setIsDownloadingFull(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/export-zip?scope=all', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: 'Could not generate full backup ZIP.' });
        return;
      }
      await triggerZipDownload(
        res,
        `alfurqan-full-backup-${new Date().toISOString().slice(0, 10)}.zip`
      );
      setFeedback({
        type: 'ok',
        text: 'Full Live Backup ZIP downloaded (includes academy database, CSV sheets, and uploaded files).',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Network error while downloading full backup.' });
    } finally {
      setIsDownloadingFull(false);
    }
  };

  const handleExportContentOnly = async () => {
    const enabledCategories = (Object.keys(selectedCategories) as CategoryKey[]).filter(
      (k) => selectedCategories[k]
    );
    if (enabledCategories.length === 0) {
      setFeedback({ type: 'err', text: 'Select at least one content category to export.' });
      return;
    }

    setIsExportingContent(true);
    setFeedback(null);
    try {
      const payloadSelectedIds: Partial<Record<CategoryKey, string[]>> = {};
      if (showItemPicker) {
        for (const cat of enabledCategories) {
          if (selectedItemIds[cat].length > 0) {
            payloadSelectedIds[cat] = selectedItemIds[cat];
          }
        }
      }

      const res = await fetch('/api/admin/export-content-zip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          categories: enabledCategories,
          selectedIds: payloadSelectedIds,
        }),
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: 'Could not export Content Pack ZIP.' });
        return;
      }
      await triggerZipDownload(
        res,
        `alfurqan-content-pack-${new Date().toISOString().slice(0, 10)}.zip`
      );
      setFeedback({
        type: 'ok',
        text: 'Content Pack ZIP downloaded! It contains only your selected blogs/courses/eBooks and their images — zero student or fee records.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Network error while exporting content pack.' });
    } finally {
      setIsExportingContent(false);
    }
  };

  const handleImportContentPack = async () => {
    if (!selectedZipFile) {
      setFeedback({ type: 'err', text: 'Please choose an alfurqan-content-pack-*.zip file first.' });
      return;
    }
    if (selectedZipFile.size > 26 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'ZIP file must be 26 MB or smaller.' });
      return;
    }

    setIsImportingContent(true);
    setFeedback(null);
    try {
      const zipBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read ZIP file.'));
        reader.readAsDataURL(selectedZipFile);
      });

      const res = await fetch('/api/admin/import-content-zip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          zipBase64,
          conflictMode,
        }),
      });
      const data = (await res.json()) as MergeResultResponse;
      if (!res.ok || !data.ok || !data.result) {
        setFeedback({
          type: 'err',
          text: data.error || 'Could not merge Content Pack ZIP.',
        });
        return;
      }

      const r = data.result;
      const summaryLine = `Safe Content Merge Complete: ${r.totalAdded} added, ${r.totalSkipped} skipped (already live), ${r.totalUpdated} updated, ${r.uploadedFilesAdded} media files added. Students, fees, and leads were untouched.`;
      const details = Object.entries(r.breakdown)
        .filter(([, counts]) => counts.added + counts.updated + counts.skipped > 0)
        .map(
          ([key, counts]) =>
            `${key}: +${counts.added} new, ${counts.skipped} kept existing, ${counts.updated} updated`
        );

      setFeedback({
        type: 'ok',
        text: summaryLine,
        details,
      });
      setSelectedZipFile(null);
      onStatusMessage(summaryLine);
      void loadStorageStats();
      onContentSynced?.();
    } catch {
      setFeedback({ type: 'err', text: 'Failed to upload or parse the Content Pack ZIP.' });
    } finally {
      setIsImportingContent(false);
    }
  };

  const toggleItemSelection = (cat: CategoryKey, id: string) => {
    setSelectedItemIds((prev) => {
      const current = prev[cat];
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      return { ...prev, [cat]: next };
    });
  };

  return (
    <section className="rounded-xl border border-[var(--border)] bg-white p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#FAF7EF] border border-[#C28E2B]/30 flex items-center justify-center shrink-0">
            <Archive className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--foreground)]">
              Backup &amp; Safe Content Sync (AI Studio ↔ Live VPS)
            </h3>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Download full backups for safety, or safely merge blogs, courses, eBooks &amp; media without ever overwriting live students or fee records.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadStorageStats()}
          disabled={loadingStats}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[#FAF7EF] hover:bg-[#F3ECD9] text-[var(--foreground)] cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh Storage</span>
        </button>
      </div>

      {/* Live Storage Summary Strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-[var(--muted-foreground)] font-medium">Database Size</p>
            <p className="text-sm font-bold text-[var(--primary)] mt-0.5">
              {formatBytes(stats.dbBytes)}
            </p>
          </div>
          <div className="p-3 rounded-lg border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-[var(--muted-foreground)] font-medium">Uploaded Media</p>
            <p className="text-sm font-bold text-[var(--primary)] mt-0.5">
              {formatBytes(stats.uploadsBytes)} ({stats.uploadFileCount} files)
            </p>
          </div>
          <div className="p-3 rounded-lg border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-[var(--muted-foreground)] font-medium">Students &amp; Staff</p>
            <p className="text-sm font-bold text-[var(--foreground)] mt-0.5">
              {stats.counts.users} accounts · {stats.counts.leads} leads
            </p>
          </div>
          <div className="p-3 rounded-lg border border-[var(--border)] bg-[#FAF7EF]">
            <p className="text-[var(--muted-foreground)] font-medium">Published Content</p>
            <p className="text-sm font-bold text-[var(--foreground)] mt-0.5">
              {stats.counts.blogs ?? 0} blogs · {stats.counts.ebooks ?? 0} eBooks ·{' '}
              {(stats.counts.selfPacedCourses ?? 0) + (stats.counts.interactiveCourses ?? 0)} courses
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Full Live Backup */}
        <div className="rounded-xl border border-[var(--border)] bg-[#FAF7EF] p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--primary)]">
              <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>1. Download Live Full Backup (.zip)</span>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
              Downloads your complete database (students, fees, invoices, attendance, blogs, courses) + CSV sheets + all uploaded media for weekly archival or VPS migration.
            </p>
            <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
              Use for live server backups only — never overwrite a live server with AI Studio test data.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleDownloadFullBackup()}
            disabled={isDownloadingFull}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-white cursor-pointer disabled:opacity-60"
          >
            {isDownloadingFull ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isDownloadingFull ? 'Preparing Backup...' : 'Download Full Backup (.zip)'}</span>
          </button>
        </div>

        {/* Card 2: Export Content Only */}
        <div className="rounded-xl border border-[var(--border)] bg-[#FAF7EF] p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--primary)]">
              <FileArchive className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>2. Export Content Only (.zip)</span>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
              Packages ONLY your selected content &amp; pictures from this environment — zero student, fee, or lead data included.
            </p>

            <div className="grid grid-cols-1 gap-1.5 pt-1">
              {CATEGORY_LABELS.map(({ key, label }) => {
                const count = contentSummary?.[key]?.length;
                return (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 text-xs text-[var(--foreground)] cursor-pointer select-none"
                  >
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedCategories[key]}
                        onChange={(e) =>
                          setSelectedCategories((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="rounded border-[var(--border)] text-[var(--primary)]"
                      />
                      <span>{label}</span>
                    </span>
                    {typeof count === 'number' && (
                      <span className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                        ({count})
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {contentSummary && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowItemPicker((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  {showItemPicker ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {showItemPicker
                      ? 'Hide specific item picker'
                      : 'Optional: Pick only specific new blogs / eBooks'}
                  </span>
                </button>

                {showItemPicker && (
                  <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-[var(--border)] bg-white p-2.5 space-y-2 text-[11px]">
                    <p className="text-[var(--muted-foreground)]">
                      Leave empty in a category to include all items from it, or tick only specific new items:
                    </p>
                    {CATEGORY_LABELS.filter(({ key }) => selectedCategories[key]).map(
                      ({ key, label }) => {
                        const list = contentSummary[key] || [];
                        if (list.length === 0) return null;
                        return (
                          <div key={key} className="space-y-1">
                            <p className="font-bold text-[var(--primary)]">{label}</p>
                            {list.map((item) => (
                              <label
                                key={item.id}
                                className="flex items-center gap-1.5 cursor-pointer text-[var(--foreground)]"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedItemIds[key].includes(item.id)}
                                  onChange={() => toggleItemSelection(key, item.id)}
                                />
                                <span className="truncate">{item.label}</span>
                              </label>
                            ))}
                          </div>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleExportContentOnly()}
            disabled={isExportingContent}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg border border-[var(--primary)] bg-white hover:bg-[#FFF9E8] text-[var(--primary)] cursor-pointer disabled:opacity-60"
          >
            {isExportingContent ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {isExportingContent ? 'Packaging Content...' : 'Export Content Pack (.zip)'}
            </span>
          </button>
        </div>

        {/* Card 3: Safe Merge Content Pack */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>3. Safe Merge Content (.zip)</span>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
              Upload an exported Content Pack on your Live Website. Real students, fees, payments, and classes are NEVER touched.
            </p>

            <div className="space-y-2 pt-1 text-xs">
              <label className="flex items-start gap-2 cursor-pointer p-2 rounded-lg border border-emerald-200 bg-white">
                <input
                  type="radio"
                  name="contentConflictMode"
                  checked={conflictMode === 'skip_existing'}
                  onChange={() => setConflictMode('skip_existing')}
                  className="mt-0.5"
                />
                <span>
                  <strong className="block text-emerald-900">
                    Safe Merge: Add New Only (Recommended)
                  </strong>
                  <span className="text-[11px] text-[var(--muted-foreground)]">
                    Old blogs/courses already on Live VPS are skipped (no clash, live edits stay safe).
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2 cursor-pointer p-2 rounded-lg border border-[var(--border)] bg-white">
                <input
                  type="radio"
                  name="contentConflictMode"
                  checked={conflictMode === 'update_matching'}
                  onChange={() => setConflictMode('update_matching')}
                  className="mt-0.5"
                />
                <span>
                  <strong className="block text-[var(--foreground)]">
                    Update Matching + Add New
                  </strong>
                  <span className="text-[11px] text-[var(--muted-foreground)]">
                    Overwrites matching blog/course IDs with the uploaded pack and adds new items.
                  </span>
                </span>
              </label>
            </div>

            <div className="pt-1">
              <input
                type="file"
                accept=".zip,application/zip"
                onChange={(e) => setSelectedZipFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-[var(--foreground)] file:mr-2.5 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[var(--border)] file:text-xs file:font-semibold file:bg-white file:text-[var(--primary)] hover:file:bg-[#FAF7EF] cursor-pointer"
              />
              {selectedZipFile && (
                <p className="text-[11px] text-emerald-800 mt-1 font-medium truncate">
                  Selected: {selectedZipFile.name} ({formatBytes(selectedZipFile.size)})
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleImportContentPack()}
            disabled={isImportingContent || !selectedZipFile}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer disabled:opacity-60"
          >
            {isImportingContent ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {isImportingContent ? 'Merging Safely...' : 'Upload & Safe Merge Content'}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs sm:text-sm space-y-1.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2 font-semibold">
            {feedback.type === 'ok' && (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
          {feedback.details && feedback.details.length > 0 && (
            <ul className="list-disc list-inside text-xs opacity-90 pl-6 space-y-0.5">
              {feedback.details.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
