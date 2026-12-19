import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Plus,
  Minus,
  Maximize,
  RotateCcw,
  RotateCw,
  Grid,
  Trash2,
  Save,
  Check,
  X,
  Eye,
  Layout,
  MapPin,
  AlertCircle,
  Settings,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';
import { cn } from '../../utils/cn';
import { tableApi, venueLayoutApi } from '../../services/api';

const ZONE_TYPES = [
  { value: 'WARM', label: 'Warm', color: '#F59E0B' },
  { value: 'STANDARD', label: 'Standard', color: '#6B7280' },
  { value: 'ACCESSIBLE', label: 'Accessible', color: '#10B981' },
  { value: 'INDOOR', label: 'Indoor', color: '#3B82F6' },
  { value: 'OUTDOOR', label: 'Outdoor', color: '#22C55E' },
  { value: 'CUSTOM', label: 'Custom', color: '#8B5CF6' },
];

const OBJECT_TYPES = [
  { value: 'STAGE', label: 'Stage', color: '#EF4444', shape: 'rectangle', blocksSeating: true, blocksRoute: true, defaultW: 20, defaultH: 10 },
  { value: 'DANCE_FLOOR', label: 'Dance Floor', color: '#06B6D4', shape: 'rectangle', blocksSeating: true, blocksRoute: false, defaultW: 18, defaultH: 18 },
  { value: 'ENTRANCE', label: 'Entrance', color: '#84CC16', shape: 'rectangle', blocksSeating: true, blocksRoute: false, defaultW: 8, defaultH: 4 },
  { value: 'BUFFET', label: 'Buffet', color: '#F59E0B', shape: 'rectangle', blocksSeating: true, blocksRoute: true, defaultW: 14, defaultH: 5 },
  { value: 'BAR', label: 'Bar', color: '#EC4899', shape: 'rectangle', blocksSeating: true, blocksRoute: true, defaultW: 12, defaultH: 5 },
  { value: 'RESTROOM', label: 'Restroom', color: '#6366F1', shape: 'rectangle', blocksSeating: true, blocksRoute: true, defaultW: 10, defaultH: 8 },
  { value: 'PILLAR', label: 'Pillar', color: '#9CA3AF', shape: 'ellipse', blocksSeating: true, blocksRoute: true, defaultW: 3, defaultH: 3 },
  { value: 'DECORATIVE_PLANT', label: 'Decorative Plant', color: '#16A34A', shape: 'ellipse', blocksSeating: true, blocksRoute: true, defaultW: 3, defaultH: 3 },
  { value: 'CUSTOM', label: 'Custom', color: '#8B5CF6', shape: 'rectangle', blocksSeating: false, blocksRoute: false, defaultW: 8, defaultH: 6 },
];

const TABLE_SHAPES = [
  { value: 'round', label: 'Round' },
  { value: 'rectangle', label: 'Rectangle' },
];

