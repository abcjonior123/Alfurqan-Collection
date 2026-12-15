import * as fabric from 'fabric';
import {
  ArrowRight,
  Brush,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle as CircleIcon,
  Diamond,
  Download,
  Eraser,
  FilePlus2,
  Hand,
  Highlighter,
  ImagePlus,
  Layers,
  Minus,
  MousePointer,
  PenTool,
  Pipette,
  Plus,
  Pointer,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Trash2,
  Triangle as TriangleIcon,
  Type,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

export type BoardTool =
  | 'select'
  | 'pan'
  | 'laser'
  | 'pen'
  | 'pencil'
  | 'calligraphy'
  | 'highlighter'
  | 'dotted'
  | 'spray'
  | 'eraser'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'line'
  | 'arrow'
  | 'text'
  | 'sticky'
  | 'stamp-star'
  | 'stamp-check'
  | 'stamp-diamond'
  | 'eyedropper';

export type BoardBackgroundStyle = 'ivory' | 'dotted' | 'grid' | 'lined' | 'blackboard';

export interface SyncedWhiteboardObject {
  objectId: string;
  payload: Record<string, unknown>;
}

interface RemoteLaserPoint {
  socketId: string;
  senderName: string;
  x: number;
  y: number;
  page: number;
  updatedAt: number;
}

interface InfiniteWhiteboardProps {
  socket: Socket | null;
  roomCode: string;
  canDraw: boolean;
  initialObjects?: SyncedWhiteboardObject[];
  initialBackground?: string;
  initialActivePage?: number;
  transparentOverlay?: boolean;
  onExportCanvasRef?: (canvasEl: HTMLCanvasElement | null) => void;
}

const PALETTE_SWATCHES = [
  '#0F172A',
  '#FFFFFF',
  '#0B3B2E',
  '#C28E2B',
  '#0E71EB',
  '#16A34A',
  '#DC2626',
  '#EA580C',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#FACC15',
];

const QUICK_SWATCHES = ['#0F172A', '#0B3B2E', '#C28E2B', '#DC2626', '#0E71EB', '#FFFFFF'];
const NIB_PRESETS = [2, 4, 8, 14];

const BACKGROUND_OPTIONS: Array<{ id: BoardBackgroundStyle; label: string }> = [
  { id: 'dotted', label: 'Dotted Studio' },
  { id: 'ivory', label: 'Ivory Paper' },
  { id: 'grid', label: 'Engineering Grid' },
  { id: 'lined', label: 'Quran Notebook' },
  { id: 'blackboard', label: 'Emerald Blackboard' },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type FabricObjectWithId = fabric.FabricObject & {
  afqObjectId?: string;
  afqPage?: number;
};

function isBoardBackground(val?: string): val is BoardBackgroundStyle {
  return (
    val === 'ivory' ||
    val === 'dotted' ||
    val === 'grid' ||
    val === 'lined' ||
    val === 'blackboard'
  );
}

export default function InfiniteWhiteboard({
  socket,
  roomCode,
  canDraw,
  initialObjects = [],
  initialBackground = 'dotted',
  initialActivePage = 1,
  transparentOverlay = false,
  onExportCanvasRef,
}: InfiniteWhiteboardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const isRemoteSyncRef = useRef(false);
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef(-1);
  const lastLaserEmitRef = useRef(0);

  const [tool, setTool] = useState<BoardTool>('pen');
  const [color, setColor] = useState('#0F172A');
  const [nibWidth, setNibWidth] = useState(4);
  const [opacity, setOpacity] = useState(1);
  const [smoothness, setSmoothness] = useState(3);
  const [zoomPct, setZoomPct] = useState(100);
  const [backgroundStyle, setBackgroundStyle] = useState<BoardBackgroundStyle>(() =>
    isBoardBackground(initialBackground) ? initialBackground : 'dotted'
  );
  const [activePage, setActivePage] = useState<number>(Math.max(1, initialActivePage || 1));
  const [pageCount, setPageCount] = useState<number>(Math.max(1, initialActivePage || 1));
  const [showBrushEngine, setShowBrushEngine] = useState(false);
  const [showShapesMenu, setShowShapesMenu] = useState(false);
  const [showBgMenu, setShowBgMenu] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [localLaser, setLocalLaser] = useState<{ x: number; y: number } | null>(null);
  const [remoteLasers, setRemoteLasers] = useState<Record<string, RemoteLaserPoint>>({});

  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const nibWidthRef = useRef(nibWidth);
  const opacityRef = useRef(opacity);
  const canDrawRef = useRef(canDraw);
  const activePageRef = useRef(activePage);
  const backgroundStyleRef = useRef(backgroundStyle);

  toolRef.current = tool;
  colorRef.current = color;
  nibWidthRef.current = nibWidth;
  opacityRef.current = opacity;
  canDrawRef.current = canDraw;
  activePageRef.current = activePage;
  backgroundStyleRef.current = backgroundStyle;

  const syncVisiblePageObjects = useCallback((canvas: fabric.Canvas, page: number) => {
    canvas.discardActiveObject();
    canvas.getObjects().forEach((o) => {
      const obj = o as FabricObjectWithId;
      const objPage = typeof obj.afqPage === 'number' && obj.afqPage >= 1 ? obj.afqPage : 1;
      const visible = objPage === page;
      obj.set({
        visible,
        evented: visible,
        selectable: visible && toolRef.current === 'select',
      });
    });
    canvas.requestRenderAll();
  }, []);

  const snapshotHistory = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || isRemoteSyncRef.current) return;
    const json = JSON.stringify(
      (canvas as unknown as { toObject: (props: string[]) => unknown }).toObject([
        'afqObjectId',
        'afqPage',
      ])
    );
    const sliced = historyRef.current.slice(0, historyIdxRef.current + 1);
    sliced.push(json);
    if (sliced.length > 35) sliced.shift();
    historyRef.current = sliced;
    historyIdxRef.current = sliced.length - 1;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(false);
  }, []);

  const emitObjectSync = useCallback(
    (obj: fabric.FabricObject, action: 'add' | 'modify') => {
      if (!socket || isRemoteSyncRef.current) return;
      const fObj = obj as FabricObjectWithId;
      if (!fObj.afqObjectId) {
        fObj.afqObjectId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      }
      if (!fObj.afqPage) {
        fObj.afqPage = activePageRef.current;
      }
      const payload = (
        obj as unknown as { toObject: (props: string[]) => Record<string, unknown> }
      ).toObject(['afqObjectId', 'afqPage']);
      socket.emit('wb:sync-object', {
        objectId: fObj.afqObjectId,
        payload,
        action,
      });
    },
    [socket]
  );

  // Clean up stale remote laser pointers after 1.5s inactivity
  useEffect(() => {
    const iv = window.setInterval(() => {
      const now = Date.now();
      setRemoteLasers((prev) => {
        let changed = false;
        const next: Record<string, RemoteLaserPoint> = {};
        for (const [k, pt] of Object.entries(prev)) {
          if (now - pt.updatedAt < 1400) {
            next[k] = pt;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 500);
    return () => window.clearInterval(iv);
  }, []);

  // Initialize Fabric v7 Canvas
  useEffect(() => {
    const container = containerRef.current;
    const canvasEl = canvasElRef.current;
    if (!container || !canvasEl) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const canvas = new fabric.Canvas(canvasEl, {
      width,
      height,
      backgroundColor: 'rgba(0,0,0,0)',
      selection: true,
      preserveObjectStacking: true,
    });

    fabricRef.current = canvas;
    onExportCanvasRef?.(canvas.getElement());
    snapshotHistory();

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        canvas.setDimensions({ width: w, height: h });
        canvas.requestRenderAll();
      }
    });
    ro.observe(container);

    let isPanning = false;
    let lastPanX = 0;
    let lastPanY = 0;
    let drawingShape: fabric.FabricObject | null = null;
    let startX = 0;
    let startY = 0;

    canvas.on('mouse:wheel', (opt) => {
      const ev = opt.e as WheelEvent;
      ev.preventDefault();
      ev.stopPropagation();
      const delta = ev.deltaY;
      let zoom = canvas.getZoom();
      zoom *= 0.999 ** delta;
      zoom = Math.max(0.25, Math.min(4, zoom));
      const point = canvas.getViewportPoint(ev);
      canvas.zoomToPoint(point, zoom);
      setZoomPct(Math.round(zoom * 100));
    });

    canvas.on('mouse:down', (opt) => {
      const ev = opt.e as MouseEvent | TouchEvent;
      const activeTool = toolRef.current;

      if (activeTool === 'laser') {
        const pt = canvas.getScenePoint(ev);
        setLocalLaser({ x: pt.x, y: pt.y });
        socket?.emit('wb:laser-move', {
          x: pt.x,
          y: pt.y,
          page: activePageRef.current,
          active: true,
        });
        return;
      }

      if (activeTool === 'eyedropper') {
        const vp = canvas.getViewportPoint(ev);
        const ctx = canvas.getElement().getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const px = ctx.getImageData(
            Math.round(vp.x * dpr),
            Math.round(vp.y * dpr),
            1,
            1
          ).data;
          const pickedHex = `#${[px[0], px[1], px[2]]
            .map((v) => v.toString(16).padStart(2, '0'))
            .join('')}`;
          setColor(pickedHex);
          setTool('pen');
          setStatusNotice(`Picked color ${pickedHex.toUpperCase()}`);
          setTimeout(() => setStatusNotice(null), 1800);
        }
        return;
      }

      if (activeTool === 'pan' || (ev as MouseEvent).altKey) {
        isPanning = true;
        const clientX = 'touches' in ev ? ev.touches[0]?.clientX ?? 0 : ev.clientX;
        const clientY = 'touches' in ev ? ev.touches[0]?.clientY ?? 0 : ev.clientY;
        lastPanX = clientX;
        lastPanY = clientY;
        canvas.selection = false;
        return;
      }

      if (!canDrawRef.current) return;

      const scenePt = canvas.getScenePoint(ev);
      startX = scenePt.x;
      startY = scenePt.y;
      const rgbaStroke = hexToRgba(colorRef.current, opacityRef.current);

      if (activeTool === 'text') {
        const txt = new fabric.IText('Bismillah · اكتب هنا', {
          left: startX,
          top: startY,
          fontFamily: 'Plus Jakarta Sans, Noto Naskh Arabic, sans-serif',
          fontSize: Math.max(16, nibWidthRef.current * 4),
          fill: rgbaStroke,
        }) as FabricObjectWithId & fabric.IText;
        txt.afqObjectId = `txt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        txt.afqPage = activePageRef.current;
        canvas.add(txt);
        canvas.setActiveObject(txt);
        txt.enterEditing();
        emitObjectSync(txt, 'add');
        snapshotHistory();
        setTool('select');
        return;
      }

      if (activeTool === 'sticky') {
        const sticky = new fabric.Textbox('Class Note...', {
          left: startX,
          top: startY,
          width: 190,
          fontFamily: 'Plus Jakarta Sans, Noto Naskh Arabic, sans-serif',
          fontSize: 16,
          fontWeight: '600',
          fill: '#0F172A',
          backgroundColor: '#FEF3C7',
          padding: 12,
          borderColor: '#C28E2B',
        }) as FabricObjectWithId & fabric.Textbox;
        sticky.afqObjectId = `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        sticky.afqPage = activePageRef.current;
        canvas.add(sticky);
        canvas.setActiveObject(sticky);
        sticky.enterEditing();
        emitObjectSync(sticky, 'add');
        snapshotHistory();
        setTool('select');
        return;
      }

      if (
        activeTool === 'stamp-star' ||
        activeTool === 'stamp-check' ||
        activeTool === 'stamp-diamond'
      ) {
        const size = Math.max(24, nibWidthRef.current * 6);
        let stampObj: FabricObjectWithId;
        if (activeTool === 'stamp-star') {
          const pts = [];
          for (let i = 0; i < 10; i += 1) {
            const r = i % 2 === 0 ? size : size * 0.44;
            const angle = (Math.PI / 5) * i - Math.PI / 2;
            pts.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
          }
          stampObj = new fabric.Polygon(pts, {
            left: startX - size,
            top: startY - size,
            fill: hexToRgba(colorRef.current, Math.min(1, opacityRef.current)),
            stroke: '#0F172A',
            strokeWidth: 1.5,
          });
        } else if (activeTool === 'stamp-check') {
          stampObj = new fabric.Polyline(
            [
              { x: 0, y: size * 0.5 },
              { x: size * 0.35, y: size * 0.85 },
              { x: size, y: 0 },
            ],
            {
              left: startX - size / 2,
              top: startY - size / 2,
              fill: 'transparent',
              stroke: colorRef.current,
              strokeWidth: Math.max(4, nibWidthRef.current * 1.4),
              strokeLineCap: 'round',
              strokeLineJoin: 'round',
            }
          );
        } else {
          stampObj = new fabric.Polygon(
            [
              { x: size / 2, y: 0 },
              { x: size, y: size / 2 },
              { x: size / 2, y: size },
              { x: 0, y: size / 2 },
            ],
            {
              left: startX - size / 2,
              top: startY - size / 2,
              fill: hexToRgba(colorRef.current, 0.2),
              stroke: colorRef.current,
              strokeWidth: Math.max(2, nibWidthRef.current),
            }
          );
        }
        stampObj.afqObjectId = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        stampObj.afqPage = activePageRef.current;
        canvas.add(stampObj);
        emitObjectSync(stampObj, 'add');
        snapshotHistory();
        return;
      }

      if (activeTool === 'rect') {
        drawingShape = new fabric.Rect({
          left: startX,
          top: startY,
          width: 1,
          height: 1,
          fill: 'transparent',
          stroke: rgbaStroke,
          strokeWidth: nibWidthRef.current,
          rx: 4,
          ry: 4,
        });
      } else if (activeTool === 'circle') {
        drawingShape = new fabric.Circle({
          left: startX,
          top: startY,
          radius: 1,
          fill: 'transparent',
          stroke: rgbaStroke,
          strokeWidth: nibWidthRef.current,
        });
      } else if (activeTool === 'triangle') {
        drawingShape = new fabric.Triangle({
          left: startX,
          top: startY,
          width: 1,
          height: 1,
          fill: 'transparent',
          stroke: rgbaStroke,
          strokeWidth: nibWidthRef.current,
        });
      } else if (activeTool === 'diamond') {
        drawingShape = new fabric.Polygon(
          [
            { x: 50, y: 0 },
            { x: 100, y: 50 },
            { x: 50, y: 100 },
            { x: 0, y: 50 },
          ],
          {
            left: startX,
            top: startY,
            scaleX: 0.02,
            scaleY: 0.02,
            fill: 'transparent',
            stroke: rgbaStroke,
            strokeWidth: nibWidthRef.current,
            strokeUniform: true,
          }
        );
      } else if (activeTool === 'line' || activeTool === 'arrow') {
        drawingShape = new fabric.Line([startX, startY, startX, startY], {
          stroke: rgbaStroke,
          strokeWidth: nibWidthRef.current,
          strokeLineCap: 'round',
        });
      }

      if (drawingShape) {
        (drawingShape as FabricObjectWithId).afqPage = activePageRef.current;
        canvas.add(drawingShape);
      }
    });

    canvas.on('mouse:move', (opt) => {
      const ev = opt.e as MouseEvent | TouchEvent;
      if (toolRef.current === 'laser') {
        const pt = canvas.getScenePoint(ev);
        setLocalLaser({ x: pt.x, y: pt.y });
        const now = Date.now();
        if (now - lastLaserEmitRef.current > 45) {
          lastLaserEmitRef.current = now;
          socket?.emit('wb:laser-move', {
            x: pt.x,
            y: pt.y,
            page: activePageRef.current,
            active: true,
          });
        }
        return;
      }

      if (isPanning) {
        const clientX = 'touches' in ev ? ev.touches[0]?.clientX ?? lastPanX : ev.clientX;
        const clientY = 'touches' in ev ? ev.touches[0]?.clientY ?? lastPanY : ev.clientY;
        const vpt = canvas.viewportTransform;
        if (vpt) {
          vpt[4] += clientX - lastPanX;
          vpt[5] += clientY - lastPanY;
          canvas.requestRenderAll();
        }
        lastPanX = clientX;
        lastPanY = clientY;
        return;
      }

      if (!drawingShape) return;
      const pt = canvas.getScenePoint(ev);
      const activeTool = toolRef.current;

      if (activeTool === 'rect' || activeTool === 'triangle') {
        drawingShape.set({
          left: Math.min(startX, pt.x),
          top: Math.min(startY, pt.y),
          width: Math.max(2, Math.abs(pt.x - startX)),
          height: Math.max(2, Math.abs(pt.y - startY)),
        });
      } else if (activeTool === 'diamond') {
        drawingShape.set({
          left: Math.min(startX, pt.x),
          top: Math.min(startY, pt.y),
          scaleX: Math.max(0.05, Math.abs(pt.x - startX) / 100),
          scaleY: Math.max(0.05, Math.abs(pt.y - startY) / 100),
        });
      } else if (activeTool === 'circle') {
        const rad = Math.hypot(pt.x - startX, pt.y - startY) / 2;
        drawingShape.set({
          left: Math.min(startX, pt.x),
          top: Math.min(startY, pt.y),
          radius: rad,
        });
      } else if (activeTool === 'line' || activeTool === 'arrow') {
        (drawingShape as fabric.Line).set({ x2: pt.x, y2: pt.y });
      }
      drawingShape.setCoords();
      canvas.requestRenderAll();
    });

    canvas.on('mouse:up', (opt) => {
      if (toolRef.current === 'laser') {
        setLocalLaser(null);
        socket?.emit('wb:laser-move', {
          x: 0,
          y: 0,
          page: activePageRef.current,
          active: false,
        });
        return;
      }

      if (isPanning) {
        isPanning = false;
        canvas.selection = toolRef.current === 'select';
        return;
      }
      if (drawingShape) {
        const finished = drawingShape as FabricObjectWithId;
        finished.afqPage = activePageRef.current;
        drawingShape = null;
        if (toolRef.current === 'arrow') {
          const pt = canvas.getScenePoint(opt.e);
          const angle = Math.atan2(pt.y - startY, pt.x - startX);
          const headLen = Math.max(12, nibWidthRef.current * 3.5);
          const x1 = pt.x - headLen * Math.cos(angle - Math.PI / 6);
          const y1 = pt.y - headLen * Math.sin(angle - Math.PI / 6);
          const x2 = pt.x - headLen * Math.cos(angle + Math.PI / 6);
          const y2 = pt.y - headLen * Math.sin(angle + Math.PI / 6);
          const head = new fabric.Polyline(
            [
              { x: x1, y: y1 },
              { x: pt.x, y: pt.y },
              { x: x2, y: y2 },
            ],
            {
              fill: 'transparent',
              stroke: hexToRgba(colorRef.current, opacityRef.current),
              strokeWidth: nibWidthRef.current,
              strokeLineCap: 'round',
              strokeLineJoin: 'round',
            }
          ) as FabricObjectWithId;
          head.afqObjectId = `ah-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
          head.afqPage = activePageRef.current;
          canvas.add(head);
          emitObjectSync(head, 'add');
        }
        emitObjectSync(finished, 'add');
        snapshotHistory();
      }
    });

    canvas.on('path:created', (e) => {
      if (isRemoteSyncRef.current) return;
      const p = e.path as FabricObjectWithId;
      p.afqObjectId = `path-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      p.afqPage = activePageRef.current;
      emitObjectSync(p, 'add');
      snapshotHistory();
    });

    canvas.on('object:modified', (e) => {
      if (isRemoteSyncRef.current || !e.target) return;
      const t = e.target as FabricObjectWithId;
      if (!t.afqPage) t.afqPage = activePageRef.current;
      emitObjectSync(t, 'modify');
      snapshotHistory();
    });

    return () => {
      ro.disconnect();
      onExportCanvasRef?.(null);
      canvas.dispose();
      fabricRef.current = null;
    };
  }, [transparentOverlay, emitObjectSync, snapshotHistory, onExportCanvasRef, socket]);

  // Configure active Fabric tool & custom brush engine parameters
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const isBrushTool =
      canDraw &&
      (tool === 'pen' ||
        tool === 'pencil' ||
        tool === 'calligraphy' ||
        tool === 'highlighter' ||
        tool === 'dotted' ||
        tool === 'spray' ||
        tool === 'eraser');

    canvas.isDrawingMode = isBrushTool;
    canvas.selection = tool === 'select';
    canvas.getObjects().forEach((o) => {
      const obj = o as FabricObjectWithId;
      const onCurrentPage = (obj.afqPage || 1) === activePage;
      obj.set({
        selectable: onCurrentPage && tool === 'select',
        evented: onCurrentPage,
      });
    });

    canvas.defaultCursor =
      tool === 'pan'
        ? 'grab'
        : tool === 'laser'
          ? 'none'
          : tool === 'eyedropper'
            ? 'crosshair'
            : isBrushTool
              ? 'crosshair'
              : 'default';

    if (isBrushTool) {
      if (tool === 'spray') {
        const spray = new fabric.SprayBrush(canvas);
        spray.color = hexToRgba(color, opacity);
        spray.width = Math.max(12, nibWidth * 4);
        spray.density = 22;
        canvas.freeDrawingBrush = spray;
      } else {
        const brush = new fabric.PencilBrush(canvas);
        if (tool === 'eraser') {
          brush.color = transparentOverlay
            ? 'rgba(15, 23, 42, 0.9)'
            : backgroundStyle === 'blackboard'
              ? '#0A241D'
              : '#FAFBF9';
          brush.width = Math.max(14, nibWidth * 3);
        } else if (tool === 'highlighter') {
          brush.color = hexToRgba(color, Math.min(0.45, opacity * 0.45));
          brush.width = Math.max(16, nibWidth * 3.2);
        } else if (tool === 'calligraphy') {
          brush.color = hexToRgba(color, opacity);
          brush.width = Math.max(6, nibWidth * 1.75);
          brush.strokeLineCap = 'butt';
          brush.strokeLineJoin = 'miter';
        } else if (tool === 'pencil') {
          brush.color = hexToRgba(color, opacity * 0.78);
          brush.width = Math.max(1.5, nibWidth * 0.7);
        } else if (tool === 'dotted') {
          brush.color = hexToRgba(color, opacity);
          brush.width = nibWidth;
          brush.strokeDashArray = [Math.max(4, nibWidth), Math.max(6, nibWidth * 1.8)];
        } else {
          brush.color = hexToRgba(color, opacity);
          brush.width = nibWidth;
        }
        brush.decimate = smoothness;
        canvas.freeDrawingBrush = brush;
      }
    }
    canvas.requestRenderAll();
  }, [tool, color, nibWidth, opacity, smoothness, canDraw, transparentOverlay, backgroundStyle, activePage]);

  // Keep page object visibility synced when activePage switches
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    syncVisiblePageObjects(canvas, activePage);
  }, [activePage, syncVisiblePageObjects]);

  // Hydrate initial whiteboard objects from Socket room state
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !initialObjects || initialObjects.length === 0) return;

    const existingIds = new Set(
      canvas.getObjects().map((o) => (o as FabricObjectWithId).afqObjectId)
    );
    const missingPayloads = initialObjects
      .filter((item) => !existingIds.has(item.objectId))
      .map((item) => ({ ...item.payload, afqObjectId: item.objectId }));

    if (missingPayloads.length === 0) return;

    let highestPage = 1;
    for (const p of missingPayloads) {
      const pNum = Number((p as Record<string, unknown>).afqPage || 1);
      if (pNum > highestPage) highestPage = pNum;
    }
    if (highestPage > pageCount) {
      setPageCount(highestPage);
    }

    isRemoteSyncRef.current = true;
    fabric.util
      .enlivenObjects(missingPayloads)
      .then((objs) => {
        objs.forEach((obj) => {
          if (obj && typeof obj === 'object' && 'setCoords' in obj) {
            const fObj = obj as FabricObjectWithId;
            if (!fObj.afqPage) fObj.afqPage = 1;
            const visible = fObj.afqPage === activePageRef.current;
            fObj.set({ visible, evented: visible, selectable: visible && toolRef.current === 'select' });
            canvas.add(fObj);
          }
        });
        canvas.requestRenderAll();
      })
      .finally(() => {
        isRemoteSyncRef.current = false;
      });
  }, [initialObjects, roomCode, pageCount]);

  // Real-Time Socket.io Sync Listeners (objects, clear, laser, multi-page & background meta)
  useEffect(() => {
    if (!socket) return;

    const onObjectSynced = async (data: {
      objectId: string;
      payload: Record<string, unknown>;
      action: 'add' | 'modify';
    }) => {
      const canvas = fabricRef.current;
      if (!canvas || !data?.objectId || !data?.payload) return;

      const objPage = Number(data.payload.afqPage || 1);
      setPageCount((prev) => Math.max(prev, objPage));

      isRemoteSyncRef.current = true;
      try {
        const existing = canvas
          .getObjects()
          .find((o) => (o as FabricObjectWithId).afqObjectId === data.objectId) as
          | FabricObjectWithId
          | undefined;

        if (existing) {
          const { type: _t, ...safeProps } = data.payload;
          void _t;
          const visible = objPage === activePageRef.current;
          existing.set({ ...safeProps, afqPage: objPage, visible, evented: visible });
          existing.setCoords();
          canvas.requestRenderAll();
        } else {
          const [enlivened] = await fabric.util.enlivenObjects([
            { ...data.payload, afqObjectId: data.objectId, afqPage: objPage },
          ]);
          if (enlivened && typeof enlivened === 'object' && 'setCoords' in enlivened) {
            const fObj = enlivened as FabricObjectWithId;
            fObj.afqObjectId = data.objectId;
            fObj.afqPage = objPage;
            const visible = objPage === activePageRef.current;
            fObj.set({ visible, evented: visible, selectable: visible && toolRef.current === 'select' });
            canvas.add(fObj);
            canvas.requestRenderAll();
          }
        }
      } finally {
        isRemoteSyncRef.current = false;
      }
    };

    const onObjectDeleted = (data: { objectId: string }) => {
      const canvas = fabricRef.current;
      if (!canvas || !data?.objectId) return;
      isRemoteSyncRef.current = true;
      const found = canvas
        .getObjects()
        .find((o) => (o as FabricObjectWithId).afqObjectId === data.objectId);
      if (found) {
        canvas.remove(found);
        canvas.requestRenderAll();
      }
      isRemoteSyncRef.current = false;
    };

    const onCleared = () => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      isRemoteSyncRef.current = true;
      canvas.getObjects().forEach((o) => canvas.remove(o));
      canvas.requestRenderAll();
      isRemoteSyncRef.current = false;
    };

    const onLaserMoved = (data: {
      socketId: string;
      senderName: string;
      x: number;
      y: number;
      page: number;
      active: boolean;
    }) => {
      if (!data?.socketId) return;
      if (!data.active) {
        setRemoteLasers((prev) => {
          const next = { ...prev };
          delete next[data.socketId];
          return next;
        });
        return;
      }
      setRemoteLasers((prev) => ({
        ...prev,
        [data.socketId]: {
          socketId: data.socketId,
          senderName: data.senderName || 'Participant',
          x: data.x,
          y: data.y,
          page: data.page || 1,
          updatedAt: Date.now(),
        },
      }));
    };

    const onBoardMetaUpdated = (data: { background?: string; activePage?: number }) => {
      if (isBoardBackground(data?.background)) {
        setBackgroundStyle(data.background);
      }
      if (typeof data?.activePage === 'number' && data.activePage >= 1) {
        const nextPage = Math.floor(data.activePage);
        setPageCount((p) => Math.max(p, nextPage));
        setActivePage(nextPage);
      }
    };

    socket.on('wb:object-synced', onObjectSynced);
    socket.on('wb:object-deleted', onObjectDeleted);
    socket.on('wb:cleared', onCleared);
    socket.on('wb:laser-moved', onLaserMoved);
    socket.on('wb:board-meta-updated', onBoardMetaUpdated);

    return () => {
      socket.off('wb:object-synced', onObjectSynced);
      socket.off('wb:object-deleted', onObjectDeleted);
      socket.off('wb:cleared', onCleared);
      socket.off('wb:laser-moved', onLaserMoved);
      socket.off('wb:board-meta-updated', onBoardMetaUpdated);
    };
  }, [socket]);

  const handleZoomStep = (delta: number) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const nextZoom = Math.max(0.25, Math.min(4, canvas.getZoom() + delta));
    const center = new fabric.Point(canvas.getWidth() / 2, canvas.getHeight() / 2);
    canvas.zoomToPoint(center, nextZoom);
    setZoomPct(Math.round(nextZoom * 100));
  };

  const handleResetView = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    setZoomPct(100);
  };

  const handleUndo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const json = historyRef.current[historyIdxRef.current];
    isRemoteSyncRef.current = true;
    await canvas.loadFromJSON(json);
    syncVisiblePageObjects(canvas, activePageRef.current);
    isRemoteSyncRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  }, [syncVisiblePageObjects]);

  const handleRedo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const json = historyRef.current[historyIdxRef.current];
    isRemoteSyncRef.current = true;
    await canvas.loadFromJSON(json);
    syncVisiblePageObjects(canvas, activePageRef.current);
    isRemoteSyncRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  }, [syncVisiblePageObjects]);

  // Keyboard shortcuts: Ctrl+Z, Ctrl+Y, Delete selected
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      const canvas = fabricRef.current;
      if (!canvas || !canDrawRef.current) return;
      const activeObj = canvas.getActiveObject() as (fabric.IText & FabricObjectWithId) | null;
      if (activeObj && activeObj.isEditing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        void handleUndo();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        void handleRedo();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && activeObj) {
        e.preventDefault();
        const selectedList = canvas.getActiveObjects() as FabricObjectWithId[];
        canvas.discardActiveObject();
        selectedList.forEach((item) => {
          canvas.remove(item);
          if (item.afqObjectId) {
            socket?.emit('wb:delete-object', { objectId: item.afqObjectId });
          }
        });
        canvas.requestRenderAll();
        snapshotHistory();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, socket, snapshotHistory]);

  const handleClearBoard = () => {
    const canvas = fabricRef.current;
    if (!canvas || !canDraw) return;
    isRemoteSyncRef.current = true;
    const toRemove = canvas
      .getObjects()
      .filter((o) => ((o as FabricObjectWithId).afqPage || 1) === activePage);
    toRemove.forEach((o) => {
      canvas.remove(o);
      const id = (o as FabricObjectWithId).afqObjectId;
      if (id) socket?.emit('wb:delete-object', { objectId: id });
    });
    canvas.requestRenderAll();
    isRemoteSyncRef.current = false;
    snapshotHistory();
  };

  const handlePageSelect = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(pageCount, nextPage));
    setActivePage(bounded);
    if (canDraw) {
      socket?.emit('wb:board-meta', { activePage: bounded });
    }
  };

  const handleAddPage = () => {
    if (!canDraw) return;
    const nextCount = pageCount + 1;
    setPageCount(nextCount);
    setActivePage(nextCount);
    socket?.emit('wb:board-meta', { activePage: nextCount });
  };

  const handleChangeBackground = (bg: BoardBackgroundStyle) => {
    setBackgroundStyle(bg);
    setShowBgMenu(false);
    if (bg === 'blackboard' && color.toLowerCase() === '#0f172a') {
      setColor('#FFFFFF');
    } else if (bg !== 'blackboard' && color.toLowerCase() === '#ffffff') {
      setColor('#0F172A');
    }
    if (canDraw) {
      socket?.emit('wb:board-meta', { background: bg });
    }
  };

  const handleImageUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    const canvas = fabricRef.current;
    if (!file || !canvas || !canDraw) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const img = await fabric.FabricImage.fromURL(dataUrl);
      const maxW = Math.min(480, canvas.getWidth() * 0.6);
      if (img.width && img.width > maxW) {
        img.scaleToWidth(maxW);
      }
      img.set({ left: 80, top: 80 });
      (img as FabricObjectWithId).afqObjectId = `img-${Date.now().toString(36)}`;
      (img as FabricObjectWithId).afqPage = activePageRef.current;
      canvas.add(img);
      canvas.setActiveObject(img);
      emitObjectSync(img, 'add');
      snapshotHistory();
    };
    reader.readAsDataURL(file);
    ev.target.value = '';
  };

  const handleExportPng = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL({ format: 'png', multiplier: 2 });
    const a = document.createElement('a');
    a.href = url;
    a.download = `alfurqan-whiteboard-${roomCode}-p${activePage}.png`;
    a.click();
  };

  const brushModes: Array<{ id: BoardTool; label: string }> = [
    { id: 'pen', label: 'Fine Pen' },
    { id: 'pencil', label: 'Soft Pencil' },
    { id: 'calligraphy', label: 'Calligraphy Nib' },
    { id: 'highlighter', label: 'Highlighter' },
    { id: 'dotted', label: 'Dotted Ink' },
    { id: 'spray', label: 'Chalk / Spray' },
  ];

  const getCanvasBackgroundStyle = (): React.CSSProperties | undefined => {
    if (transparentOverlay) return undefined;
    if (backgroundStyle === 'blackboard') {
      return {
        backgroundColor: '#0A241D',
        backgroundImage:
          'linear-gradient(to right, rgba(245, 214, 142, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(245, 214, 142, 0.06) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      };
    }
    if (backgroundStyle === 'grid') {
      return {
        backgroundColor: '#FAFBF9',
        backgroundImage:
          'linear-gradient(to right, rgba(11, 59, 46, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 59, 46, 0.08) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
      };
    }
    if (backgroundStyle === 'lined') {
      return {
        backgroundColor: '#FFFDF7',
        backgroundImage:
          'repeating-linear-gradient(to bottom, transparent, transparent 31px, rgba(11, 59, 46, 0.12) 32px)',
      };
    }
    if (backgroundStyle === 'ivory') {
      return { backgroundColor: '#FAF7EF' };
    }
    return {
      backgroundColor: '#FAFBF9',
      backgroundImage: 'radial-gradient(circle, rgba(15, 23, 42, 0.14) 1px, transparent 1px)',
      backgroundSize: '24px 24px',
    };
  };

  const projectScenePoint = (sx: number, sy: number) => {
    const canvas = fabricRef.current;
    if (!canvas) return { x: sx, y: sy };
    const pt = new fabric.Point(sx, sy).transform(canvas.viewportTransform);
    return { x: pt.x, y: pt.y };
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col overflow-hidden select-none ${
        transparentOverlay
          ? 'bg-transparent'
          : 'bg-[#FAFBF9] rounded-xl border border-[#C28E2B]/30 shadow-inner'
      }`}
    >
      {/* Top Alfurqan Whiteboard Pro Toolbar */}
      <div className="z-20 px-2.5 py-2 bg-[#071D17]/95 backdrop-blur-md border-b border-[#C28E2B]/30 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-white">
        <button
          type="button"
          onClick={() => setTool('select')}
          title="Select / Move"
          className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors ${
            tool === 'select'
              ? 'bg-[#C28E2B] text-slate-950 font-bold'
              : 'hover:bg-white/10 text-slate-300'
          }`}
        >
          <MousePointer className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setTool('pan')}
          title="Infinite Pan (Alt + Drag)"
          className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors ${
            tool === 'pan'
              ? 'bg-[#C28E2B] text-slate-950 font-bold'
              : 'hover:bg-white/10 text-slate-300'
          }`}
        >
          <Hand className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setTool('laser')}
          title="Live Laser Pointer"
          className={`min-h-[38px] px-2.5 rounded-lg flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            tool === 'laser'
              ? 'bg-rose-600 text-white font-bold shadow'
              : 'hover:bg-white/10 text-rose-300'
          }`}
        >
          <Pointer className="w-4 h-4" />
          <span className="hidden lg:inline">Laser</span>
        </button>

        <div className="w-px h-5 bg-white/15 mx-0.5 shrink-0" />

        {canDraw ? (
          <>
            <button
              type="button"
              onClick={() => setTool('pen')}
              title="Pen"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center text-xs shrink-0 cursor-pointer transition-colors ${
                tool === 'pen' ||
                tool === 'pencil' ||
                tool === 'calligraphy' ||
                tool === 'dotted' ||
                tool === 'spray'
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <PenTool className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTool('highlighter')}
              title="Highlighter"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center text-xs shrink-0 cursor-pointer transition-colors ${
                tool === 'highlighter'
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Highlighter className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowBrushEngine((p) => !p);
                setShowShapesMenu(false);
                setShowBgMenu(false);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showBrushEngine
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Brush className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Brush</span>
              <SlidersHorizontal className="w-3 h-3 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => setTool('eraser')}
              title="Eraser"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center text-xs shrink-0 cursor-pointer transition-colors ${
                tool === 'eraser'
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Eraser className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowShapesMenu((p) => !p);
                setShowBrushEngine(false);
                setShowBgMenu(false);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                [
                  'rect',
                  'circle',
                  'triangle',
                  'diamond',
                  'line',
                  'arrow',
                  'stamp-star',
                  'stamp-check',
                  'stamp-diamond',
                ].includes(tool) || showShapesMenu
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Square className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Shapes</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('text')}
              title="Add Arabic/English Text"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center text-xs shrink-0 cursor-pointer transition-colors ${
                tool === 'text'
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Type className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTool('sticky')}
              title="Add Sticky Note"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center text-xs shrink-0 cursor-pointer transition-colors ${
                tool === 'sticky'
                  ? 'bg-amber-400 text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-amber-200'
              }`}
            >
              <StickyNote className="w-4 h-4" />
            </button>

            <label
              title="Upload Image / Mushaf Page"
              className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>

            <button
              type="button"
              onClick={() => setTool('eyedropper')}
              title="Eyedropper Color Picker"
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-lg flex items-center justify-center text-xs shrink-0 cursor-pointer transition-colors ${
                tool === 'eyedropper'
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Pipette className="w-4 h-4" />
            </button>

            {/* Quick Ink Swatches & Nib Presets Strip */}
            <div className="hidden xl:flex items-center gap-1 px-1.5 py-1 rounded-lg bg-white/5 border border-white/10 shrink-0">
              {QUICK_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setColor(sw)}
                  aria-label={`Color ${sw}`}
                  className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                    color.toLowerCase() === sw.toLowerCase()
                      ? 'border-[#F5D68E] scale-125'
                      : 'border-white/30'
                  }`}
                  style={{ backgroundColor: sw }}
                />
              ))}
              <span className="w-px h-4 bg-white/15 mx-0.5" />
              {NIB_PRESETS.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setNibWidth(sz)}
                  title={`Nib ${sz}px`}
                  className={`w-5 h-5 rounded flex items-center justify-center cursor-pointer ${
                    nibWidth === sz ? 'bg-[#C28E2B] text-slate-950' : 'hover:bg-white/10'
                  }`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{
                      width: Math.min(11, Math.max(3, sz * 0.7)),
                      height: Math.min(11, Math.max(3, sz * 0.7)),
                    }}
                  />
                </button>
              ))}
            </div>

            <label
              title="Pick Any Custom Color"
              className="min-h-[38px] px-2 rounded-lg flex items-center gap-1.5 hover:bg-white/10 cursor-pointer shrink-0"
            >
              <span
                className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: color }}
              />
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="sr-only"
              />
            </label>

            {!transparentOverlay && (
              <button
                type="button"
                onClick={() => {
                  setShowBgMenu((p) => !p);
                  setShowBrushEngine(false);
                  setShowShapesMenu(false);
                }}
                title="Canvas Background Style"
                className={`min-h-[38px] px-2.5 rounded-lg flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  showBgMenu ? 'bg-[#C28E2B] text-slate-950 font-bold' : 'hover:bg-white/10 text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Paper</span>
              </button>
            )}

            <div className="w-px h-5 bg-white/15 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => void handleUndo()}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center hover:bg-white/10 disabled:opacity-35 text-slate-200 cursor-pointer shrink-0"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleRedo()}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center hover:bg-white/10 disabled:opacity-35 text-slate-200 cursor-pointer shrink-0"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClearBoard}
              title="Clear Current Page"
              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center hover:bg-rose-500/20 text-rose-300 cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        ) : (
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-medium whitespace-nowrap shrink-0">
            View-Only (Host controls drawing)
          </span>
        )}

        <div className="ml-auto flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleZoomStep(-0.2)}
            title="Zoom Out"
            className="min-h-[36px] min-w-[34px] rounded-lg flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums text-slate-200 px-1 min-w-[44px] text-center">
            {zoomPct}%
          </span>
          <button
            type="button"
            onClick={() => handleZoomStep(0.2)}
            title="Zoom In"
            className="min-h-[36px] min-w-[34px] rounded-lg flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Reset Canvas View"
            className="min-h-[36px] min-w-[34px] rounded-lg flex items-center justify-center hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            title="Download Whiteboard PNG"
            className="min-h-[36px] px-2.5 rounded-lg flex items-center gap-1 bg-white/10 hover:bg-white/20 text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Save PNG</span>
          </button>
        </div>
      </div>

      {/* Custom Brush Engine Popover */}
      {showBrushEngine && canDraw && (
        <div className="absolute top-14 left-3 z-30 w-72 sm:w-80 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 text-white p-4 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F5D68E]">
              Custom Brush Engine
            </span>
            <button
              type="button"
              onClick={() => setShowBrushEngine(false)}
              className="text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Done
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {brushModes.map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => setTool(bm.id)}
                className={`px-2 py-2 rounded-lg text-[11px] font-semibold text-center cursor-pointer transition-colors ${
                  tool === bm.id
                    ? 'bg-[#C28E2B] text-slate-950 font-bold'
                    : 'bg-white/5 hover:bg-white/15 text-slate-200'
                }`}
              >
                {bm.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 text-xs">
            <label className="block">
              <div className="flex justify-between text-slate-200 mb-1">
                <span>Nib Thickness</span>
                <span className="font-mono tabular-nums text-[#F5D68E]">{nibWidth}px</span>
              </div>
              <input
                type="range"
                min={1}
                max={48}
                value={nibWidth}
                onChange={(e) => setNibWidth(Number(e.target.value))}
                className="w-full accent-[#C28E2B] cursor-pointer"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-slate-200 mb-1">
                <span>Ink Opacity</span>
                <span className="font-mono tabular-nums text-[#F5D68E]">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(opacity * 100)}
                onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                className="w-full accent-[#C28E2B] cursor-pointer"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-slate-200 mb-1">
                <span>Stroke Smoothness</span>
                <span className="font-mono tabular-nums text-[#F5D68E]">{smoothness}</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={smoothness}
                onChange={(e) => setSmoothness(Number(e.target.value))}
                className="w-full accent-[#C28E2B] cursor-pointer"
              />
            </label>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-emerald-200/80 mb-2">Ink Palette</p>
            <div className="grid grid-cols-6 gap-2">
              {PALETTE_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform hover:scale-110 ${
                    color.toLowerCase() === swatch.toLowerCase()
                      ? 'border-[#F5D68E] scale-110'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Shapes & Custom Stamps Popover */}
      {showShapesMenu && canDraw && (
        <div className="absolute top-14 left-24 sm:left-48 z-30 w-68 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 text-white p-3.5 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F5D68E]">
              Shapes &amp; Stamps
            </span>
            <button
              type="button"
              onClick={() => setShowShapesMenu(false)}
              className="text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setTool('rect');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> Rectangle
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('circle');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <CircleIcon className="w-3.5 h-3.5" /> Circle
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('triangle');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <TriangleIcon className="w-3.5 h-3.5" /> Triangle
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('diamond');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <Diamond className="w-3.5 h-3.5" /> Diamond
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('line');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" /> Line
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('arrow');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" /> Arrow
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('stamp-star');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 text-amber-400" /> Star Stamp
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('stamp-check');
                setShowShapesMenu(false);
              }}
              className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400" /> Checkmark
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('stamp-diamond');
                setShowShapesMenu(false);
              }}
              className="col-span-2 px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#C28E2B] hover:text-slate-950 flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5D68E]" /> Tajweed Ayah Marker Stamp
            </button>
          </div>
        </div>
      )}

      {/* Paper / Blackboard Background Selector Popover */}
      {showBgMenu && canDraw && !transparentOverlay && (
        <div className="absolute top-14 right-16 z-30 w-56 rounded-2xl bg-[#0C2A22] border border-[#C28E2B]/40 text-white p-3 shadow-2xl space-y-1.5">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5D68E]">
              Board Paper Style
            </span>
            <button
              type="button"
              onClick={() => setShowBgMenu(false)}
              className="text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          {BACKGROUND_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleChangeBackground(opt.id)}
              className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between cursor-pointer ${
                backgroundStyle === opt.id
                  ? 'bg-[#C28E2B] text-slate-950 font-bold'
                  : 'bg-white/5 hover:bg-white/15 text-slate-200'
              }`}
            >
              <span>{opt.label}</span>
              {backgroundStyle === opt.id && <Check className="w-3.5 h-3.5" />}
            </button>
          ))}
        </div>
      )}

      {statusNotice && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full bg-[#071D17]/95 border border-[#C28E2B]/40 text-[#F5D68E] text-xs font-medium shadow-lg">
          {statusNotice}
        </div>
      )}

      {/* Infinite Canvas Container + Laser Pointers Overlay */}
      <div
        ref={containerRef}
        className="flex-1 w-full h-full relative overflow-hidden touch-none"
        style={getCanvasBackgroundStyle()}
      >
        <canvas ref={canvasElRef} />

        {/* Live Local Laser Pointer */}
        {localLaser && tool === 'laser' && (() => {
          const pt = projectScenePoint(localLaser.x, localLaser.y);
          return (
            <div
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
              style={{ left: pt.x, top: pt.y }}
            >
              <span className="block w-4 h-4 rounded-full bg-rose-500 shadow-[0_0_14px_4px_rgba(244,63,94,0.85)] ring-2 ring-white" />
            </div>
          );
        })()}

        {/* Live Remote Participant Laser Pointers */}
        {Object.values(remoteLasers)
          .filter((l) => l.page === activePage)
          .map((laser) => {
            const pt = projectScenePoint(laser.x, laser.y);
            return (
              <div
                key={laser.socketId}
                className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-75"
                style={{ left: pt.x, top: pt.y }}
              >
                <span className="block w-4 h-4 rounded-full bg-amber-400 shadow-[0_0_16px_4px_rgba(245,158,11,0.9)] ring-2 ring-white" />
                <span className="mt-1 px-2 py-0.5 rounded-md bg-[#071D17]/90 border border-[#C28E2B]/50 text-[10px] font-bold text-[#F5D68E] whitespace-nowrap block">
                  {laser.senderName}
                </span>
              </div>
            );
          })}
      </div>

      {/* Multi-Page Slides Dock */}
      {!transparentOverlay && (
        <div className="z-20 px-3 py-1.5 bg-[#071D17]/95 border-t border-[#C28E2B]/25 flex items-center justify-between gap-2 text-xs text-white">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => handlePageSelect(activePage - 1)}
              className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              title="Previous Slide"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 py-1 rounded-lg bg-[#0B3B2E] border border-[#C28E2B]/35 font-mono tabular-nums text-[11px] font-bold text-[#F5D68E]">
              Slide {activePage} / {pageCount}
            </span>
            <button
              type="button"
              disabled={activePage >= pageCount}
              onClick={() => handlePageSelect(activePage + 1)}
              className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              title="Next Slide"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {canDraw && (
              <button
                type="button"
                onClick={handleAddPage}
                className="px-2.5 py-1 rounded-lg bg-[#C28E2B] hover:bg-[#B07D1E] text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>+ New Slide</span>
              </button>
            )}
          </div>
          <span className="hidden sm:inline text-[11px] text-emerald-200/70">
            Tip: Alt+Drag to pan · Wheel to zoom · Delete removes selection
          </span>
        </div>
      )}
    </div>
  );
}
