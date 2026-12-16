import {
  ArrowLeft,
  ChevronRight,
  Globe,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';

export interface PortalMenuNode {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  /** Optional subtle group heading rendered above this item inside a menu level */
  groupLabel?: string;
  selectKey?: string;
  onSelect?: () => void;
  children?: PortalMenuNode[];
}

export type PortalSubMenuItem = PortalMenuNode;

interface PortalWorkspaceLayoutProps {
  title: string;
  nodes: PortalMenuNode[];
  activeKey: string;
  /** Compact icon bell for mobile/tablet top sticky bar (lg:hidden) */
  headerNotificationSlot?: ReactNode;
  /** Desktop & drawer Alerts control (expanded or collapsed) */
  renderSidebarNotification?: (collapsed: boolean) => ReactNode;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onViewWebsite?: () => void;
  onSignOut?: () => void;
  footerSlot?: ReactNode;
  workspaceRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

function findPathToSelectKey(
  nodes: PortalMenuNode[],
  targetKey: string,
  prefix: string[] = []
): { path: string[]; leafLabel: string } | null {
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      const childMatch = findPathToSelectKey(node.children, targetKey, [...prefix, node.id]);
      if (childMatch) return childMatch;
    }
    if (node.selectKey === targetKey) {
      return { path: prefix, leafLabel: node.label };
    }
  }
  return null;
}

function hasActiveDescendant(node: PortalMenuNode, targetKey: string): boolean {
  if (node.selectKey === targetKey) return true;
  if (!node.children || node.children.length === 0) return false;
  return node.children.some((child) => hasActiveDescendant(child, targetKey));
}

function resolveFolderTrail(nodes: PortalMenuNode[], stack: string[]): PortalMenuNode[] {
  const trail: PortalMenuNode[] = [];
  let levelNodes = nodes;
  for (const folderId of stack) {
    const found = levelNodes.find(
      (n) => n.id === folderId && n.children && n.children.length > 0
    );
    if (!found || !found.children) break;
    trail.push(found);
    levelNodes = found.children;
  }
  return trail;
}

