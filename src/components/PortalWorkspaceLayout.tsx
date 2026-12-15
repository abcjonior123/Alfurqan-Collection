import {
  ArrowLeft,
  ChevronRight,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode, type RefObject } from 'react';

export interface PortalSubMenuItem {
  key: string;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  onSelect: () => void;
}

export interface PortalMenuNode {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number | string;
  selectKey?: string;
  onSelect?: () => void;
  children?: PortalSubMenuItem[];
}

interface PortalWorkspaceLayoutProps {
  title: string;
  nodes: PortalMenuNode[];
  activeKey: string;
  footerSlot?: ReactNode;
  workspaceRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

export default function PortalWorkspaceLayout({
  title,
  nodes,
  activeKey,
  footerSlot,
  workspaceRef,
  children,
}: PortalWorkspaceLayoutProps) {
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeMatch = useMemo(() => {
    for (const node of nodes) {
      if (node.children && node.children.length > 0) {
        const sub = node.children.find((c) => c.key === activeKey);
        if (sub) {
          return { folder: node, subItem: sub, directNode: null };
        }
      } else if (node.selectKey === activeKey) {
        return { folder: null, subItem: null, directNode: node };
      }
    }
    return { folder: null, subItem: null, directNode: null };
  }, [nodes, activeKey]);

  const [openFolderId, setOpenFolderId] = useState<string | null>(
    () => activeMatch.folder?.id ?? null
  );

  // Sync open folder automatically whenever activeKey changes (e.g. clicking an overview card or alert)
  useEffect(() => {
    if (activeMatch.folder) {
      setOpenFolderId(activeMatch.folder.id);
    } else if (activeMatch.directNode) {
      setOpenFolderId(null);
    }
  }, [activeKey, activeMatch.folder, activeMatch.directNode]);

  // Close mobile/tablet drawer on Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const currentFolder = useMemo(
    () =>
      openFolderId
        ? nodes.find((n) => n.id === openFolderId && n.children && n.children.length > 0) || null
        : null,
    [nodes, openFolderId]
  );

  const activeBreadcrumb = activeMatch.folder && activeMatch.subItem
    ? `${activeMatch.folder.label} · ${activeMatch.subItem.label}`
    : activeMatch.directNode?.label || title;