function clampTableCenter(cx, cy, shape, footprintWidth, footprintHeight, rotation, layoutWidth, layoutHeight) {
  let halfW;
  let halfH;
  if (shape === 'round') {
    halfW = (footprintWidth || 6) / 2;
    halfH = halfW;
  } else {
    const w = footprintWidth || 8;
    const h = footprintHeight || 4;
    const rad = ((rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    halfW = (Math.abs(w * cos) + Math.abs(h * sin)) / 2;
    halfH = (Math.abs(w * sin) + Math.abs(h * cos)) / 2;
  }
  return {
    x: Math.max(halfW, Math.min(cx, layoutWidth - halfW)),
    y: Math.max(halfH, Math.min(cy, layoutHeight - halfH)),
  };
}

function getTablePoints(table) {
  const cx = table.positionX || 0;
  const cy = table.positionY || 0;
  const shape = table.shape || 'round';

  if (shape === 'round') {
    const radius = (table.footprintWidth || 5) / 2;
    return { type: 'circle', cx, cy, radius };
  }

  const w = table.footprintWidth || 8;
  const h = table.footprintHeight || 4;
  const rotation = table.rotation || 0;
  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const corners = [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ];

  const points = corners.map((c) => ({
    x: cx + c.x * cos - c.y * sin,
    y: cy + c.x * sin + c.y * cos,
  }));

  return { type: 'polygon', points, cx, cy, w, h };
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function FloorPlanEditor({ weddingId, onLayoutSaved, onError }) {
  const [layout, setLayout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'unsaved' | 'saving' | 'saved' | 'error'
  const [editorError, setEditorError] = useState(null);
  const [validation, setValidation] = useState({ errors: [], warnings: [], info: [] });
  const [selectedElement, setSelectedElement] = useState(null);
  const [tool, setTool] = useState('select'); // 'select' | 'zone' | 'object' | 'route' | 'place-table' | 'create-layout' | 'edit-layout'
  const [selectedObjectType, setSelectedObjectType] = useState('STAGE');
  const [pendingPlaceTable, setPendingPlaceTable] = useState(null);

  // Drag / Resize / Draw state
  const [dragState, setDragState] = useState(null);
  const [newZoneRect, setNewZoneRect] = useState(null);
  const [newObjectRect, setNewObjectRect] = useState(null);
  const [isDrawingRoute, setIsDrawingRoute] = useState(false);
  const [routePoints, setRoutePoints] = useState([]);
  const [routeName, setRouteName] = useState('Accessible Route 1');
  const [routeWidth, setRouteWidth] = useState(3);

  // Viewport
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);

  const [layoutForm, setLayoutForm] = useState({
    name: 'Main Venue',
    width: 100,
    height: 70,
    unit: 'ft',
    gridSize: 1,
  });

  // Editable draft for selected element text/number inputs to avoid per-keystroke requests
  const [propDraft, setPropDraft] = useState({});

  const svgRef = useRef(null);
  const mutationSeqRef = useRef(0);
  const layoutRef = useRef(null);
  layoutRef.current = layout;

  const reportError = useCallback((msg) => {
    setEditorError(msg);
    onError?.(msg);
  }, [onError]);

  const validateLayout = useCallback(async () => {
    if (!weddingId) return;
    try {
      const response = await venueLayoutApi.validation.get(weddingId);
      setValidation(response.data || { errors: [], warnings: [], info: [] });
    } catch {
      // Keep existing validation on transient error
    }
  }, [weddingId]);

  const loadLayout = useCallback(async () => {
    if (!weddingId) return;
    const seq = ++mutationSeqRef.current;
    try {
      setLoading(true);
      setEditorError(null);
      const response = await venueLayoutApi.get(weddingId);
      if (seq !== mutationSeqRef.current) return;
      setLayout(response.data);
      if (response.data) {
        setLayoutForm({
          name: response.data.name,
          width: response.data.width,
          height: response.data.height,
          unit: response.data.unit,
          gridSize: response.data.gridSize || 1,
        });
      }
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setSaveStatus('idle');
      await validateLayout();
    } catch (err) {
      if (err.status === 404) {
        setLayout(null);
      } else {
        reportError(err.message || 'Failed to load layout');
      }
    } finally {
      setLoading(false);
    }
  }, [weddingId, validateLayout, reportError]);

  useEffect(() => {
    loadLayout();
  }, [loadLayout]);

  // Sync property draft whenever selection changes
  useEffect(() => {
    if (!selectedElement) {
      setPropDraft({});
      return;
    }
    setPropDraft({ ...selectedElement });
  }, [selectedElement]);

  const runSequencedMutation = useCallback(async (fn) => {
    const seq = ++mutationSeqRef.current;
    setSaving(true);
    setSaveStatus('saving');
    setEditorError(null);
    try {
      const result = await fn(seq);
      if (seq === mutationSeqRef.current) {
        setSaveStatus('saved');
        await validateLayout();
      }
      return result;
    } catch (err) {
      if (seq === mutationSeqRef.current) {
        setSaveStatus('error');
        reportError(err.message || 'Failed to save changes');
      }
      throw err;
    } finally {
      if (seq === mutationSeqRef.current) {
        setSaving(false);
      }
    }
  }, [validateLayout, reportError]);

  const getSvgCoords = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const svgP = pt.matrixTransform(ctm.inverse());
    return { x: svgP.x, y: svgP.y };
  };

  const snap = (val) => {
    if (!snapToGrid || !layout) return Math.round(val * 10) / 10;
    const grid = layout.gridSize || 1;
    return Math.round(val / grid) * grid;
  };

  const handleSaveLayout = async () => {
    if (!layout) return;
    await runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.upsert(weddingId, {
        name: layout.name,
        width: layout.width,
        height: layout.height,
        unit: layout.unit,
        gridSize: layout.gridSize || 1,
      });
      if (seq === mutationSeqRef.current && response.data) {
        setLayout(response.data);
        onLayoutSaved?.();
      }
    });
  };

  const handleCreateOrEditLayout = async (e) => {
    e?.preventDefault();
    await runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.upsert(weddingId, {
        name: layoutForm.name.trim() || 'Main Venue',
        width: Number(layoutForm.width) || 100,
        height: Number(layoutForm.height) || 70,
        unit: layoutForm.unit || 'ft',
        gridSize: Number(layoutForm.gridSize) || 1,
      });
      if (seq === mutationSeqRef.current && response.data) {
        setLayout(response.data);
        setTool('select');
        onLayoutSaved?.();
      }
    });
  };

  const persistTablePlacement = async (tableId, patch) => {
    const existing = layoutRef.current?.tables?.find((t) => t.id === tableId);
    if (!existing) return;

    const merged = {
      positionX: patch.positionX !== undefined ? patch.positionX : existing.positionX,
      positionY: patch.positionY !== undefined ? patch.positionY : existing.positionY,
      rotation: patch.rotation !== undefined ? patch.rotation : (existing.rotation ?? 0),
      shape: patch.shape !== undefined ? patch.shape : (existing.shape || 'round'),
      footprintWidth: patch.footprintWidth !== undefined ? patch.footprintWidth : (existing.footprintWidth || 6),
      footprintHeight: patch.footprintHeight !== undefined ? patch.footprintHeight : (existing.footprintHeight || 6),
    };

    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.table.place(weddingId, tableId, merged);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tables: prev.tables.map((t) => (t.id === tableId ? { ...t, ...response.data } : t)),
          };
        });
        setSelectedElement((prev) =>
          prev?.type === 'table' && prev.id === tableId ? { ...prev, ...response.data } : prev
        );
        onLayoutSaved?.();
      }
      return response.data;
    });
  };

  const persistTableMetadata = async (tableId, meta) => {
    return runSequencedMutation(async (seq) => {
      const response = await tableApi.update(weddingId, tableId, meta);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tables: prev.tables.map((t) => (t.id === tableId ? { ...t, ...response.data } : t)),
          };
        });
        setSelectedElement((prev) =>
          prev?.type === 'table' && prev.id === tableId ? { ...prev, ...response.data } : prev
        );
        onLayoutSaved?.();
      }
      return response.data;
    });
  };

  const handleRemoveTableFromLayout = async (tableId) => {
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.table.remove(weddingId, tableId);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tables: prev.tables.map((t) => (t.id === tableId ? { ...t, ...response.data } : t)),
          };
        });
        setSelectedElement(null);
        onLayoutSaved?.();
      }
    });
  };

  const handleCreateZone = async (zoneData) => {
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.zones.create(weddingId, zoneData);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => (prev ? { ...prev, zones: [...(prev.zones || []), response.data] } : prev));
        setSelectedElement({ type: 'zone', id: response.data.id, ...response.data });
        setTool('select');
      }
      return response.data;
    });
  };

  const handleUpdateZone = async (zoneId, data) => {
    const oldZone = layoutRef.current?.zones?.find((z) => z.id === zoneId);
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.zones.update(weddingId, zoneId, data);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => {
          if (!prev) return prev;
          const updatedZones = (prev.zones || []).map((z) => (z.id === zoneId ? response.data : z));
          const updatedTables = data.name && oldZone && data.name !== oldZone.name
            ? (prev.tables || []).map((t) => (t.zone === oldZone.name ? { ...t, zone: data.name } : t))
            : prev.tables;
          return { ...prev, zones: updatedZones, tables: updatedTables };
        });
        setSelectedElement((prev) =>
          prev?.type === 'zone' && prev.id === zoneId ? { type: 'zone', ...response.data } : prev
        );
        if (data.name && oldZone && data.name !== oldZone.name) {
          onLayoutSaved?.();
        }
      }
      return response.data;
    });
  };

  const handleDeleteZone = async (zoneId) => {
    return runSequencedMutation(async (seq) => {
      await venueLayoutApi.zones.delete(weddingId, zoneId);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => (prev ? { ...prev, zones: (prev.zones || []).filter((z) => z.id !== zoneId) } : prev));
        setSelectedElement(null);
      }
    });
  };

  const handleCreateObject = async (objectData) => {
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.objects.create(weddingId, objectData);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => (prev ? { ...prev, objects: [...(prev.objects || []), response.data] } : prev));
        setSelectedElement({ type: 'object', id: response.data.id, ...response.data });
        setTool('select');
      }
      return response.data;
    });
  };

  const handleUpdateObject = async (objectId, data) => {
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.objects.update(weddingId, objectId, data);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) =>
          prev ? { ...prev, objects: (prev.objects || []).map((o) => (o.id === objectId ? response.data : o)) } : prev
        );
        setSelectedElement((prev) =>
          prev?.type === 'object' && prev.id === objectId ? { type: 'object', ...response.data } : prev
        );
      }
      return response.data;
    });
  };

  const handleDeleteObject = async (objectId) => {
    return runSequencedMutation(async (seq) => {
      await venueLayoutApi.objects.delete(weddingId, objectId);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => (prev ? { ...prev, objects: (prev.objects || []).filter((o) => o.id !== objectId) } : prev));
        setSelectedElement(null);
      }
    });
  };

  const handleCreateRoute = async (routeData) => {
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.routes.create(weddingId, routeData);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => (prev ? { ...prev, routes: [...(prev.routes || []), response.data] } : prev));
        setIsDrawingRoute(false);
        setRoutePoints([]);
        setTool('select');
        setSelectedElement({ type: 'route', id: response.data.id, ...response.data });
      }
      return response.data;
    });
  };

  const handleUpdateRoute = async (routeId, data) => {
    return runSequencedMutation(async (seq) => {
      const response = await venueLayoutApi.routes.update(weddingId, routeId, data);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) =>
          prev ? { ...prev, routes: (prev.routes || []).map((r) => (r.id === routeId ? response.data : r)) } : prev
        );
        setSelectedElement((prev) =>
          prev?.type === 'route' && prev.id === routeId ? { type: 'route', ...response.data } : prev
        );
      }
      return response.data;
    });
  };

  const handleDeleteRoute = async (routeId) => {
    return runSequencedMutation(async (seq) => {
      await venueLayoutApi.routes.delete(weddingId, routeId);
      if (seq === mutationSeqRef.current) {
        setLayout((prev) => (prev ? { ...prev, routes: (prev.routes || []).filter((r) => r.id !== routeId) } : prev));
        setSelectedElement(null);
      }
    });
  };

  const findElementAt = (x, y) => {
    if (!layout) return null;

    for (const table of (layout.tables || []).filter((t) => t.positionX !== null && t.positionY !== null)) {
      const shape = getTablePoints(table);
      if (shape.type === 'circle') {
        const dx = x - shape.cx;
        const dy = y - shape.cy;
        if (dx * dx + dy * dy <= shape.radius * shape.radius) {
          return { type: 'table', ...table };
        }
      } else if (pointInPolygon(x, y, shape.points)) {
        return { type: 'table', ...table };
      }
    }

    for (let i = (layout.objects || []).length - 1; i >= 0; i--) {
      const obj = layout.objects[i];
      if (x >= obj.x && x <= obj.x + obj.width && y >= obj.y && y <= obj.y + obj.height) {
        return { type: 'object', ...obj };
      }
    }

    for (let i = (layout.zones || []).length - 1; i >= 0; i--) {
      const zone = layout.zones[i];
      if (x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height) {
        return { type: 'zone', ...zone };
      }
    }

    return null;
  };

  const handleCanvasPointerDown = (e) => {
    if (!layout) return;
    const { x: rawX, y: rawY } = getSvgCoords(e);
    const sx = Math.max(0, Math.min(snap(rawX), layout.width));
    const sy = Math.max(0, Math.min(snap(rawY), layout.height));

    if (tool === 'place-table' && pendingPlaceTable) {
      const shape = pendingPlaceTable.shape || 'round';
      const footprintWidth = pendingPlaceTable.footprintWidth || (shape === 'round' ? 6 : 8);
      const footprintHeight = pendingPlaceTable.footprintHeight || (shape === 'round' ? 6 : 4);
      const rotation = pendingPlaceTable.rotation || 0;
      const { x: clampedX, y: clampedY } = clampTableCenter(
        sx,
        sy,
        shape,
        footprintWidth,
        footprintHeight,
        rotation,
        layout.width,
        layout.height
      );

      persistTablePlacement(pendingPlaceTable.id, {
        positionX: clampedX,
        positionY: clampedY,
        rotation,
        shape,
        footprintWidth,
        footprintHeight,
      }).then((updated) => {
        if (updated) {
          setSelectedElement({ type: 'table', ...updated });
        }
      }).catch(() => {});
      setPendingPlaceTable(null);
      setTool('select');
      return;
    }

    if (tool === 'zone') {
      setNewZoneRect({ startX: sx, startY: sy, x: sx, y: sy, width: 0, height: 0 });
      return;
    }

    if (tool === 'object') {
      setNewObjectRect({ startX: sx, startY: sy, x: sx, y: sy, width: 0, height: 0 });
      return;
    }

    if (tool === 'route' || isDrawingRoute) {
      setIsDrawingRoute(true);
      setRoutePoints((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.x === sx && last.y === sy) return prev;
        return [...prev, { x: sx, y: sy }];
      });
      return;
    }

    // Select & drag
    const clicked = findElementAt(rawX, rawY);
    if (clicked) {
      setSelectedElement(clicked);
      const originX = clicked.type === 'table' ? clicked.positionX : clicked.x;
      const originY = clicked.type === 'table' ? clicked.positionY : clicked.y;
      setDragState({
        mode: 'move',
        type: clicked.type,
        id: clicked.id,
        offsetX: rawX - originX,
        offsetY: rawY - originY,
        initial: clicked,
        moved: false,
      });
    } else {
      setSelectedElement(null);
    }
  };

  const handleCanvasPointerMove = (e) => {
    if (!layout) return;
    const { x: rawX, y: rawY } = getSvgCoords(e);

    if (tool === 'zone' && newZoneRect) {
      const cx = Math.max(0, Math.min(snap(rawX), layout.width));
      const cy = Math.max(0, Math.min(snap(rawY), layout.height));
      setNewZoneRect((prev) => ({
        ...prev,
        x: Math.min(prev.startX, cx),
        y: Math.min(prev.startY, cy),
        width: Math.abs(cx - prev.startX),
        height: Math.abs(cy - prev.startY),
      }));
      return;
    }

    if (tool === 'object' && newObjectRect) {
      const cx = Math.max(0, Math.min(snap(rawX), layout.width));
      const cy = Math.max(0, Math.min(snap(rawY), layout.height));
      setNewObjectRect((prev) => ({
        ...prev,
        x: Math.min(prev.startX, cx),
        y: Math.min(prev.startY, cy),
        width: Math.abs(cx - prev.startX),
        height: Math.abs(cy - prev.startY),
      }));
      return;
    }

    if (!dragState) return;

    if (dragState.mode === 'resize') {
      const minSize = 2;
      const targetX = Math.max(0, Math.min(snap(rawX), layout.width));
      const targetY = Math.max(0, Math.min(snap(rawY), layout.height));
      const newW = Math.max(minSize, targetX - dragState.originX);
      const newH = Math.max(minSize, targetY - dragState.originY);

      setDragState((prev) => (prev ? { ...prev, moved: true, currentW: newW, currentH: newH } : prev));
      setSaveStatus('unsaved');

      if (dragState.type === 'zone') {
        setLayout((prev) =>
          prev ? { ...prev, zones: prev.zones.map((z) => (z.id === dragState.id ? { ...z, width: newW, height: newH } : z)) } : prev
        );
      } else if (dragState.type === 'object') {
        setLayout((prev) =>
          prev ? { ...prev, objects: prev.objects.map((o) => (o.id === dragState.id ? { ...o, width: newW, height: newH } : o)) } : prev
        );
      }
      return;
    }

    // Move mode
    let nx = snap(rawX - dragState.offsetX);
    let ny = snap(rawY - dragState.offsetY);

    if (dragState.type === 'table') {
      const t = dragState.initial;
      const clamped = clampTableCenter(
        nx,
        ny,
        t.shape || 'round',
        t.footprintWidth,
        t.footprintHeight,
        t.rotation,
        layout.width,
        layout.height
      );
      nx = clamped.x;
      ny = clamped.y;

      setDragState((prev) => (prev ? { ...prev, moved: true, currentX: nx, currentY: ny } : prev));
      setSaveStatus('unsaved');
      setLayout((prev) =>
        prev ? { ...prev, tables: prev.tables.map((tb) => (tb.id === dragState.id ? { ...tb, positionX: nx, positionY: ny } : tb)) } : prev
      );
    } else if (dragState.type === 'zone') {
      const z = dragState.initial;
      nx = Math.max(0, Math.min(nx, layout.width - z.width));
      ny = Math.max(0, Math.min(ny, layout.height - z.height));

      setDragState((prev) => (prev ? { ...prev, moved: true, currentX: nx, currentY: ny } : prev));
      setSaveStatus('unsaved');
      setLayout((prev) =>
        prev ? { ...prev, zones: prev.zones.map((zn) => (zn.id === dragState.id ? { ...zn, x: nx, y: ny } : zn)) } : prev
      );
    } else if (dragState.type === 'object') {
      const o = dragState.initial;
      nx = Math.max(0, Math.min(nx, layout.width - o.width));
      ny = Math.max(0, Math.min(ny, layout.height - o.height));

      setDragState((prev) => (prev ? { ...prev, moved: true, currentX: nx, currentY: ny } : prev));
      setSaveStatus('unsaved');
      setLayout((prev) =>
        prev ? { ...prev, objects: prev.objects.map((ob) => (ob.id === dragState.id ? { ...ob, x: nx, y: ny } : ob)) } : prev
      );
    }
  };

  const handleCanvasPointerUp = () => {
    if (tool === 'zone' && newZoneRect) {
      const w = newZoneRect.width >= 2 ? newZoneRect.width : Math.min(20, layout.width - newZoneRect.x);
      const h = newZoneRect.height >= 2 ? newZoneRect.height : Math.min(15, layout.height - newZoneRect.y);
      const existingCount = (layout?.zones?.length || 0) + 1;
      const zoneName = `Zone ${existingCount}`;
      setNewZoneRect(null);
      if (w >= 1 && h >= 1) {
        handleCreateZone({
          name: zoneName,
          type: 'STANDARD',
          x: newZoneRect.x,
          y: newZoneRect.y,
          width: w,
          height: h,
          color: '#3B82F6',
        }).catch(() => {});
      }
      return;
    }

    if (tool === 'object' && newObjectRect) {
      const preset = OBJECT_TYPES.find((t) => t.value === selectedObjectType) || OBJECT_TYPES[0];
      const w = newObjectRect.width >= 2 ? newObjectRect.width : Math.min(preset.defaultW, layout.width - newObjectRect.x);
      const h = newObjectRect.height >= 2 ? newObjectRect.height : Math.min(preset.defaultH, layout.height - newObjectRect.y);
      setNewObjectRect(null);
      if (w >= 1 && h >= 1) {
        handleCreateObject({
          type: preset.value,
          label: preset.label,
          x: newObjectRect.x,
          y: newObjectRect.y,
          width: w,
          height: h,
          rotation: 0,
          shape: preset.shape,
          blocksSeating: preset.blocksSeating,
          blocksRoute: preset.blocksRoute,
        }).catch(() => {});
      }
      return;
    }

    if (!dragState) return;
    const finished = dragState;
    setDragState(null);

    if (!finished.moved) return;

    if (finished.mode === 'resize') {
      if (finished.type === 'zone') {
        handleUpdateZone(finished.id, { width: finished.currentW, height: finished.currentH }).catch(() => {});
      } else if (finished.type === 'object') {
        handleUpdateObject(finished.id, { width: finished.currentW, height: finished.currentH }).catch(() => {});
      }
      return;
    }

    if (finished.type === 'table') {
      persistTablePlacement(finished.id, {
        positionX: finished.currentX,
        positionY: finished.currentY,
      }).catch(() => {});
    } else if (finished.type === 'zone') {
      handleUpdateZone(finished.id, { x: finished.currentX, y: finished.currentY }).catch(() => {});
    } else if (finished.type === 'object') {
      handleUpdateObject(finished.id, { x: finished.currentX, y: finished.currentY }).catch(() => {});
    }
  };

  const handleStartResize = (e, element) => {
    e.stopPropagation();
    setDragState({
      mode: 'resize',
      type: element.type,
      id: element.id,
      originX: element.x,
      originY: element.y,
      currentW: element.width,
      currentH: element.height,
      moved: false,
    });
  };

  const handleFinishRoute = async () => {
    if (routePoints.length < 2 || !routeName.trim()) return;
    await handleCreateRoute({
      name: routeName.trim(),
      pointsJson: JSON.stringify(routePoints),
      width: Number(routeWidth) || 3,
    }).catch(() => {});
  };

  const handleCancelRoute = () => {
    setIsDrawingRoute(false);
    setRoutePoints([]);
    setTool('select');
  };

  const handleUndoRoutePoint = () => {
    setRoutePoints((prev) => prev.slice(0, -1));
  };

  const handleZoomIn = () => setZoom((z) => Math.min(Number((z * 1.25).toFixed(2)), 4));
  const handleZoomOut = () => setZoom((z) => Math.max(Number((z / 1.25).toFixed(2)), 0.5));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const selectById = (id) => {
    if (!layout) return;
    const table = layout.tables?.find((t) => t.id === id);
    if (table) return setSelectedElement({ type: 'table', ...table });
    const zone = layout.zones?.find((z) => z.id === id);
    if (zone) return setSelectedElement({ type: 'zone', ...zone });
    const obj = layout.objects?.find((o) => o.id === id);
    if (obj) return setSelectedElement({ type: 'object', ...obj });
    const route = layout.routes?.find((r) => r.id === id);
    if (route) return setSelectedElement({ type: 'route', ...route });
  };

  const getTableColor = (table) => {
    if (table.zone) {
      const zone = layout?.zones?.find((z) => z.name === table.zone);
      if (zone) return zone.color;
    }
    return '#701F35';
  };

  const unplacedTables = layout?.tables?.filter((t) => t.positionX === null || t.positionY === null) || [];
  const placedTables = layout?.tables?.filter((t) => t.positionX !== null && t.positionY !== null) || [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-wedwise-burgundy" />
      </div>
    );
  }

  if (!layout) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-wedwise-charcoal/70 space-y-5">
        <div className="w-16 h-16 rounded-full bg-wedwise-beige flex items-center justify-center">
          <MapPin className="w-8 h-8 text-wedwise-burgundy/50" aria-hidden="true" />
        </div>
        <h3 className="text-xl font-semibold text-wedwise-charcoal">
          Your venue layout hasn&apos;t been created yet.
        </h3>
        <Button onClick={() => setTool('create-layout')} className="bg-wedwise-burgundy text-white px-6 py-2.5">
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
          Create Venue Layout
        </Button>

        {tool === 'create-layout' && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form onSubmit={handleCreateOrEditLayout} className="bg-white rounded-2xl shadow-xl p-6 max-w-md w-full space-y-4">
              <h3 className="text-xl font-bold text-wedwise-burgundy">Create Venue Layout</h3>
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Venue Name</label>
                <Input value={layoutForm.name} onChange={(e) => setLayoutForm({ ...layoutForm, name: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Width</label>
                  <Input type="number" min="10" value={layoutForm.width} onChange={(e) => setLayoutForm({ ...layoutForm, width: parseFloat(e.target.value) || 0 })} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Height</label>
                  <Input type="number" min="10" value={layoutForm.height} onChange={(e) => setLayoutForm({ ...layoutForm, height: parseFloat(e.target.value) || 0 })} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Unit</label>
                  <Select value={layoutForm.unit} onValueChange={(value) => setLayoutForm({ ...layoutForm, unit: value })}>
                    <Select.Item value="ft">Feet (ft)</Select.Item>
                    <Select.Item value="m">Metres (m)</Select.Item>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Grid Size</label>
                  <Input type="number" min="0.5" step="0.5" value={layoutForm.gridSize} onChange={(e) => setLayoutForm({ ...layoutForm, gridSize: parseFloat(e.target.value) || 1 })} required />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setTool('select')}>Cancel</Button>
                <Button type="submit" disabled={saving}>Create Layout</Button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Compute viewBox for zoom/pan
  const vbWidth = layout.width / zoom;
  const vbHeight = layout.height / zoom;
  const vbX = Math.max(0, Math.min(pan.x + (layout.width - vbWidth) / 2, layout.width - vbWidth));
  const vbY = Math.max(0, Math.min(pan.y + (layout.height - vbHeight) / 2, layout.height - vbHeight));
  const viewBoxStr = `${vbX} ${vbY} ${vbWidth} ${vbHeight}`;

  const gridSize = layout.gridSize || 1;
  const gridStep = layout.width / gridSize > 60 ? gridSize * 5 : gridSize;
  const gridLines = [];
  for (let x = 0; x <= layout.width; x += gridStep) {
    gridLines.push(<line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={layout.height} stroke="#E5E7EB" strokeWidth={0.15} />);
  }
  for (let y = 0; y <= layout.height; y += gridStep) {
    gridLines.push(<line key={`hy-${y}`} x1={0} y1={y} x2={layout.width} y2={y} stroke="#E5E7EB" strokeWidth={0.15} />);
  }

  const totalIssues = validation.errors.length + validation.warnings.length + validation.info.length;

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full bg-white">
      {/* Top Toolbar */}
      <div className="bg-wedwise-burgundy text-white px-4 py-2.5 flex flex-wrap justify-between items-center gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded bg-wedwise-gold/20 border border-wedwise-gold/40 flex items-center justify-center shrink-0">
            <Layout className="w-4 h-4 text-wedwise-gold-light" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-sm truncate">{layout.name}</h2>
              <span className="text-xs opacity-80 whitespace-nowrap">
                {layout.width} × {layout.height} {layout.unit}
              </span>
              <Badge
                variant={saveStatus === 'saved' ? 'success' : saveStatus === 'error' ? 'destructive' : 'secondary'}
                size="sm"
              >
                {saveStatus === 'saving'
                  ? 'Saving...'
                  : saveStatus === 'saved'
                  ? 'Saved'
                  : saveStatus === 'error'
                  ? 'Save Error'
                  : saveStatus === 'unsaved'
                  ? 'Unsaved'
                  : 'Ready'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={() => setTool('edit-layout')} title="Venue Settings">
            <Settings className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={handleZoomOut} disabled={zoom <= 0.5} title="Zoom Out">
            <Minus className="w-4 h-4" aria-hidden="true" />
          </Button>
          <span className="text-xs px-1 min-w-[3rem] text-center">{Math.round(zoom * 100)}%</span>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={handleZoomIn} disabled={zoom >= 4} title="Zoom In">
            <Plus className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={handleResetView} title="Fit / Reset View">
            <Maximize className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={cn('text-white hover:bg-white/10', showGrid && 'bg-white/20')}
            onClick={() => setShowGrid((g) => !g)}
            title="Toggle Grid"
          >
            <Grid className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={cn('text-white hover:bg-white/10', snapToGrid && 'bg-white/20')}
            onClick={() => setSnapToGrid((s) => !s)}
            title="Snap to Grid"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            onClick={handleSaveLayout}
            disabled={saving}
            className="bg-wedwise-gold text-wedwise-charcoal hover:bg-wedwise-gold-light ml-1"
          >
            <Save className="w-4 h-4 mr-1.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Layout'}
          </Button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {editorError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between gap-2 text-sm text-red-800 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>{editorError}</span>
          </div>
          <button type="button" onClick={() => setEditorError(null)} className="text-red-600 hover:text-red-800">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main 3-Panel Editor */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Library */}
        <aside className="w-full lg:w-60 xl:w-64 shrink-0 min-h-0 max-h-56 lg:max-h-none bg-wedwise-ivory/50 border-b lg:border-b-0 lg:border-r border-wedwise-beige p-3 overflow-y-auto space-y-5">
          <div>
            <h3 className="text-xs font-semibold text-wedwise-charcoal/70 uppercase tracking-wider mb-2">Tools</h3>
            <div className="space-y-1.5">
              <Button
                variant={tool === 'select' && !isDrawingRoute ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => {
                  setTool('select');
                  setPendingPlaceTable(null);
                  setIsDrawingRoute(false);
                }}
                className="w-full justify-start"
              >
                Select / Move
              </Button>
              <Button
                variant={tool === 'zone' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => {
                  setTool('zone');
                  setPendingPlaceTable(null);
                  setIsDrawingRoute(false);
                }}
                className="w-full justify-start"
              >
                <Plus className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                Add Seating Zone
              </Button>
              <div className="space-y-1 pt-1">
                <Button
                  variant={tool === 'object' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    setTool('object');
                    setPendingPlaceTable(null);
                    setIsDrawingRoute(false);
                  }}
                  className="w-full justify-start"
                >
                  <Plus className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                  Add Venue Object
                </Button>
                <Select
                  value={selectedObjectType}
                  onValueChange={(val) => {
                    setSelectedObjectType(val);
                    setTool('object');
                    setPendingPlaceTable(null);
                    setIsDrawingRoute(false);
                  }}
                  aria-label="Venue Object Type"
                  className="h-8 text-xs"
                >
                  {OBJECT_TYPES.map((ot) => (
                    <Select.Item key={ot.value} value={ot.value}>{ot.label}</Select.Item>
                  ))}
                </Select>
              </div>
              <Button
                variant={tool === 'route' || isDrawingRoute ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => {
                  setTool('route');
                  setPendingPlaceTable(null);
                  setIsDrawingRoute(true);
                  setRoutePoints([]);
                  setRouteName(`Accessible Route ${(layout.routes?.length || 0) + 1}`);
                }}
                className="w-full justify-start"
              >
                <Plus className="w-3.5 h-3.5 mr-2" aria-hidden="true" />
                Draw Accessible Route
              </Button>
            </div>
          </div>

          {/* Unplaced Tables */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-wedwise-charcoal/70 uppercase tracking-wider">Unplaced Tables</h3>
              <Badge variant="secondary" size="sm">{unplacedTables.length}</Badge>
            </div>
            {unplacedTables.length === 0 ? (
              <p className="text-xs text-wedwise-charcoal/50">All tables placed.</p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {unplacedTables.map((table) => (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => {
                      setPendingPlaceTable(table);
                      setSelectedElement({ type: 'table', ...table });
                      setTool('place-table');
                      setIsDrawingRoute(false);
                    }}
                    className={cn(
                      'w-full text-left p-2 border rounded-lg transition-colors',
                      pendingPlaceTable?.id === table.id
                        ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy'
                        : 'bg-white border-wedwise-beige hover:bg-wedwise-beige/50'
                    )}
                  >
                    <div className="flex justify-between items-center gap-1">
                      <span className="font-medium text-wedwise-charcoal text-xs truncate">{table.name}</span>
                      <Badge variant="secondary" size="sm">{table.zone || 'No zone'}</Badge>
                    </div>
                    <p className="text-[11px] text-wedwise-charcoal/60">{table.capacity} seats • Click canvas</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Zones List */}
          <div>
            <h3 className="text-xs font-semibold text-wedwise-charcoal/70 uppercase tracking-wider mb-2">
              Zones ({(layout.zones || []).length})
            </h3>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {(layout.zones || []).map((zone) => (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedElement({ type: 'zone', ...zone })}
                  className={cn(
                    'w-full text-left p-2 border rounded-lg transition-colors flex items-center gap-2',
                    selectedElement?.type === 'zone' && selectedElement.id === zone.id
                      ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy'
                      : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                  )}
                >
                  <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: zone.color }} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-wedwise-charcoal truncate">{zone.name}</p>
                    <p className="text-[11px] text-wedwise-charcoal/50">{zone.type}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Venue Objects List */}
          <div>
            <h3 className="text-xs font-semibold text-wedwise-charcoal/70 uppercase tracking-wider mb-2">
              Venue Objects ({(layout.objects || []).length})
            </h3>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {(layout.objects || []).map((obj) => {
                const ot = OBJECT_TYPES.find((t) => t.value === obj.type);
                return (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => setSelectedElement({ type: 'object', ...obj })}
                    className={cn(
                      'w-full text-left p-2 border rounded-lg transition-colors flex items-center gap-2',
                      selectedElement?.type === 'object' && selectedElement.id === obj.id
                        ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy'
                        : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                    )}
                  >
                    <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: ot?.color || '#6B7280' }} />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-wedwise-charcoal truncate">{obj.label}</p>
                      <p className="text-[11px] text-wedwise-charcoal/50">{obj.type}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Routes List */}
          <div>
            <h3 className="text-xs font-semibold text-wedwise-charcoal/70 uppercase tracking-wider mb-2">
              Accessible Routes ({(layout.routes || []).length})
            </h3>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {(layout.routes || []).map((route) => (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => setSelectedElement({ type: 'route', ...route })}
                  className={cn(
                    'w-full text-left p-2 border rounded-lg transition-colors flex items-center gap-2',
                    selectedElement?.type === 'route' && selectedElement.id === route.id
                      ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy'
                      : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                  )}
                >
                  <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-wedwise-charcoal truncate">{route.name}</p>
                    <p className="text-[11px] text-wedwise-charcoal/50">Width: {route.width} {layout.unit}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Central Canvas */}
        <div className="flex-1 relative min-h-[340px] lg:min-h-0 bg-wedwise-ivory/20 overflow-hidden">
          {tool === 'place-table' && pendingPlaceTable && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-wedwise-burgundy text-white text-xs px-3 py-1.5 rounded-full shadow flex items-center gap-2">
              <span>Click on canvas to place <strong>{pendingPlaceTable.name}</strong></span>
              <button
                type="button"
                onClick={() => { setPendingPlaceTable(null); setTool('select'); }}
                className="underline"
              >
                Cancel
              </button>
            </div>
          )}

          {(tool === 'zone' || tool === 'object') && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-wedwise-charcoal text-white text-xs px-3 py-1.5 rounded-full shadow">
              {tool === 'zone' ? 'Click & drag (or click) on canvas to place Seating Zone' : `Click & drag (or click) to place ${OBJECT_TYPES.find((t) => t.value === selectedObjectType)?.label}`}
            </div>
          )}

          <svg
            ref={svgRef}
            className={cn(
              'w-full h-full select-none',
              tool === 'select' && !isDrawingRoute ? 'cursor-default' : 'cursor-crosshair'
            )}
            viewBox={viewBoxStr}
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
          >
            <defs>
              <marker id="arrowhead" markerWidth="6" markerHeight="5" refX="5" refY="2.5" orient="auto">
                <polygon points="0 0, 6 2.5, 0 5" fill="#10B981" />
              </marker>
            </defs>

            <rect x={0} y={0} width={layout.width} height={layout.height} fill="#FFFFFF" />
            {showGrid && <g>{gridLines}</g>}

            <rect
              x={0}
              y={0}
              width={layout.width}
              height={layout.height}
              fill="none"
              stroke="#701F35"
              strokeWidth="0.4"
              strokeDasharray="1.5 1.5"
            />

            {/* Zones */}
            {(layout.zones || []).map((zone) => {
              const isSelected = selectedElement?.type === 'zone' && selectedElement.id === zone.id;
              return (
                <g key={zone.id}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    fill={zone.color}
                    fillOpacity="0.15"
                    stroke={zone.color}
                    strokeWidth={isSelected ? 0.5 : 0.3}
                    className="cursor-move"
                  />
                  <text x={zone.x + 1} y={zone.y + 3} fontSize="2.2" fill={zone.color} fontWeight="600" pointerEvents="none">
                    {zone.name}
                  </text>
                  {isSelected && (
                    <>
                      <rect
                        x={zone.x - 0.4}
                        y={zone.y - 0.4}
                        width={zone.width + 0.8}
                        height={zone.height + 0.8}
                        fill="none"
                        stroke="#701F35"
                        strokeWidth="0.35"
                        strokeDasharray="1 1"
                        pointerEvents="none"
                      />
                      <rect
                        x={zone.x + zone.width - 1.2}
                        y={zone.y + zone.height - 1.2}
                        width={2.4}
                        height={2.4}
                        fill="#701F35"
                        className="cursor-nwse-resize"
                        onPointerDown={(e) => handleStartResize(e, { type: 'zone', ...zone })}
                      />
                    </>
                  )}
                </g>
              );
            })}

            {/* Venue Objects */}
            {(layout.objects || []).map((obj) => {
              const objType = OBJECT_TYPES.find((t) => t.value === obj.type);
              const color = objType?.color || '#6B7280';
              const isSelected = selectedElement?.type === 'object' && selectedElement.id === obj.id;
              const rot = obj.rotation ? `rotate(${obj.rotation} ${obj.x + obj.width / 2} ${obj.y + obj.height / 2})` : undefined;
              return (
                <g key={obj.id} transform={rot}>
                  {obj.shape === 'ellipse' ? (
                    <ellipse
                      cx={obj.x + obj.width / 2}
                      cy={obj.y + obj.height / 2}
                      rx={obj.width / 2}
                      ry={obj.height / 2}
                      fill={color}
                      fillOpacity="0.22"
                      stroke={color}
                      strokeWidth={isSelected ? 0.5 : 0.3}
                      className="cursor-move"
                    />
                  ) : (
                    <rect
                      x={obj.x}
                      y={obj.y}
                      width={obj.width}
                      height={obj.height}
                      fill={color}
                      fillOpacity="0.22"
                      stroke={color}
                      strokeWidth={isSelected ? 0.5 : 0.3}
                      className="cursor-move"
                    />
                  )}
                  <text
                    x={obj.x + obj.width / 2}
                    y={obj.y + obj.height / 2 + 0.7}
                    textAnchor="middle"
                    fontSize="2"
                    fill="#29252A"
                    fontWeight="600"
                    pointerEvents="none"
                  >
                    {obj.label}
                  </text>
                  {isSelected && (
                    <>
                      <rect
                        x={obj.x - 0.4}
                        y={obj.y - 0.4}
                        width={obj.width + 0.8}
                        height={obj.height + 0.8}
                        fill="none"
                        stroke="#701F35"
                        strokeWidth="0.35"
                        strokeDasharray="1 1"
                        pointerEvents="none"
                      />
                      <rect
                        x={obj.x + obj.width - 1.2}
                        y={obj.y + obj.height - 1.2}
                        width={2.4}
                        height={2.4}
                        fill="#701F35"
                        className="cursor-nwse-resize"
                        onPointerDown={(e) => handleStartResize(e, { type: 'object', ...obj })}
                      />
                    </>
                  )}
                </g>
              );
            })}

            {/* Placed Tables */}
            {placedTables.map((table) => {
              const shape = getTablePoints(table);
              const color = getTableColor(table);
              const isSelected = selectedElement?.type === 'table' && selectedElement.id === table.id;
              return (
                <g key={table.id} className="cursor-move">
                  {shape.type === 'circle' ? (
                    <circle
                      cx={shape.cx}
                      cy={shape.cy}
                      r={shape.radius}
                      fill={color}
                      fillOpacity="0.25"
                      stroke={isSelected ? '#701F35' : color}
                      strokeWidth={isSelected ? 0.55 : 0.35}
                    />
                  ) : (
                    <polygon
                      points={shape.points.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill={color}
                      fillOpacity="0.25"
                      stroke={isSelected ? '#701F35' : color}
                      strokeWidth={isSelected ? 0.55 : 0.35}
                    />
                  )}
                  <text
                    x={shape.cx}
                    y={shape.cy + 0.4}
                    textAnchor="middle"
                    fontSize="1.8"
                    fill="#29252A"
                    fontWeight="600"
                    pointerEvents="none"
                  >
                    {table.name}
                  </text>
                  <text
                    x={shape.cx}
                    y={shape.cy + 2.2}
                    textAnchor="middle"
                    fontSize="1.3"
                    fill="#6B7280"
                    pointerEvents="none"
                  >
                    {table.capacity} seats
                  </text>
                </g>
              );
            })}

            {/* Accessible Routes */}
            {(layout.routes || []).map((route) => {
              let points = [];
              try {
                points = JSON.parse(route.pointsJson);
              } catch {
                points = [];
              }
              const isSelected = selectedElement?.type === 'route' && selectedElement.id === route.id;
              return (
                <g
                  key={route.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedElement({ type: 'route', ...route });
                  }}
                >
                  <polyline
                    points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={isSelected ? '#047857' : '#10B981'}
                    strokeWidth={Math.max(0.6, (route.width || 3) * 0.35)}
                    strokeDasharray="1.5 1"
                    markerEnd="url(#arrowhead)"
                  />
                  {points.length > 0 && (
                    <text x={points[0].x} y={points[0].y - 1} fontSize="1.8" fill="#047857" fontWeight="600" pointerEvents="none">
                      {route.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Draft previews */}
            {newZoneRect && newZoneRect.width > 0 && newZoneRect.height > 0 && (
              <rect
                x={newZoneRect.x}
                y={newZoneRect.y}
                width={newZoneRect.width}
                height={newZoneRect.height}
                fill="#3B82F6"
                fillOpacity="0.2"
                stroke="#3B82F6"
                strokeWidth="0.4"
                strokeDasharray="1 1"
              />
            )}
            {newObjectRect && newObjectRect.width > 0 && newObjectRect.height > 0 && (
              <rect
                x={newObjectRect.x}
                y={newObjectRect.y}
                width={newObjectRect.width}
                height={newObjectRect.height}
                fill="#6B7280"
                fillOpacity="0.25"
                stroke="#6B7280"
                strokeWidth="0.4"
                strokeDasharray="1 1"
              />
            )}
            {isDrawingRoute && routePoints.length > 0 && (
              <g>
                <polyline
                  points={routePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth={Math.max(0.6, (Number(routeWidth) || 3) * 0.35)}
                  strokeDasharray="1.5 1"
                  markerEnd="url(#arrowhead)"
                />
                {routePoints.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={0.8} fill="#10B981" stroke="#701F35" strokeWidth="0.25" />
                ))}
              </g>
            )}
          </svg>

          {/* Route Drawing Controls (contained inside canvas) */}
          {isDrawingRoute && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-white border border-wedwise-beige rounded-xl shadow-lg p-3 w-[92%] max-w-md space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-wedwise-burgundy">Drawing Accessible Route</span>
                <span className="text-wedwise-charcoal/60">{routePoints.length} waypoint(s) • Click canvas to add</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Input
                    value={routeName}
                    onChange={(e) => setRouteName(e.target.value)}
                    placeholder="Route name"
                    className="h-8 text-xs"
                  />
                </div>
                <Input
                  type="number"
                  min="1"
                  step="0.5"
                  value={routeWidth}
                  onChange={(e) => setRouteWidth(parseFloat(e.target.value) || 3)}
                  placeholder="Width"
                  className="h-8 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={handleUndoRoutePoint} disabled={routePoints.length === 0}>
                  Undo Point
                </Button>
                <Button variant="destructive" size="sm" onClick={handleCancelRoute}>
                  Cancel
                </Button>
                <Button size="sm" onClick={handleFinishRoute} disabled={routePoints.length < 2 || !routeName.trim() || saving}>
                  <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                  Finish Route
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right Properties Panel */}
        <aside className="w-full lg:w-72 shrink-0 min-h-0 max-h-64 lg:max-h-none bg-wedwise-ivory/50 border-t lg:border-t-0 lg:border-l border-wedwise-beige p-3 overflow-y-auto">
          {selectedElement ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-wedwise-charcoal capitalize">
                  {selectedElement.type} Properties
                </h3>
                <button type="button" onClick={() => setSelectedElement(null)} className="text-wedwise-charcoal/50 hover:text-wedwise-charcoal">
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {selectedElement.type === 'table' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Table Name</label>
                    <Input
                      value={propDraft.name ?? ''}
                      onChange={(e) => setPropDraft((p) => ({ ...p, name: e.target.value }))}
                      onBlur={() => {
                        if (propDraft.name && propDraft.name !== selectedElement.name) {
                          persistTableMetadata(selectedElement.id, { name: propDraft.name }).catch(() => {});
                        }
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Capacity</label>
                      <Input
                        type="number"
                        min="1"
                        value={propDraft.capacity ?? 1}
                        onChange={(e) => setPropDraft((p) => ({ ...p, capacity: parseInt(e.target.value, 10) || 1 }))}
                        onBlur={() => {
                          if (propDraft.capacity && propDraft.capacity !== selectedElement.capacity) {
                            persistTableMetadata(selectedElement.id, { capacity: propDraft.capacity }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Shape</label>
                      <Select
                        value={selectedElement.shape || 'round'}
                        onValueChange={(value) => {
                          const footprintHeight = value === 'round'
                            ? (selectedElement.footprintWidth || 6)
                            : (selectedElement.footprintHeight || 4);
                          persistTablePlacement(selectedElement.id, { shape: value, footprintHeight }).catch(() => {});
                        }}
                        className="h-8 text-xs"
                      >
                        {TABLE_SHAPES.map((s) => (
                          <Select.Item key={s.value} value={s.value}>{s.label}</Select.Item>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Seating Zone</label>
                    <Select
                      value={selectedElement.zone || ''}
                      onValueChange={(value) => {
                        persistTableMetadata(selectedElement.id, { zone: value || null }).catch(() => {});
                      }}
                      className="h-8 text-xs"
                    >
                      <Select.Item value="">No zone</Select.Item>
                      {(layout.zones || []).map((z) => (
                        <Select.Item key={z.id} value={z.name}>{z.name}</Select.Item>
                      ))}
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Pos X</label>
                      <Input
                        type="number"
                        value={propDraft.positionX ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, positionX: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.positionX) && propDraft.positionX !== selectedElement.positionX) {
                            persistTablePlacement(selectedElement.id, { positionX: propDraft.positionX }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Pos Y</label>
                      <Input
                        type="number"
                        value={propDraft.positionY ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, positionY: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.positionY) && propDraft.positionY !== selectedElement.positionY) {
                            persistTablePlacement(selectedElement.id, { positionY: propDraft.positionY }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">
                        {selectedElement.shape === 'round' ? 'Diameter' : 'Width'}
                      </label>
                      <Input
                        type="number"
                        min="2"
                        value={propDraft.footprintWidth ?? 6}
                        onChange={(e) => setPropDraft((p) => ({ ...p, footprintWidth: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (propDraft.footprintWidth > 0 && propDraft.footprintWidth !== selectedElement.footprintWidth) {
                            persistTablePlacement(selectedElement.id, { footprintWidth: propDraft.footprintWidth }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    {selectedElement.shape === 'rectangle' && (
                      <div>
                        <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Height</label>
                        <Input
                          type="number"
                          min="2"
                          value={propDraft.footprintHeight ?? 4}
                          onChange={(e) => setPropDraft((p) => ({ ...p, footprintHeight: parseFloat(e.target.value) }))}
                          onBlur={() => {
                            if (propDraft.footprintHeight > 0 && propDraft.footprintHeight !== selectedElement.footprintHeight) {
                              persistTablePlacement(selectedElement.id, { footprintHeight: propDraft.footprintHeight }).catch(() => {});
                            }
                          }}
                          className="h-8 text-xs"
                        />
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Rotation (°)</label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        value={propDraft.rotation ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, rotation: parseFloat(e.target.value) || 0 }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.rotation) && propDraft.rotation !== selectedElement.rotation) {
                            persistTablePlacement(selectedElement.id, { rotation: propDraft.rotation }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2"
                        onClick={() => persistTablePlacement(selectedElement.id, { rotation: ((selectedElement.rotation || 0) + 45) % 360 }).catch(() => {})}
                        title="Rotate +45°"
                      >
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full"
                    onClick={() => handleRemoveTableFromLayout(selectedElement.id).catch(() => {})}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Unplace Table
                  </Button>
                </div>
              )}

              {selectedElement.type === 'zone' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Zone Name</label>
                    <Input
                      value={propDraft.name ?? ''}
                      onChange={(e) => setPropDraft((p) => ({ ...p, name: e.target.value }))}
                      onBlur={() => {
                        if (propDraft.name && propDraft.name !== selectedElement.name) {
                          handleUpdateZone(selectedElement.id, { name: propDraft.name }).catch(() => {});
                        }
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Type</label>
                      <Select
                        value={selectedElement.type_value || selectedElement.type === 'zone' ? (layout.zones?.find((z) => z.id === selectedElement.id)?.type || 'STANDARD') : 'STANDARD'}
                        onValueChange={(value) => {
                          const preset = ZONE_TYPES.find((zt) => zt.value === value);
                          handleUpdateZone(selectedElement.id, { type: value, ...(preset ? { color: preset.color } : {}) }).catch(() => {});
                        }}
                        className="h-8 text-xs"
                      >
                        {ZONE_TYPES.map((zt) => (
                          <Select.Item key={zt.value} value={zt.value}>{zt.label}</Select.Item>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Color</label>
                      <Input
                        type="color"
                        value={propDraft.color || '#3B82F6'}
                        onChange={(e) => {
                          setPropDraft((p) => ({ ...p, color: e.target.value }));
                          handleUpdateZone(selectedElement.id, { color: e.target.value }).catch(() => {});
                        }}
                        className="h-8 p-1"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">X</label>
                      <Input
                        type="number"
                        value={propDraft.x ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, x: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.x) && propDraft.x !== selectedElement.x) {
                            handleUpdateZone(selectedElement.id, { x: propDraft.x }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Y</label>
                      <Input
                        type="number"
                        value={propDraft.y ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, y: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.y) && propDraft.y !== selectedElement.y) {
                            handleUpdateZone(selectedElement.id, { y: propDraft.y }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Width</label>
                      <Input
                        type="number"
                        min="1"
                        value={propDraft.width ?? 10}
                        onChange={(e) => setPropDraft((p) => ({ ...p, width: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (propDraft.width > 0 && propDraft.width !== selectedElement.width) {
                            handleUpdateZone(selectedElement.id, { width: propDraft.width }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Height</label>
                      <Input
                        type="number"
                        min="1"
                        value={propDraft.height ?? 10}
                        onChange={(e) => setPropDraft((p) => ({ ...p, height: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (propDraft.height > 0 && propDraft.height !== selectedElement.height) {
                            handleUpdateZone(selectedElement.id, { height: propDraft.height }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <Button variant="destructive" size="sm" className="w-full" onClick={() => handleDeleteZone(selectedElement.id).catch(() => {})}>
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Delete Zone
                  </Button>
                </div>
              )}

              {selectedElement.type === 'object' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Label</label>
                    <Input
                      value={propDraft.label ?? ''}
                      onChange={(e) => setPropDraft((p) => ({ ...p, label: e.target.value }))}
                      onBlur={() => {
                        if (propDraft.label && propDraft.label !== selectedElement.label) {
                          handleUpdateObject(selectedElement.id, { label: propDraft.label }).catch(() => {});
                        }
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Type</label>
                      <Select
                        value={layout.objects?.find((o) => o.id === selectedElement.id)?.type || 'STAGE'}
                        onValueChange={(value) => handleUpdateObject(selectedElement.id, { type: value }).catch(() => {})}
                        className="h-8 text-xs"
                      >
                        {OBJECT_TYPES.map((ot) => (
                          <Select.Item key={ot.value} value={ot.value}>{ot.label}</Select.Item>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Shape</label>
                      <Select
                        value={selectedElement.shape || 'rectangle'}
                        onValueChange={(value) => handleUpdateObject(selectedElement.id, { shape: value }).catch(() => {})}
                        className="h-8 text-xs"
                      >
                        <Select.Item value="rectangle">Rectangle</Select.Item>
                        <Select.Item value="ellipse">Ellipse</Select.Item>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">X</label>
                      <Input
                        type="number"
                        value={propDraft.x ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, x: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.x) && propDraft.x !== selectedElement.x) {
                            handleUpdateObject(selectedElement.id, { x: propDraft.x }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Y</label>
                      <Input
                        type="number"
                        value={propDraft.y ?? 0}
                        onChange={(e) => setPropDraft((p) => ({ ...p, y: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (!isNaN(propDraft.y) && propDraft.y !== selectedElement.y) {
                            handleUpdateObject(selectedElement.id, { y: propDraft.y }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Width</label>
                      <Input
                        type="number"
                        min="1"
                        value={propDraft.width ?? 10}
                        onChange={(e) => setPropDraft((p) => ({ ...p, width: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (propDraft.width > 0 && propDraft.width !== selectedElement.width) {
                            handleUpdateObject(selectedElement.id, { width: propDraft.width }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Height</label>
                      <Input
                        type="number"
                        min="1"
                        value={propDraft.height ?? 10}
                        onChange={(e) => setPropDraft((p) => ({ ...p, height: parseFloat(e.target.value) }))}
                        onBlur={() => {
                          if (propDraft.height > 0 && propDraft.height !== selectedElement.height) {
                            handleUpdateObject(selectedElement.id, { height: propDraft.height }).catch(() => {});
                          }
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <label className="flex items-center gap-2 text-xs text-wedwise-charcoal/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedElement.blocksSeating)}
                        onChange={(e) => handleUpdateObject(selectedElement.id, { blocksSeating: e.target.checked }).catch(() => {})}
                      />
                      Blocks Seating
                    </label>
                    <label className="flex items-center gap-2 text-xs text-wedwise-charcoal/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedElement.blocksRoute)}
                        onChange={(e) => handleUpdateObject(selectedElement.id, { blocksRoute: e.target.checked }).catch(() => {})}
                      />
                      Blocks Accessible Route
                    </label>
                  </div>
                  <Button variant="destructive" size="sm" className="w-full" onClick={() => handleDeleteObject(selectedElement.id).catch(() => {})}>
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Delete Object
                  </Button>
                </div>
              )}

              {selectedElement.type === 'route' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Route Name</label>
                    <Input
                      value={propDraft.name ?? ''}
                      onChange={(e) => setPropDraft((p) => ({ ...p, name: e.target.value }))}
                      onBlur={() => {
                        if (propDraft.name && propDraft.name !== selectedElement.name) {
                          handleUpdateRoute(selectedElement.id, { name: propDraft.name }).catch(() => {});
                        }
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-wedwise-charcoal/60 uppercase">Width ({layout.unit})</label>
                    <Input
                      type="number"
                      min="1"
                      step="0.5"
                      value={propDraft.width ?? 3}
                      onChange={(e) => setPropDraft((p) => ({ ...p, width: parseFloat(e.target.value) }))}
                      onBlur={() => {
                        if (propDraft.width > 0 && propDraft.width !== selectedElement.width) {
                          handleUpdateRoute(selectedElement.id, { width: propDraft.width }).catch(() => {});
                        }
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <Button variant="destructive" size="sm" className="w-full" onClick={() => handleDeleteRoute(selectedElement.id).catch(() => {})}>
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    Delete Route
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-wedwise-charcoal/50 space-y-2 text-center">
              <div className="w-10 h-10 rounded-full bg-wedwise-beige flex items-center justify-center">
                <Layout className="w-5 h-5 text-wedwise-charcoal/40" aria-hidden="true" />
              </div>
              <p className="text-xs">Select a table, zone, object, or route to edit its properties.</p>
            </div>
          )}
        </aside>
      </div>

      {/* Status Bar */}
      <div className="bg-wedwise-beige/60 border-t border-wedwise-beige px-4 py-2 flex flex-wrap justify-between items-center gap-2 text-xs text-wedwise-charcoal/70 shrink-0">
        <div className="flex flex-wrap gap-4">
          <span>Venue: {layout.width} × {layout.height} {layout.unit}</span>
          <span>Grid: {layout.gridSize} {layout.unit}</span>
          <span>Placed: {placedTables.length}</span>
          <span>Unplaced: {unplacedTables.length}</span>
        </div>
        <div className="font-medium">
          {saveStatus === 'saving'
            ? 'Saving changes...'
            : saveStatus === 'saved'
            ? 'All changes saved'
            : saveStatus === 'error'
            ? 'Error saving changes'
            : 'Ready'}
        </div>
      </div>

      {/* Validation Panel */}
      {totalIssues > 0 && (
        <div className="border-t border-wedwise-beige bg-white px-4 py-3 max-h-44 overflow-y-auto shrink-0">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-wedwise-charcoal">Layout Validation</h3>
            <Badge variant={validation.errors.length > 0 ? 'destructive' : 'secondary'} size="sm">
              {validation.errors.length} Errors • {validation.warnings.length} Warnings • {validation.info.length} Info
            </Badge>
          </div>
          <div className="space-y-1.5">
            {validation.errors.map((err, i) => (
              <div
                key={`err-${i}`}
                onClick={() => err.affectedIds?.[0] && selectById(err.affectedIds[0])}
                className="flex items-start justify-between gap-2 p-2 bg-red-50 border border-red-100 rounded text-xs cursor-pointer hover:bg-red-100/60"
              >
                <div>
                  <span className="font-medium text-red-800">⨯ {err.description}</span>
                  {err.suggestion && <p className="text-red-700/80 mt-0.5">{err.suggestion}</p>}
                </div>
                {err.affectedIds?.length > 0 && (
                  <span className="text-[10px] text-red-700/70 shrink-0">IDs: {err.affectedIds.join(', ')}</span>
                )}
              </div>
            ))}
            {validation.warnings.map((warn, i) => (
              <div
                key={`warn-${i}`}
                onClick={() => warn.affectedIds?.[0] && selectById(warn.affectedIds[0])}
                className="flex items-start justify-between gap-2 p-2 bg-amber-50 border border-amber-100 rounded text-xs cursor-pointer hover:bg-amber-100/60"
              >
                <div>
                  <span className="font-medium text-amber-900">⚠ {warn.description}</span>
                  {warn.suggestion && <p className="text-amber-800/80 mt-0.5">{warn.suggestion}</p>}
                </div>
                {warn.affectedIds?.length > 0 && (
                  <span className="text-[10px] text-amber-800/70 shrink-0">IDs: {warn.affectedIds.join(', ')}</span>
                )}
              </div>
            ))}
            {validation.info.map((inf, i) => (
              <div key={`info-${i}`} className="p-2 bg-blue-50 border border-blue-100 rounded text-xs text-blue-800">
                ℹ {inf.description}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Venue Layout Modal */}
      {tool === 'edit-layout' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateOrEditLayout} className="bg-white rounded-2xl shadow-xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-xl font-bold text-wedwise-burgundy">Venue Layout Settings</h3>
            <div>
              <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Venue Name</label>
              <Input value={layoutForm.name} onChange={(e) => setLayoutForm({ ...layoutForm, name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Width</label>
                <Input type="number" min="10" value={layoutForm.width} onChange={(e) => setLayoutForm({ ...layoutForm, width: parseFloat(e.target.value) || 0 })} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Height</label>
                <Input type="number" min="10" value={layoutForm.height} onChange={(e) => setLayoutForm({ ...layoutForm, height: parseFloat(e.target.value) || 0 })} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Unit</label>
                <Select value={layoutForm.unit} onValueChange={(value) => setLayoutForm({ ...layoutForm, unit: value })}>
                  <Select.Item value="ft">Feet (ft)</Select.Item>
                  <Select.Item value="m">Metres (m)</Select.Item>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Grid Size</label>
                <Input type="number" min="0.5" step="0.5" value={layoutForm.gridSize} onChange={(e) => setLayoutForm({ ...layoutForm, gridSize: parseFloat(e.target.value) || 1 })} required />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setTool('select')}>Cancel</Button>
              <Button type="submit" disabled={saving}>Save Settings</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default FloorPlanEditor;