export default function PortalWorkspaceLayout({
  title,
  nodes,
  activeKey,
  headerNotificationSlot,
  renderSidebarNotification,
  onRefresh,
  isRefreshing = false,
  onViewWebsite,
  onSignOut,
  footerSlot,
  workspaceRef,
  children,
}: PortalWorkspaceLayoutProps) {
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeMatch = useMemo(
    () => findPathToSelectKey(nodes, activeKey),
    [nodes, activeKey]
  );

  const [navStack, setNavStack] = useState<string[]>(() => activeMatch?.path ?? []);
  const prevActiveKeyRef = useRef<string>(activeKey);
  const suppressAutoSyncRef = useRef(false);

  // Sync drill-down stack ONLY when activeKey changes from outside the sidebar
  useEffect(() => {
    if (prevActiveKeyRef.current !== activeKey) {
      prevActiveKeyRef.current = activeKey;
      if (suppressAutoSyncRef.current) {
        suppressAutoSyncRef.current = false;
        return;
      }
      setNavStack(activeMatch?.path ?? []);
    }
  }, [activeKey, activeMatch]);

  // Close mobile/tablet drawer on Escape and prevent background scroll while open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  const folderTrail = useMemo(
    () => resolveFolderTrail(nodes, navStack),
    [nodes, navStack]
  );

  const currentFolder =
    folderTrail.length > 0 ? folderTrail[folderTrail.length - 1] : null;
  const parentFolder =
    folderTrail.length > 1 ? folderTrail[folderTrail.length - 2] : null;
  const currentItems = currentFolder?.children ?? nodes;

  const handleBackStep = () => {
    setNavStack((prev) => prev.slice(0, -1));
  };

  const renderMenuBody = (opts: { collapsed: boolean; isMobileDrawer: boolean }) => {
    const { collapsed, isMobileDrawer } = opts;
    const backLabel = parentFolder ? `Back to ${parentFolder.label}` : 'Back to Main Menu';

    return (
      <div className="flex flex-col shrink-0">
        {currentFolder && (
          <>
            <button
              type="button"
              onClick={handleBackStep}
              title={backLabel}
              aria-label={backLabel}
              className={`w-full shrink-0 flex items-center ${
                collapsed ? 'justify-center px-2' : 'justify-start gap-2 px-3'
              } py-2.5 mb-2 text-xs sm:text-sm font-bold text-[var(--primary)] bg-[#FFF9E8] hover:bg-[#F5E7BC]/70 border border-[#C28E2B]/45 rounded-xl transition-colors cursor-pointer`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && (
                <span className="text-left break-words leading-snug">{backLabel}</span>
              )}
            </button>

            {!collapsed && (
              <div className="px-3 py-2 mb-2 border-b border-[#F5E7BC] shrink-0">
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8C6218]">
                  <button
                    type="button"
                    onClick={() => setNavStack([])}
                    className="hover:underline cursor-pointer"
                  >
                    Main
                  </button>
                  {folderTrail.map((crumb, idx) => {
                    const isLast = idx === folderTrail.length - 1;
                    return (
                      <span key={crumb.id} className="inline-flex items-center gap-1 min-w-0 max-w-full">
                        <span aria-hidden="true">/</span>
                        {isLast ? (
                          <span className="text-[#6F4C10] break-words">{crumb.label}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setNavStack(folderTrail.slice(0, idx + 1).map((f) => f.id))
                            }
                            className="hover:underline cursor-pointer text-left break-words"
                          >
                            {crumb.label}
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
                <p className="text-sm font-bold text-[var(--foreground)] break-words leading-snug mt-0.5">
                  {currentFolder.label}
                </p>
              </div>
            )}
          </>
        )}

        <nav
          aria-label={currentFolder ? `${currentFolder.label} menu` : 'Portal main menu'}
          className="flex flex-col gap-1.5 shrink-0"
        >
          {currentItems.map((node) => {
            const hasChildren = Boolean(node.children && node.children.length > 0);
            const isDirectActive = Boolean(node.selectKey && node.selectKey === activeKey);
            const isDescendantActive =
              hasChildren && !isDirectActive && hasActiveDescendant(node, activeKey);
            const IconComp = node.icon;

            return (
              <Fragment key={node.id}>
                {!collapsed && node.groupLabel && (
                  <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8C6218] border-t border-[#F5E7BC]/80 mt-1.5">
                    {node.groupLabel}
                  </p>
                )}
                <button
                  type="button"
                  title={collapsed ? node.label : undefined}
                  onClick={() => {
                    if (hasChildren) {
                      if (node.onSelect) {
                        suppressAutoSyncRef.current = true;
                        node.onSelect();
                      }
                      setNavStack((prev) => [...prev, node.id]);
                    } else {
                      if (node.onSelect) {
                        suppressAutoSyncRef.current = true;
                        node.onSelect();
                      }
                      if (isMobileDrawer) {
                        setMobileOpen(false);
                      }
                    }
                  }}
                  className={`relative w-full shrink-0 flex items-center ${
                    collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2.5 px-3 py-2.5'
                  } rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    isDirectActive
                      ? 'bg-[var(--primary)] text-white border border-[#C28E2B]/60 shadow-xs'
                      : isDescendantActive
                        ? 'bg-[#EEF7F3] text-[var(--primary)] border border-[var(--primary)]/30'
                        : 'text-[var(--foreground)] hover:bg-[#FFF9E8]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
                    <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {!collapsed && (
                      <span className="text-left text-wrap whitespace-normal break-words leading-snug">
                        {node.label}
                      </span>
                    )}
                  </span>

                  {!collapsed && (
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      {node.badge !== undefined && node.badge !== 0 && (
                        <span
                          className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                            isDirectActive
                              ? 'bg-[#C28E2B] text-white'
                              : 'bg-[#F5E7BC] text-[#8C6218]'
                          }`}
                        >
                          {node.badge}
                        </span>
                      )}
                      {hasChildren && (
                        <ChevronRight
                          className={`w-4 h-4 ${
                            isDescendantActive ? 'text-[var(--primary)]' : 'text-[#8C6218]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  )}

                  {collapsed && node.badge !== undefined && node.badge !== 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-sm bg-[#C28E2B]"
                    />
                  )}
                </button>
              </Fragment>
            );
          })}
        </nav>
      </div>
    );
  };

  const renderSidebarActions = (collapsed: boolean, isMobileDrawer = false) => {
    const hasActions = Boolean(
      renderSidebarNotification || onRefresh || onViewWebsite || onSignOut
    );
    if (!hasActions) return null;

    return (
      <div className="mt-4 pt-3 border-t border-[#F5E7BC] space-y-1.5 shrink-0">
        {!collapsed && (
          <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8C6218]">
            Portal Controls
          </p>
        )}

        <div className={collapsed ? 'flex flex-col items-center gap-1.5' : 'flex flex-col gap-1.5'}>
          {renderSidebarNotification && (
            <div className={collapsed ? 'flex justify-center' : 'w-full'}>
              {renderSidebarNotification(collapsed)}
            </div>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={() => {
                onRefresh();
                if (isMobileDrawer) setMobileOpen(false);
              }}
              disabled={isRefreshing}
              title="Refresh Data"
              aria-label="Refresh portal data"
              className={`${
                collapsed
                  ? 'w-9 h-9 justify-center p-0'
                  : 'w-full justify-start gap-2.5 px-3 py-2 text-xs font-semibold'
              } inline-flex items-center rounded-xl border border-slate-200 bg-white hover:bg-[#FFF9E8] hover:border-[#C28E2B]/60 text-[var(--foreground)] transition-colors cursor-pointer disabled:opacity-60`}
            >
              <RefreshCw
                className={`w-4 h-4 text-[var(--primary)] shrink-0 ${
                  isRefreshing ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              {!collapsed && <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>}
            </button>
          )}

          {onViewWebsite && (
            <button
              type="button"
              onClick={() => {
                onViewWebsite();
                if (isMobileDrawer) setMobileOpen(false);
              }}
              title="View Live Website"
              aria-label="View Live Website"
              className={`${
                collapsed
                  ? 'w-9 h-9 justify-center p-0'
                  : 'w-full justify-start gap-2.5 px-3 py-2 text-xs font-semibold'
              } inline-flex items-center rounded-xl border border-slate-200 bg-white hover:bg-[#FFF9E8] hover:border-[#C28E2B]/60 text-[var(--primary)] transition-colors cursor-pointer`}
            >
              <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>View Live Website</span>}
            </button>
          )}

          {onSignOut && (
            <button
              type="button"
              onClick={() => {
                if (isMobileDrawer) setMobileOpen(false);
                onSignOut();
              }}
              title="Sign Out"
              aria-label="Sign Out"
              className={`${
                collapsed
                  ? 'w-9 h-9 justify-center p-0'
                  : 'w-full justify-start gap-2.5 px-3 py-2 text-xs font-bold'
              } inline-flex items-center rounded-xl border border-[#C28E2B]/50 bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E] transition-colors cursor-pointer`}
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-full max-w-full">
      {/* Mobile & Tablet Flush Sticky Top Bar (< 1280px / xl:hidden):
          Active on all phones, portrait tablets (768px-834px), and landscape rotated tablets (1024px-1279px).
          Left [Menu] button + Right [Alerts] [Refresh] [Sign Out] icons ONLY (zero text clutter). */}
      <div className="xl:hidden sticky top-0 z-40 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2 sm:py-2.5 mb-4 flex items-center justify-between gap-3 border-b border-[#C28E2B]/40 bg-white/95 backdrop-blur-sm shadow-sm">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open portal navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-xl transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>Menu</span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          {headerNotificationSlot}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh"
              aria-label="Refresh portal data"
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-[#FFF9E8] hover:border-[#C28E2B]/60 text-[var(--primary)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-9 h-9 rounded-xl border border-[#C28E2B]/50 bg-[#F5D68E] hover:bg-[#E7C26E] text-[#08261E] flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Left Slide-Out Drawer (< 1280px / xl:hidden):
          Closes automatically when clicking backdrop or selecting a leaf item. */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 xl:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} drawer`}
        >
          {/* Backdrop: tapping anywhere outside the left drawer hides it immediately */}
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            aria-hidden="true"
          />

          <aside className="relative z-10 w-72 sm:w-80 max-w-[85vw] h-full bg-white border-r border-[#C28E2B]/50 shadow-2xl p-3.5 flex flex-col overflow-y-auto gold-scrollbar">
            <div className="flex items-center justify-between gap-2 px-2 pb-3 mb-2 border-b border-[#F5E7BC] shrink-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218] break-words">
                {title}
              </p>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close portal menu"
                className="w-9 h-9 rounded-lg border border-[var(--border)] bg-white hover:bg-[#FFF9E8] text-[var(--foreground)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {renderMenuBody({ collapsed: false, isMobileDrawer: true })}

            {renderSidebarActions(false, true)}

            {footerSlot && (
              <div className="mt-4 pt-3 border-t border-[#F5E7BC] shrink-0">{footerSlot}</div>
            )}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Collapsible Left Sidebar + Workspace Pane (>= 1280px / xl:flex) */}
      <div className="flex flex-col xl:flex-row gap-6 items-start w-full min-w-0">
        <aside
          className={`hidden xl:flex xl:flex-col shrink-0 rounded-2xl border border-[#C28E2B]/45 bg-white p-3.5 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto gold-scrollbar shadow-sm transition-[width] duration-200 ${
            desktopCollapsed ? 'xl:w-[76px]' : 'xl:w-64'
          }`}
        >
          {/* Desktop Sidebar Header + Collapse/Expand Toggle */}
          <div
            className={`flex items-center shrink-0 ${
              desktopCollapsed ? 'justify-center' : 'justify-between gap-2 px-2'
            } pb-2.5 mb-2 border-b border-[#F5E7BC]`}
          >
            {!desktopCollapsed && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218] break-words">
                {title}
              </p>
            )}
            <button
              type="button"
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              aria-label={desktopCollapsed ? 'Expand sidebar menu' : 'Collapse sidebar menu'}
              title={desktopCollapsed ? 'Expand sidebar menu' : 'Collapse sidebar menu'}
              className="w-8 h-8 rounded-lg border border-[var(--border)] bg-[#FFFDF7] hover:border-[#C28E2B] hover:bg-[#FFF5DF] text-[var(--primary)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {renderMenuBody({ collapsed: desktopCollapsed, isMobileDrawer: false })}

          {renderSidebarActions(desktopCollapsed, false)}

          {!desktopCollapsed && footerSlot && (
            <div className="mt-4 pt-4 border-t border-[#F5E7BC] shrink-0">{footerSlot}</div>
          )}
        </aside>

        {/* Main Portal Content Area (Guaranteed full width & zero horizontal blowout) */}
        <main ref={workspaceRef} className="flex-1 min-w-0 w-full max-w-full space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