  const renderMenuBody = (opts: { collapsed: boolean; isMobileDrawer: boolean }) => {
    const { collapsed, isMobileDrawer } = opts;

    if (currentFolder && currentFolder.children) {
      return (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Submenu Back Button */}
          <button
            type="button"
            onClick={() => setOpenFolderId(null)}
            title="Back to Main Menu"
            aria-label="Back to Main Menu"
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'justify-start gap-2 px-3'
            } py-2.5 mb-2 text-xs sm:text-sm font-bold text-[var(--primary)] bg-[#FFF9E8] hover:bg-[#F5E7BC]/70 border border-[#C28E2B]/45 rounded-xl transition-colors cursor-pointer whitespace-nowrap`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Back to Main Menu</span>}
          </button>

          {!collapsed && (
            <div className="px-3 py-2 mb-2 border-b border-[#F5E7BC]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C6218]">
                Section Menu
              </p>
              <p className="text-sm font-bold text-[var(--foreground)] truncate mt-0.5">
                {currentFolder.label}
              </p>
            </div>
          )}

          <nav
            aria-label={`${currentFolder.label} options`}
            className="flex flex-col gap-1 flex-1"
          >
            {currentFolder.children.map((sub) => {
              const isActive = sub.key === activeKey;
              const SubIcon = sub.icon;
              return (
                <button
                  key={sub.key}
                  type="button"
                  title={collapsed ? sub.label : undefined}
                  onClick={() => {
                    sub.onSelect();
                    if (isMobileDrawer) {
                      setMobileOpen(false);
                    }
                  }}
                  className={`relative flex items-center ${
                    collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2.5'
                  } rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--primary)] text-white border border-[#C28E2B]/60'
                      : 'text-[var(--foreground)] hover:bg-[#FFF9E8]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <SubIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{sub.label}</span>}
                  </span>
                  {!collapsed && sub.badge !== undefined && sub.badge !== 0 && (
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${
                        isActive ? 'bg-[#C28E2B] text-white' : 'bg-[#F5E7BC] text-[#8C6218]'
                      }`}
                    >
                      {sub.badge}
                    </span>
                  )}
                  {collapsed && sub.badge !== undefined && sub.badge !== 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-sm bg-[#C28E2B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      );
    }

    // Main Top-Level Menu
    return (
      <nav aria-label="Portal main menu" className="flex flex-col gap-1 flex-1">
        {nodes.map((node) => {
          const hasChildren = Boolean(node.children && node.children.length > 0);
          const isDirectActive = !hasChildren && node.selectKey === activeKey;
          const isChildActive =
            hasChildren && node.children!.some((c) => c.key === activeKey);
          const IconComp = node.icon;

          return (
            <button
              key={node.id}
              type="button"
              title={collapsed ? node.label : undefined}
              onClick={() => {
                if (hasChildren) {
                  setOpenFolderId(node.id);
                } else {
                  node.onSelect?.();
                  if (isMobileDrawer) {
                    setMobileOpen(false);
                  }
                }
              }}
              className={`relative flex items-center ${
                collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2.5'
              } rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                isDirectActive
                  ? 'bg-[var(--primary)] text-white border border-[#C28E2B]/60'
                  : isChildActive
                    ? 'bg-[#EEF7F3] text-[var(--primary)] border border-[var(--primary)]/30'
                    : 'text-[var(--foreground)] hover:bg-[#FFF9E8]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{node.label}</span>}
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
                        isChildActive ? 'text-[var(--primary)]' : 'text-[#8C6218]'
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
          );
        })}
      </nav>
    );
  };

  return (
    <div className="relative">
      {/* Mobile & Tablet Sticky Left Top Burger Bar (< 1024px) */}
      <div className="lg:hidden sticky top-[68px] z-30 mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#C28E2B]/45 bg-white/95 backdrop-blur-sm px-2.5 py-2 shadow-sm">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open portal navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>Menu</span>
        </button>

        <div className="min-w-0 flex-1 text-right pr-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8C6218]">
            {title}
          </p>
          <p className="text-xs sm:text-sm font-bold text-[var(--foreground)] truncate">
            {activeBreadcrumb}
          </p>
        </div>
      </div>

      {/* Mobile & Tablet Left Slide-Out Drawer (Closes automatically when clicking screen outside) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} drawer`}
        >
          {/* Backdrop: tapping anywhere outside the left drawer hides it immediately */}
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            aria-hidden="true"
          />

          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-[#C28E2B]/50 shadow-2xl p-3 flex flex-col overflow-y-auto gold-scrollbar">
            <div className="flex items-center justify-between gap-2 px-2 pb-3 mb-2 border-b border-[#F5E7BC]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8C6218] truncate">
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

            {footerSlot && (
              <div className="mt-4 pt-3 border-t border-[#F5E7BC]">{footerSlot}</div>
            )}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Collapsible Left Sidebar + Workspace Pane */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          className={`hidden lg:flex lg:flex-col shrink-0 rounded-2xl border border-[#C28E2B]/45 bg-white p-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto gold-scrollbar shadow-sm transition-[width] duration-200 ${
            desktopCollapsed ? 'lg:w-[76px]' : 'lg:w-64'
          }`}
        >
          {/* Desktop Sidebar Header + Collapse/Expand Toggle */}
          <div
            className={`flex items-center ${
              desktopCollapsed ? 'justify-center' : 'justify-between gap-2 px-2'
            } pb-2.5 mb-2 border-b border-[#F5E7BC]`}
          >
            {!desktopCollapsed && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6218] truncate">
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

          {!desktopCollapsed && footerSlot && (
            <div className="mt-4 pt-4 border-t border-[#F5E7BC]">{footerSlot}</div>
          )}
        </aside>

        {/* Main Portal Content Area */}
        <div ref={workspaceRef} className="flex-1 min-w-0 w-full space-y-6">
          {children}
        </div>
      </div>
    </div>
  );
}
