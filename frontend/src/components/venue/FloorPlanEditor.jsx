import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, Maximize, RotateCcw, Grid, Trash2, Save, Check, X, Eye, Layout, MapPin,
  ChevronDown, Undo, Redo, Settings, Info, Layers, Route,
  Square, Circle, Sparkles, Crown, Gem, Palette, Magnet, ZoomIn, ZoomOut,
  Users, Table2, Flower2, NotebookPen, SlidersHorizontal, ChevronRight, ChevronLeft,
  DoorOpen, Wine, Camera, TreePine, Music2, UtensilsCrossed
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';
import { cn } from '../../utils/cn';
import { tableApi, venueLayoutApi } from '../../services/api';

const ZONE_TYPES = [
  { value: 'WARM', label: 'Warm Zone', color: '#F59E0B', icon: Sparkles },
  { value: 'STANDARD', label: 'Standard', color: '#6B7280', icon: Layout },
  { value: 'ACCESSIBLE', label: 'Accessible', color: '#10B981', icon: MapPin },
  { value: 'INDOOR', label: 'Indoor', color: '#3B82F6', icon: Crown },
  { value: 'OUTDOOR', label: 'Outdoor', color: '#22C55E', icon: Gem },
  { value: 'CUSTOM', label: 'Custom', color: '#8B5CF6', icon: Palette },
];

const OBJECT_TYPES = [
  { value: 'STAGE', label: 'Stage', color: '#EF4444', shape: 'rectangle', icon: Crown },
  { value: 'DANCE_FLOOR', label: 'Dance Floor', color: '#06B6D4', shape: 'rectangle', icon: Gem },
  { value: 'ENTRANCE', label: 'Entrance', color: '#84CC16', shape: 'rectangle', icon: MapPin },
  { value: 'BUFFET', label: 'Buffet', color: '#F59E0B', shape: 'rectangle', icon: Palette },
  { value: 'BAR', label: 'Bar', color: '#EC4899', shape: 'rectangle', icon: Sparkles },
  { value: 'RESTROOM', label: 'Restroom', color: '#6366F1', shape: 'rectangle', icon: Crown },
  { value: 'PILLAR', label: 'Pillar', color: '#9CA3AF', shape: 'ellipse', icon: Gem },
  { value: 'CUSTOM', label: 'Custom', color: '#8B5CF6', shape: 'rectangle', icon: Settings },
];

const TABLE_SHAPES = [
  { value: 'round', label: 'Round', icon: Circle },
  { value: 'rectangle', label: 'Rectangle', icon: Square },
];

const TABLE_TEMPLATES = [
  { name: 'Round Table – 10 Seats', capacity: 10, shape: 'round', width: 9, height: 9 },
  { name: 'Round Table – 8 Seats', capacity: 8, shape: 'round', width: 8, height: 8 },
  { name: 'Oval Table – 10 Seats', capacity: 10, shape: 'rectangle', width: 12, height: 6 },
  { name: 'Rectangular Table – 8 Seats', capacity: 8, shape: 'rectangle', width: 12, height: 5 },
  { name: 'Imperial Table – 12 Seats', capacity: 12, shape: 'rectangle', width: 16, height: 5 },
];

const OBJECT_PRESETS = [
  { label: 'Dance Floor', type: 'DANCE_FLOOR', icon: Music2 },
  { label: 'Head Table', type: 'CUSTOM', icon: Table2 },
  { label: 'Bar', type: 'BAR', icon: Wine },
  { label: 'Buffet', type: 'BUFFET', icon: UtensilsCrossed },
  { label: 'Photo Booth', type: 'CUSTOM', icon: Camera },
  { label: 'Plant', type: 'CUSTOM', icon: TreePine },
  { label: 'Stage', type: 'STAGE', icon: Crown },
  { label: 'Entrance', type: 'ENTRANCE', icon: DoorOpen },
];

function ScreenToVenue(screenX, screenY, viewBox, zoom, pan) {
  const sx = (screenX - pan.x) / zoom;
  const sy = (screenY - pan.y) / zoom;
  return { x: sx + viewBox.x, y: sy + viewBox.y };
}

function VenueToScreen(venueX, venueY, viewBox, zoom, pan) {
  const sx = (venueX - viewBox.x) * zoom + pan.x;
  const sy = (venueY - viewBox.y) * zoom + pan.y;
  return { x: sx, y: sy };
}

function getTablePoints(table) {
  const cx = table.positionX || 0;
  const cy = table.positionY || 0;
  const shape = table.shape || 'round';

  if (shape === 'round') {
    const radius = (table.footprintWidth || 0) / 2;
    return { type: 'circle', cx, cy, radius };
  }

  const w = table.footprintWidth || 0;
  const h = table.footprintHeight || 0;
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

  return { type: 'polygon', points, cx, cy };
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function FloorPlanEditor({
  weddingId,
  weddingName,
  weddings = [],
  tableRecords = [],
  totalGuests = 0,
  onWeddingChange,
  onLayoutSaved,
  onError,
}) {
  const [layout, setLayout] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [validation, setValidation] = useState({ errors: [], warnings: [], info: [] });
  const [selectedElement, setSelectedElement] = useState(null);
  const [tool, setTool] = useState('select');
  const [isDragging, setIsDragging] = useState(false);
  const [isDrawingRoute, setIsDrawingRoute] = useState(false);
  const [routePoints, setRoutePoints] = useState([]);
  const [dragElement, setDragElement] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [viewBox, setViewBox] = useState({ x: 0, y: 0, width: 100, height: 70 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [newZoneData, setNewZoneData] = useState(null);
  const [zoneDragStart, setZoneDragStart] = useState(null);
  const [objectDragStart, setObjectDragStart] = useState(null);
  const [newObjectData, setNewObjectData] = useState(null);
  const [routeName, setRouteName] = useState('');
  const [routeWidth, setRouteWidth] = useState(3);
  const [layoutForm, setLayoutForm] = useState({
    name: 'Main Venue',
    width: 100,
    height: 70,
    unit: 'ft',
    gridSize: 1,
  });

  const [leftPanelOpen, setLeftPanelOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [validationPanelOpen, setValidationPanelOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('');
  const [activePanel, setActivePanel] = useState('elements');
  const [objectTypeToAdd, setObjectTypeToAdd] = useState('STAGE');
  const [objectLabelToAdd, setObjectLabelToAdd] = useState('Stage');
  const [preview3D, setPreview3D] = useState(false);
  const [weddingNotes, setWeddingNotes] = useState(() => localStorage.getItem(`wedwise_notes_${weddingId}`) || '');
  const [hiddenTableSuggestions, setHiddenTableSuggestions] = useState([]);
  const [canvasBackground, setCanvasBackground] = useState(
    () => localStorage.getItem(`wedwise_canvas_${weddingId}`) || '#F5EBDD'
  );

  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const maxHistorySize = 50;

  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const panStartRef = useRef(null);
  const dragOriginRef = useRef(null);

  const pushHistory = useCallback((newLayout) => {
    setHistory((prev) => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(newLayout)));
      if (newHistory.length > maxHistorySize) {
        newHistory.shift();
        return newHistory;
      }
      return newHistory;
    });
    setHistoryIndex((prev) => Math.min(prev + 1, maxHistorySize - 1));
  }, [historyIndex]);

  const undo = useCallback(() => {
    if (historyIndex > 0 && layout) {
      const prevLayout = history[historyIndex - 1];
      setLayout(prevLayout);
      setHistoryIndex((prev) => prev - 1);
      setViewBox((v) => ({ ...v, width: prevLayout.width, height: prevLayout.height }));
    }
  }, [history, historyIndex, layout]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1 && layout) {
      const nextLayout = history[historyIndex + 1];
      setLayout(nextLayout);
      setHistoryIndex((prev) => prev + 1);
      setViewBox((v) => ({ ...v, width: nextLayout.width, height: nextLayout.height }));
    }
  }, [history, historyIndex, layout]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          redo();
        } else {
          e.preventDefault();
          undo();
        }
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElement && !e.target.matches('input, textarea, select')) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
      if (e.key === 'Escape') {
        setIsDrawingRoute(false);
        setRoutePoints([]);
        setRouteName('');
        setTool('select');
        setSelectedElement(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [redo, undo, selectedElement]);

  useEffect(() => {
    loadLayout();
  }, [weddingId]);

  useEffect(() => {
    setWeddingNotes(localStorage.getItem(`wedwise_notes_${weddingId}`) || '');
    setCanvasBackground(localStorage.getItem(`wedwise_canvas_${weddingId}`) || '#F5EBDD');
  }, [weddingId]);

  useEffect(() => {
    localStorage.setItem(`wedwise_canvas_${weddingId}`, canvasBackground);
  }, [canvasBackground, weddingId]);

  useEffect(() => {
    if (!layout) return;
    setLayoutForm({
      name: layout.name,
      width: layout.width,
      height: layout.height,
      unit: layout.unit,
      gridSize: layout.gridSize,
    });
  }, [layout?.id]);

  const loadLayout = async () => {
    try {
      setLoading(true);
      const response = await venueLayoutApi.get(weddingId);
      setLayout(response.data);
      if (response.data) {
        setViewBox({
          x: 0,
          y: 0,
          width: response.data.width || 100,
          height: response.data.height || 70,
        });
        setHistory([JSON.parse(JSON.stringify(response.data))]);
        setHistoryIndex(0);
      }
      await validateLayout();
    } catch (err) {
      if (err.status === 404) {
        setLayout(null);
      } else {
        onError?.(err.message || 'Failed to load layout');
      }
    } finally {
      setLoading(false);
    }
  };

  const validateLayout = async () => {
    if (!weddingId) return;
    try {
      const response = await venueLayoutApi.validation.get(weddingId);
      setValidation(response.data);
    } catch (err) {
      setValidation({ errors: [], warnings: [], info: [] });
      onError?.(err.message || 'Failed to validate venue layout');
    }
  };

  const handleSave = async () => {
    if (!layout) return;
    setSaving(true);
    setSaveStatus('saving');
    try {
      await venueLayoutApi.upsert(weddingId, {
        name: layout.name,
        width: layout.width,
        height: layout.height,
        unit: layout.unit,
        gridSize: layout.gridSize,
      });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
      onLayoutSaved?.();
      await validateLayout();
    } catch (err) {
      setSaveStatus('error');
      onError?.(err.message || 'Failed to save layout');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLayout = async (data) => {
    setSaving(true);
    try {
      const response = await venueLayoutApi.upsert(weddingId, data);
      setLayout(response.data);
      setViewBox({
        x: 0,
        y: 0,
        width: response.data.width,
        height: response.data.height,
      });
      setHistory([JSON.parse(JSON.stringify(response.data))]);
      setHistoryIndex(0);
      setSaving(false);
      await validateLayout();
    } catch (err) {
      setSaving(false);
      onError?.(err.message || 'Failed to create layout');
    }
  };

  const handleUpdateLayout = async (data) => {
    if (!layout) return;
    setSaving(true);
    try {
      const response = await venueLayoutApi.upsert(weddingId, {
        ...layout,
        ...data,
      });
      const newLayout = response.data;
      setLayout(newLayout);
      setViewBox((prev) => ({
        ...prev,
        width: newLayout.width,
        height: newLayout.height,
      }));
      pushHistory(newLayout);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
      await validateLayout();
    } catch (err) {
      setSaveStatus('error');
      onError?.(err.message || 'Failed to update layout');
    } finally {
      setSaving(false);
    }
  };

  const handlePlaceTable = async (tableId, data) => {
    try {
      const current = layout?.tables?.find((table) => table.id === tableId);
      const placement = {
        positionX: current?.positionX ?? null,
        positionY: current?.positionY ?? null,
        rotation: current?.rotation || 0,
        shape: current?.shape || 'round',
        footprintWidth: current?.footprintWidth,
        footprintHeight: current?.footprintHeight,
        ...data,
      };
      const response = await venueLayoutApi.table.place(weddingId, tableId, placement);
      setLayout((prev) => {
        if (!prev) return prev;
        const exists = prev.tables?.some((table) => table.id === tableId);
        const tables = exists
          ? prev.tables.map((table) => table.id === tableId ? { ...table, ...placement } : table)
          : [...(prev.tables || []), { ...response.data, ...placement }];
        return { ...prev, tables };
      });
      setSelectedElement((selected) => selected?.id === tableId
        ? { ...selected, ...placement }
        : selected);
      await validateLayout();
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to place table');
      throw err;
    }
  };

  const handleUpdateTable = async (tableId, data) => {
    try {
      const response = await tableApi.update(weddingId, tableId, data);
      setLayout((prev) => prev && ({
        ...prev,
        tables: prev.tables?.map((table) => table.id === tableId
          ? { ...table, ...response.data }
          : table) || [],
      }));
      setSelectedElement((selected) => selected?.id === tableId
        ? { ...selected, ...response.data }
        : selected);
      onLayoutSaved?.();
    } catch (err) {
      onError?.(err.message || 'Failed to update table');
    }
  };

  const handleAddTableTemplate = async (template) => {
    let createdTable;
    try {
      const currentTables = layout?.tables || [];
      let suffix = 1;
      while (currentTables.some((table) => table.name === `${template.name} ${suffix}`)) suffix += 1;
      const response = await tableApi.create(weddingId, {
        name: `${template.name} ${suffix}`,
        capacity: template.capacity,
      });
      const table = response.data;
      createdTable = table;
      const offset = (layout?.tables?.length || 0) % 4;
      const positionX = Math.min(layout.width - template.width / 2, layout.width * 0.3 + offset * 14);
      const positionY = Math.min(layout.height - template.height / 2, layout.height * 0.35 + offset * 12);
      await handlePlaceTable(table.id, {
        positionX,
        positionY,
        rotation: 0,
        shape: template.shape,
        footprintWidth: template.width,
        footprintHeight: template.height,
      });
      setSelectedElement({
        ...table,
        type: 'table',
        positionX,
        positionY,
        rotation: 0,
        shape: template.shape,
        footprintWidth: template.width,
        footprintHeight: template.height,
      });
      onLayoutSaved?.();
    } catch (err) {
      if (createdTable) onLayoutSaved?.();
      onError?.(err.message || 'Failed to add table');
    }
  };

  const handleDeleteTable = async (tableId) => {
    const table = tableRecords.find((record) => record.id === tableId);
    if (table?.assignmentCount > 0) {
      onError?.('Reassign guests before deleting this table.');
      return;
    }
    if (!window.confirm('Delete this table and remove it from the guest plan?')) return;
    try {
      await tableApi.delete(weddingId, tableId);
      setLayout((prev) => prev && ({
        ...prev,
        tables: prev.tables?.filter((item) => item.id !== tableId) || [],
      }));
      setSelectedElement(null);
      onLayoutSaved?.();
    } catch (err) {
      onError?.(err.message || 'Failed to delete table');
    }
  };

  const handleRemoveTableFromLayout = async (tableId) => {
    try {
      const response = await venueLayoutApi.table.remove(weddingId, tableId);
      setLayout((prev) => {
        if (!prev) return prev;
        const tables = prev.tables?.map((t) =>
          t.id === tableId
            ? { ...t, positionX: null, positionY: null, rotation: 0, shape: 'round', footprintWidth: null, footprintHeight: null }
            : t
        ) || [];
        return { ...prev, tables };
      });
      setHiddenTableSuggestions((current) => [...current, tableId]);
      setSelectedElement(null);
      await validateLayout();
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to remove table from layout');
      throw err;
    }
  };

  const handleCreateZone = async (zoneData) => {
    try {
      const response = await venueLayoutApi.zones.create(weddingId, zoneData);
      setLayout((prev) => {
        if (!prev) return prev;
        return { ...prev, zones: [...(prev.zones || []), response.data] };
      });
      setNewZoneData(null);
      setTool('select');
      await validateLayout();
      pushHistory(layout);
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to create zone');
      throw err;
    }
  };

  const handleUpdateZone = async (zoneId, data) => {
    try {
      const response = await venueLayoutApi.zones.update(weddingId, zoneId, data);
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          zones: prev.zones?.map((z) => (z.id === zoneId ? { ...z, ...response.data } : z)) || [],
        };
      });
      setSelectedElement((selected) => selected?.id === zoneId
        ? { ...selected, ...response.data, zoneType: response.data.type || selected.zoneType, type: 'zone' }
        : selected);
      await validateLayout();
      pushHistory(layout);
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to update zone');
      throw err;
    }
  };

  const handleDeleteZone = async (zoneId) => {
    try {
      await venueLayoutApi.zones.delete(weddingId, zoneId);
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          zones: (prev.zones || []).filter((z) => z.id !== zoneId),
        };
      });
      setSelectedElement(null);
      await validateLayout();
      pushHistory(layout);
    } catch (err) {
      onError?.(err.message || 'Failed to delete zone');
      throw err;
    }
  };

  const handleCreateObject = async (objectData) => {
    try {
      const response = await venueLayoutApi.objects.create(weddingId, objectData);
      setLayout((prev) => {
        if (!prev) return prev;
        return { ...prev, objects: [...(prev.objects || []), response.data] };
      });
      setNewObjectData(null);
      setTool('select');
      await validateLayout();
      pushHistory(layout);
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to create venue object');
      throw err;
    }
  };

  const handleUpdateObject = async (objectId, data) => {
    try {
      const response = await venueLayoutApi.objects.update(weddingId, objectId, data);
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          objects: prev.objects?.map((o) => (o.id === objectId ? { ...o, ...response.data } : o)) || [],
        };
      });
      setSelectedElement((selected) => selected?.id === objectId
        ? { ...selected, ...response.data, objectType: response.data.type || selected.objectType, type: 'object' }
        : selected);
      await validateLayout();
      pushHistory(layout);
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to update venue object');
      throw err;
    }
  };

  const handleDeleteObject = async (objectId) => {
    try {
      await venueLayoutApi.objects.delete(weddingId, objectId);
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          objects: (prev.objects || []).filter((o) => o.id !== objectId),
        };
      });
      setSelectedElement(null);
      await validateLayout();
      pushHistory(layout);
    } catch (err) {
      onError?.(err.message || 'Failed to delete venue object');
      throw err;
    }
  };

  const handleCreateRoute = async (routeData) => {
    try {
      const response = await venueLayoutApi.routes.create(weddingId, routeData);
      setLayout((prev) => {
        if (!prev) return prev;
        return { ...prev, routes: [...(prev.routes || []), response.data] };
      });
      setIsDrawingRoute(false);
      setRoutePoints([]);
      setRouteName('');
      setSelectedElement(null);
      await validateLayout();
      pushHistory(layout);
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to create accessible route');
      throw err;
    }
  };

  const handleUpdateRoute = async (routeId, data) => {
    try {
      const response = await venueLayoutApi.routes.update(weddingId, routeId, data);
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          routes: prev.routes?.map((r) => (r.id === routeId ? { ...r, ...response.data } : r)) || [],
        };
      });
      setSelectedElement((selected) => selected?.id === routeId
        ? { ...selected, ...response.data, type: 'route' }
        : selected);
      await validateLayout();
      pushHistory(layout);
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to update route');
      throw err;
    }
  };

  const handleDeleteRoute = async (routeId) => {
    try {
      await venueLayoutApi.routes.delete(weddingId, routeId);
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          routes: (prev.routes || []).filter((r) => r.id !== routeId),
        };
      });
      setSelectedElement(null);
      await validateLayout();
      pushHistory(layout);
    } catch (err) {
      onError?.(err.message || 'Failed to delete route');
      throw err;
    }
  };

  const snap = (val) => {
    if (!snapToGrid || !layout) return val;
    const grid = layout.gridSize || 1;
    return Math.round(val / grid) * grid;
  };

  const findElementAt = (x, y) => {
    if (!layout) return null;

    for (const table of canvasTables) {
      const shape = getTablePoints(table);
      if (shape.type === 'circle') {
        const dx = x - shape.cx;
        const dy = y - shape.cy;
        if (dx * dx + dy * dy <= shape.radius * shape.radius) {
          return { type: 'table', id: table.id, ...table };
        }
      } else {
        if (pointInPolygon(x, y, shape.points)) {
          return { type: 'table', id: table.id, ...table };
        }
      }
    }

    for (const obj of (layout.objects || [])) {
      if (x >= obj.x && x <= obj.x + obj.width && y >= obj.y && y <= obj.y + obj.height) {
        return { ...obj, objectType: obj.type, type: 'object', id: obj.id };
      }
    }

    for (const zone of (layout.zones || [])) {
      if (x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height) {
        return { ...zone, zoneType: zone.type, type: 'zone', id: zone.id };
      }
    }

    return null;
  };

  const getElementX = (element) => {
    if (element.type === 'table') return element.positionX || 0;
    if (element.type === 'zone') return element.x;
    if (element.type === 'object') return element.x;
    return 0;
  };

  const getElementY = (element) => {
    if (element.type === 'table') return element.positionY || 0;
    if (element.type === 'zone') return element.y;
    if (element.type === 'object') return element.y;
    return 0;
  };

  const handleCanvasPointerDown = (e, type) => {
    if (e.button === 1) {
      panStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    if (type === 'select') {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pt = svgRef.current.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

      const clickedElement = findElementAt(svgP.x, svgP.y);
      if (clickedElement) {
        setSelectedElement(clickedElement);
        setIsDragging(true);
        setDragElement(clickedElement);
        dragOriginRef.current = {
          x: getElementX(clickedElement),
          y: getElementY(clickedElement),
        };
        setDragOffset({
          x: svgP.x - getElementX(clickedElement),
          y: svgP.y - getElementY(clickedElement),
        });
      } else {
        setSelectedElement(null);
        setDragElement(null);
      }
    } else if (type === 'zone' && layout) {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pt = svgRef.current.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

      setZoneDragStart({ x: snap(svgP.x), y: snap(svgP.y) });
      setNewZoneData({
        x: snap(svgP.x),
        y: snap(svgP.y),
        width: 0,
        height: 0,
        name: '',
        type: 'STANDARD',
        color: '#4F46E5',
      });
      setTool('drawing-zone');
    } else if (type === 'object' && layout) {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pt = svgRef.current.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

      setObjectDragStart({ x: snap(svgP.x), y: snap(svgP.y) });
      setNewObjectData({
        x: snap(svgP.x),
        y: snap(svgP.y),
        width: 0,
        height: 0,
        label: objectLabelToAdd,
        type: objectTypeToAdd,
        rotation: 0,
        shape: OBJECT_TYPES.find((item) => item.value === objectTypeToAdd)?.shape || 'rectangle',
        blocksSeating: false,
        blocksRoute: false,
      });
      setTool('drawing-object');
    } else if (type === 'route') {
      setIsDrawingRoute(true);
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pt = svgRef.current.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());
      setRoutePoints([{ x: snap(svgP.x), y: snap(svgP.y) }]);
    } else if (type === 'place-table' && layout && dragElement) {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pt = svgRef.current.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

      const x = snap(svgP.x);
      const y = snap(svgP.y);
      const shape = dragElement.shape || 'round';
      const footprintWidth = dragElement.footprintWidth !== null && dragElement.footprintWidth !== undefined
        ? dragElement.footprintWidth
        : shape === 'round'
          ? Math.max(5, (dragElement.capacity || 8) * 0.6)
          : Math.max(6, (dragElement.capacity || 8) * 0.7);
      const footprintHeight = dragElement.footprintHeight !== null && dragElement.footprintHeight !== undefined
        ? dragElement.footprintHeight
        : shape === 'round'
          ? Math.max(5, (dragElement.capacity || 8) * 0.6)
          : Math.max(3, (dragElement.capacity || 8) * 0.4);

      handlePlaceTable(dragElement.id, {
        positionX: x,
        positionY: y,
        shape,
        footprintWidth,
        footprintHeight,
      });
      setSelectedElement(null);
      setDragElement(null);
      setIsDragging(false);
      setTool('select');
    }
  };

  const handleCanvasPointerMove = (e) => {
    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan((current) => ({ x: current.x + dx, y: current.y + dy }));
      panStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }
    if (!isDragging || !dragElement || !layout) return;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

    let newX = snap(svgP.x - dragOffset.x);
    let newY = snap(svgP.y - dragOffset.y);

    if (dragElement.type === 'table') {
      newX = Math.max(0, Math.min(newX, layout.width));
      newY = Math.max(0, Math.min(newY, layout.height));
      setLayout((current) => current && ({
        ...current,
        tables: current.tables.map((table) => table.id === dragElement.id
          ? { ...table, positionX: newX, positionY: newY }
          : table),
      }));
      setSelectedElement((selected) => selected?.id === dragElement.id
        ? { ...selected, positionX: newX, positionY: newY }
        : selected);
    } else if (dragElement.type === 'zone') {
      setLayout((current) => current && ({
        ...current,
        zones: current.zones.map((zone) => zone.id === dragElement.id
          ? { ...zone, x: newX, y: newY }
          : zone),
      }));
      setSelectedElement((selected) => selected?.id === dragElement.id
        ? { ...selected, x: newX, y: newY }
        : selected);
    } else if (dragElement.type === 'object') {
      setLayout((current) => current && ({
        ...current,
        objects: current.objects.map((object) => object.id === dragElement.id
          ? { ...object, x: newX, y: newY }
          : object),
      }));
      setSelectedElement((selected) => selected?.id === dragElement.id
        ? { ...selected, x: newX, y: newY }
        : selected);
    }
  };

  const handleCanvasPointerUp = async () => {
    panStartRef.current = null;
    if (isDragging && dragElement && layout) {
      const origin = dragOriginRef.current;
      const currentElement = dragElement.type === 'table'
        ? layout.tables?.find((table) => table.id === dragElement.id)
        : dragElement.type === 'zone'
          ? layout.zones?.find((zone) => zone.id === dragElement.id)
          : layout.objects?.find((object) => object.id === dragElement.id);
      const x = currentElement?.positionX ?? origin?.x ?? getElementX(currentElement || dragElement);
      const y = currentElement?.positionY ?? origin?.y ?? getElementY(currentElement || dragElement);
      const changed = !origin || x !== origin.x || y !== origin.y;
      if (changed) {
        if (dragElement.type === 'table') {
          await handlePlaceTable(dragElement.id, { positionX: x, positionY: y });
        } else if (dragElement.type === 'zone') {
          await handleUpdateZone(dragElement.id, { x, y });
        } else if (dragElement.type === 'object') {
          await handleUpdateObject(dragElement.id, { x, y });
        }
      }
      pushHistory(layout);
    }
    dragOriginRef.current = null;
    setIsDragging(false);
    setDragElement(null);
  };

  const handleZoneDrag = (e) => {
    if (!zoneDragStart || !newZoneData || !layout) return;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

    const newX = Math.min(zoneDragStart.x, snap(svgP.x));
    const newY = Math.min(zoneDragStart.y, snap(svgP.y));
    const newWidth = Math.abs(snap(svgP.x) - zoneDragStart.x);
    const newHeight = Math.abs(snap(svgP.y) - zoneDragStart.y);

    setNewZoneData({
      ...newZoneData,
      x: newX,
      y: newY,
      width: Math.max(newWidth, 1),
      height: Math.max(newHeight, 1),
    });
  };

  const handleZoneDragEnd = () => {
    if (newZoneData && newZoneData.width > 0 && newZoneData.height > 0) {
      handleCreateZone({
        ...newZoneData,
        name: newZoneData.name || `Zone ${(layout?.zones?.length || 0) + 1}`,
      });
    }
    setZoneDragStart(null);
    setNewZoneData(null);
    setTool('select');
  };

  const handleObjectDrag = (e) => {
    if (!objectDragStart || !layout) return;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

    const newX = Math.min(objectDragStart.x, snap(svgP.x));
    const newY = Math.min(objectDragStart.y, snap(svgP.y));
    const newWidth = Math.abs(snap(svgP.x) - objectDragStart.x);
    const newHeight = Math.abs(snap(svgP.y) - objectDragStart.y);

    if (tool === 'drawing-object') {
      setNewObjectData({
        ...newObjectData,
        x: newX,
        y: newY,
        width: Math.max(newWidth, 1),
        height: Math.max(newHeight, 1),
      });
    }
  };

  const handleObjectDragEnd = () => {
    if (newObjectData && newObjectData.width > 0 && newObjectData.height > 0) {
      handleCreateObject({
        ...newObjectData,
        label: newObjectData.label || OBJECT_TYPES.find((t) => t.value === newObjectData.type)?.label || 'Custom',
      });
    }
    setObjectDragStart(null);
    setNewObjectData(null);
    setTool('select');
  };

  const handleRouteDraw = (e) => {
    if (!isDrawingRoute || !layout) return;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgP = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());

    const lastPoint = routePoints[routePoints.length - 1];
    if (lastPoint && Math.abs(snap(svgP.x) - lastPoint.x) < 1 && Math.abs(snap(svgP.y) - lastPoint.y) < 1) {
      return;
    }

    setRoutePoints([...routePoints, { x: snap(svgP.x), y: snap(svgP.y) }]);
  };

  const handleDeleteSelected = async () => {
    if (!selectedElement) return;
    if (selectedElement.type === 'table') {
      await handleRemoveTableFromLayout(selectedElement.id);
    } else if (selectedElement.type === 'zone') {
      await handleDeleteZone(selectedElement.id);
    } else if (selectedElement.type === 'object') {
      await handleDeleteObject(selectedElement.id);
    } else if (selectedElement.type === 'route') {
      await handleDeleteRoute(selectedElement.id);
    }
    pushHistory(layout);
  };

  const handleCancelRoute = () => {
    setIsDrawingRoute(false);
    setRoutePoints([]);
    setRouteName('');
    setTool('select');
  };

  const handleFinishRoute = async () => {
    if (routePoints.length < 2 || !routeName) return;
    await handleCreateRoute({
      name: routeName,
      pointsJson: JSON.stringify(routePoints),
      width: routeWidth,
    });
  };

  const handleUndoRoutePoint = () => {
    if (routePoints.length > 0) {
      setRoutePoints(routePoints.slice(0, -1));
    }
  };

  const handleZoomIn = () => setZoom((z) => Math.min(z * 1.2, 5));
  const handleZoomOut = () => setZoom((z) => Math.max(z / 1.2, 0.2));
  const handleTableDrop = (event) => {
    event.preventDefault();
    if (!dragElement || !svgRef.current) return;
    const point = svgRef.current.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const venuePoint = point.matrixTransform(svgRef.current.getScreenCTM().inverse());
    const shape = dragElement.shape || 'round';
    handlePlaceTable(dragElement.id, {
      positionX: snap(venuePoint.x),
      positionY: snap(venuePoint.y),
      rotation: dragElement.rotation || 0,
      shape,
      footprintWidth: dragElement.footprintWidth || Math.max(5, (dragElement.capacity || 8) * 0.6),
      footprintHeight: dragElement.footprintHeight || Math.max(3, (dragElement.capacity || 8) * 0.4),
    });
    setSelectedElement(null);
    setDragElement(null);
    setTool('select');
  };
  const handleFitToScreen = () => {
    if (!containerRef.current || !layout) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = (rect.width - 40) / layout.width;
    const scaleY = (rect.height - 40) / layout.height;
    setZoom(Math.min(scaleX, scaleY, 2));
    setPan({ x: rect.width / 2, y: rect.height / 2 });
  };
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const getTableColor = (table) => {
    if (table.zone) {
      const zone = layout?.zones?.find((z) => z.name === table.zone);
      if (zone) return zone.color;
    }
    return '#701F35';
  };

  const unplacedTables = useMemo(() =>
    layout?.tables?.filter(
      (t) => t.positionX === null || t.positionY === null
    ) || [], [layout]);

  const placedTables = useMemo(() =>
    layout?.tables?.filter(
      (t) => t.positionX !== null && t.positionY !== null
    ) || [], [layout]);

  const suggestedTables = useMemo(() => {
    if (!layout || placedTables.length > 0) return [];
    const tables = unplacedTables.filter((table) => !hiddenTableSuggestions.includes(table.id));
    const columns = Math.max(1, Math.min(tables.length, Math.floor(layout.width / 18)));
    const rows = Math.ceil(tables.length / columns);
    return tables.map((table, index) => ({
      ...table,
      positionX: ((index % columns) + 0.5) * (layout.width / columns),
      positionY: (Math.floor(index / columns) + 0.5) * (layout.height / rows),
    }));
  }, [layout, placedTables.length, unplacedTables, hiddenTableSuggestions]);

  const canvasTables = [...placedTables, ...suggestedTables];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-wedwise-ivory">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-wedwise-beige border-t-wedwise-burgundy"></div>
            <div className="absolute inset-0 animate-ping rounded-full h-16 w-16 border-4 border-wedwise-burgundy/20"></div>
          </div>
          <p className="text-wedwise-charcoal/60 font-medium">Loading venue layout...</p>
        </div>
      </div>
    );
  }

  if (!layout) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-wedwise-ivory p-8">
        <div className="relative mb-8">
          <div className="w-32 h-32 rounded-full bg-gradient-to-br from-wedwise-burgundy/10 to-wedwise-gold/10 flex items-center justify-center mx-auto">
            <MapPin className="w-16 h-16 text-wedwise-burgundy/40" aria-hidden="true" />
          </div>
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full bg-wedwise-ivory border-4 border-wedwise-burgundy/20 flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-wedwise-gold" aria-hidden="true" />
          </div>
        </div>
        <h3 className="text-2xl font-display font-semibold text-wedwise-burgundy text-center mb-2">
          Create Your Venue Layout
        </h3>
        <p className="text-wedwise-charcoal/60 text-center max-w-md mb-8">
          Design your perfect wedding floor plan with tables, seating zones, venue objects, and accessible routes.
        </p>
        <Button
          onClick={() => setTool('create-layout')}
          className="bg-gradient-to-r from-wedwise-burgundy to-wedwise-burgundy-light text-white px-10 py-4 text-lg shadow-elegant hover:shadow-lg"
          size="lg"
        >
          <Plus className="w-5 h-5 mr-2" aria-hidden="true" />
          Create Venue Layout
        </Button>
      </div>
    );
  }

  const containerStyles = {
    width: '100%',
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
    background: '#FAF8F2',
  };

  const svgTransform = `translate(${pan.x}, ${pan.y}) scale(${zoom})`;
  const viewBoxStr = `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`;

  const gridSize = layout.gridSize || 1;
  const hasValidation = validation.errors.length > 0 || validation.warnings.length > 0 || validation.info.length > 0;
  const invitedGuests = totalGuests;
  const totalTables = tableRecords.length || layout.tables?.length || 0;
  const assignedSeats = tableRecords.reduce((sum, table) => sum + (table.assignmentCount || 0), 0);

  return (
    <div className="venue-editor flex flex-col h-full bg-wedwise-ivory" style={containerStyles}>
      <header className="venue-editor-header flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="venue-project flex items-center gap-4">
          <Link to="/" className="venue-brand" aria-label="WedWise home">
            <span className="venue-brand-mark"><Sparkles className="w-5 h-5" aria-hidden="true" /></span>
            <span>WedWise</span>
          </Link>
          <span className="venue-header-divider" />
          <label className="venue-wedding-picker">
            <span className="sr-only">Current wedding</span>
            <select aria-label={`Current wedding: ${weddingName || 'Select Wedding'}`} value={weddingId} onChange={(event) => onWeddingChange?.(event.target.value)}>
              {weddings.map((wedding) => (
                <option key={wedding.id} value={wedding.id}>{wedding.name}</option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          </label>
        </div>
        <nav className="venue-progress" aria-label="Wedding planning progress">
          {[
            { label: 'Wedding Details', href: '/settings', complete: true },
            { label: 'Guests', href: '/guests', complete: true },
            { label: 'Floor Plan', href: '/venue', active: true },
            { label: 'Vendors', disabled: true },
            { label: 'Budget', disabled: true },
          ].map((step, index) => (
            <div className={cn('venue-progress-step', step.active && 'is-active', step.complete && 'is-complete')} key={step.label}>
              {step.href && !step.active
                ? <Link to={step.href} aria-label={step.label}>{index + 1}</Link>
                : <span aria-current={step.active ? 'step' : undefined}>{index + 1}</span>}
              <small>{step.label}</small>
              {index < 4 && <i aria-hidden="true" />}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-white/10 rounded-lg p-1 venue-header-zoom">
            <Button variant="ghost" size="sm" onClick={handleZoomOut} disabled={zoom <= 0.2} className="text-white hover:bg-white/20" aria-label="Zoom out">
              <ZoomOut className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={handleZoomIn} disabled={zoom >= 5} className="text-white hover:bg-white/20" aria-label="Zoom in">
              <ZoomIn className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={handleFitToScreen} className="text-white hover:bg-white/20" aria-label="Fit to screen">
              <Maximize className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={handleResetView} disabled={zoom === 1 && pan.x === 0 && pan.y === 0} className="text-white hover:bg-white/20" aria-label="Reset view">
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex items-center gap-1 bg-white/10 rounded-lg p-1 venue-header-grid">
            <Button
              variant={showGrid ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setShowGrid(!showGrid)}
              className={cn('text-white', showGrid ? 'bg-wedwise-gold/20' : 'hover:bg-white/20')}
              aria-label={showGrid ? 'Hide grid' : 'Show grid'}
              aria-pressed={showGrid}
            >
              <Grid className="w-4 h-4" />
            </Button>
            <Button
              variant={snapToGrid ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setSnapToGrid(!snapToGrid)}
              className={cn('text-white', snapToGrid ? 'bg-wedwise-gold/20' : 'hover:bg-white/20')}
              aria-label={snapToGrid ? 'Disable snap' : 'Enable snap'}
              aria-pressed={snapToGrid}
            >
              <Magnet className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex items-center gap-1 bg-white/10 rounded-lg p-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={undo}
              disabled={!canUndo}
              className="text-white hover:bg-white/20 disabled:opacity-30"
              aria-label="Undo (Ctrl+Z)"
            >
              <Undo className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={redo}
              disabled={!canRedo}
              className="text-white hover:bg-white/20 disabled:opacity-30"
              aria-label="Redo (Ctrl+Shift+Z)"
            >
              <Redo className="w-4 h-4" />
            </Button>
          </div>
          <div className="w-px h-8 bg-white/20 mx-2 hidden sm:block" />
          <Button
            onClick={handleSave}
            disabled={saving}
            className="venue-save-button"
          >
            <Save className="w-4 h-4 mr-2" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save'}
          </Button>
          <span className={cn('venue-save-status', saveStatus)} aria-live="polite">
            {saveStatus === 'saving' ? 'Saving' : saveStatus === 'saved' ? 'Saved' : saveStatus === 'error' ? 'Save failed' : ''}
          </span>
          <Button variant="ghost" size="sm" className="venue-preview-button" onClick={() => setPreview3D((value) => !value)}>
            <Eye className="w-4 h-4 mr-1.5" aria-hidden="true" />
            {preview3D ? 'Exit Preview' : 'Preview 3D'}
          </Button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden relative">
        <aside
          className={cn(
            'venue-side-rail border-r transition-all duration-300 ease-in-out overflow-y-auto',
            leftPanelOpen ? 'venue-side-expanded' : 'venue-side-collapsed'
          )}
          aria-label="Floor plan navigation"
        >
          <div className="flex flex-col h-full">
            <div className="venue-side-heading">
              <h3 className={cn(leftPanelOpen ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden')}>
                Workspace
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLeftPanelOpen(!leftPanelOpen)}
                className="venue-side-toggle"
                aria-label={leftPanelOpen ? 'Collapse navigation' : 'Expand navigation'}
                aria-expanded={leftPanelOpen}
              >
                {leftPanelOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </Button>
            </div>

            <nav className="venue-main-nav flex-1 p-3 space-y-1" aria-label="Main navigation">
              <Link to="/venue" className="venue-nav-item is-current" aria-current="page" title="Floor Plan">
                <Layout aria-hidden="true" /><span>Floor Plan</span>
              </Link>
              <Link to="/guests" className="venue-nav-item" title="Guests">
                <Users aria-hidden="true" /><span>Guests</span>
              </Link>
              <button
                type="button"
                onClick={() => { setActiveCategory('tables'); setActivePanel('elements'); setRightPanelOpen(true); }}
                className={cn('venue-nav-item', activeCategory === 'tables' && activePanel === 'elements' && 'is-active')}
                title="Tables"
              >
                <Table2 aria-hidden="true" /><span>Tables</span>
              </button>
              <button
                type="button"
                onClick={() => { setActiveCategory('objects'); setActivePanel('elements'); setRightPanelOpen(true); }}
                className={cn('venue-nav-item', activeCategory === 'objects' && activePanel === 'elements' && 'is-active')}
                title="Decoration"
              >
                <Flower2 aria-hidden="true" /><span>Decoration</span>
              </button>
              <button
                type="button"
                onClick={() => { setActivePanel('notes'); setRightPanelOpen(true); }}
                className={cn('venue-nav-item', activePanel === 'notes' && 'is-active')}
                title="Notes"
              >
                <NotebookPen aria-hidden="true" /><span>Notes</span>
              </button>
              <Link to="/settings" className="venue-nav-item" title="Settings">
                <Settings aria-hidden="true" /><span>Settings</span>
              </Link>
              {leftPanelOpen && (
                <div className="venue-nav-tools">
                  <button type="button" onClick={() => { setTool('zone'); setActivePanel('elements'); }}><Layers aria-hidden="true" />Add Zone</button>
                  <button type="button" onClick={() => { setTool('route'); setActivePanel('elements'); }}><Route aria-hidden="true" />Accessible Route</button>
                </div>
              )}
            </nav>

            {leftPanelOpen && activeCategory === 'tables' && unplacedTables.length > 0 && (
              <div className="p-3 border-t border-wedwise-beige space-y-3">
                <h4 className="font-semibold text-wedwise-charcoal text-sm mb-2 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-wedwise-burgundy" />
                  Tables to Place
                </h4>
                {placedTables.length === 0 && unplacedTables.length > 0 && (
                  <p className="text-xs text-wedwise-charcoal/50 mb-2">Showing a suggested starting position on the canvas.</p>
                )}
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {unplacedTables.map((table) => (
                    <div
                      key={table.id}
                      onClick={() => {
                        setSelectedElement({
                          type: 'table',
                          id: table.id,
                          ...canvasTables.find((canvasTable) => canvasTable.id === table.id),
                        });
                        setIsDragging(true);
                        setDragElement({ type: 'table', id: table.id, ...table });
                        setDragOffset({ x: 0, y: 0 });
                        setTool('place-table');
                      }}
                      className="p-3 border rounded-xl bg-white hover:bg-wedwise-ivory cursor-grab active:cursor-grabbing transition-all shadow-soft hover:shadow-elegant"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-wedwise-charcoal text-sm">{table.name}</p>
                          <p className="text-xs text-wedwise-charcoal/60 flex items-center gap-1">
                            <Circle className="w-3 h-3" />
                            {table.capacity} seats
                          </p>
                        </div>
                        <Badge variant="secondary" size="sm">{table.zone || 'No zone'}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leftPanelOpen && activeCategory === 'zones' && (
              <div className="p-3 border-t border-wedwise-beige space-y-3">
                <h4 className="font-semibold text-wedwise-charcoal text-sm mb-2 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-wedwise-burgundy" />
                  Seating Zones
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {(layout.zones || []).map((zone) => (
                    <div
                      key={zone.id}
                      onClick={() => setSelectedElement({ ...zone, zoneType: zone.type, type: 'zone', id: zone.id })}
                      className={cn(
                        'p-3 border rounded-xl cursor-pointer transition-all shadow-soft hover:shadow-elegant',
                        selectedElement?.type === 'zone' && selectedElement.id === zone.id
                          ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy shadow-elegant'
                          : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded" style={{ backgroundColor: zone.color }} />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-wedwise-charcoal text-sm truncate">{zone.name}</p>
                          <p className="text-xs text-wedwise-charcoal/50">{zone.type}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(layout.zones || []).length === 0 && (
                    <p className="text-center text-wedwise-charcoal/40 text-sm py-4">No zones created yet</p>
                  )}
                </div>
              </div>
            )}

            {leftPanelOpen && activeCategory === 'objects' && (
              <div className="p-3 border-t border-wedwise-beige space-y-3">
                <h4 className="font-semibold text-wedwise-charcoal text-sm mb-2 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-wedwise-burgundy" />
                  Venue Objects
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {(layout.objects || []).map((obj) => (
                    <div
                      key={obj.id}
                      onClick={() => setSelectedElement({ ...obj, objectType: obj.type, type: 'object', id: obj.id })}
                      className={cn(
                        'p-3 border rounded-xl cursor-pointer transition-all shadow-soft hover:shadow-elegant',
                        selectedElement?.type === 'object' && selectedElement.id === obj.id
                          ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy shadow-elegant'
                          : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded" style={{ backgroundColor: obj.color || '#6B7280' }} />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-wedwise-charcoal text-sm truncate">{obj.label}</p>
                          <p className="text-xs text-wedwise-charcoal/50">{obj.type}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(layout.objects || []).length === 0 && (
                    <p className="text-center text-wedwise-charcoal/40 text-sm py-4">No venue objects added yet</p>
                  )}
                </div>
              </div>
            )}

            {leftPanelOpen && activeCategory === 'routes' && (
              <div className="p-3 border-t border-wedwise-beige space-y-3">
                <h4 className="font-semibold text-wedwise-charcoal text-sm mb-2 flex items-center gap-2">
                  <Route className="w-4 h-4 text-wedwise-burgundy" />
                  Accessible Routes
                </h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {(layout.routes || []).map((route) => (
                    <div
                      key={route.id}
                      onClick={() => setSelectedElement({ type: 'route', id: route.id, ...route })}
                      className={cn(
                        'p-3 border rounded-xl cursor-pointer transition-all shadow-soft hover:shadow-elegant',
                        selectedElement?.type === 'route' && selectedElement.id === route.id
                          ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy shadow-elegant'
                          : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded bg-emerald-500 flex items-center justify-center">
                          <Route className="w-3 h-3 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-wedwise-charcoal text-sm truncate">{route.name}</p>
                          <p className="text-xs text-wedwise-charcoal/50">{route.width}{layout.unit} wide</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(layout.routes || []).length === 0 && (
                    <p className="text-center text-wedwise-charcoal/40 text-sm py-4">No accessible routes drawn yet</p>
                  )}
                </div>
              </div>
            )}

            <div className="p-3 border-t border-wedwise-beige">
              <div className="text-center text-xs text-wedwise-charcoal/40">
                <kbd className="px-1.5 py-0.5 bg-wedwise-beige rounded text-wedwise-charcoal/60">Esc</kbd> Cancel ·{' '}
                <kbd className="px-1.5 py-0.5 bg-wedwise-beige rounded text-wedwise-charcoal/60">Del</kbd> Delete ·{' '}
                <kbd className="px-1.5 py-0.5 bg-wedwise-beige rounded text-wedwise-charcoal/60">Ctrl+Z</kbd> Undo
              </div>
            </div>
          </div>
        </aside>

        <div className="venue-canvas-column flex-1 relative bg-white" ref={containerRef}>
          <div className="venue-canvas-heading">
            <div>
              <h1>Floor Plan</h1>
              <p>Design your wedding venue with ease.</p>
              <span aria-hidden="true" />
            </div>
            <div className="venue-canvas-tools" aria-label="Canvas controls">
              <Button variant="ghost" size="sm" onClick={handleZoomOut} disabled={zoom <= 0.2} aria-label="Zoom out"><ZoomOut className="w-4 h-4" /></Button>
              <span>{Math.round(zoom * 100)}%</span>
              <Button variant="ghost" size="sm" onClick={handleZoomIn} disabled={zoom >= 5} aria-label="Zoom in"><ZoomIn className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={handleFitToScreen} aria-label="Fit to screen"><Maximize className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => setShowGrid((value) => !value)} aria-label={showGrid ? 'Hide grid' : 'Show grid'} aria-pressed={showGrid}><Grid className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => setSnapToGrid((value) => !value)} aria-label={snapToGrid ? 'Disable snap to grid' : 'Enable snap to grid'} aria-pressed={snapToGrid}><Magnet className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => setRightPanelOpen((value) => !value)} aria-label={rightPanelOpen ? 'Close elements panel' : 'Open elements panel'} aria-expanded={rightPanelOpen}><SlidersHorizontal className="w-4 h-4" /></Button>
            </div>
          </div>
          {hasValidation && (
            <button type="button" className="venue-validation-trigger" onClick={() => setValidationPanelOpen((value) => !value)}>
              {validation.errors.length ? `${validation.errors.length} layout issues` : `${validation.warnings.length} layout tips`}
              <ChevronDown className={cn('h-3.5 w-3.5', validationPanelOpen && 'rotate-180')} />
            </button>
          )}
          {validationPanelOpen && hasValidation && (
            <div className="venue-validation-popover" role="status">
              {[...validation.errors, ...validation.warnings].slice(0, 5).map((item, index) => (
                <p key={`${item.description}-${index}`}>{item.description}</p>
              ))}
            </div>
          )}
          <div
            className={cn('venue-drawing-area', preview3D && 'venue-preview-active')}
            style={{ backgroundColor: canvasBackground }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleTableDrop}
          >
          <svg
            ref={svgRef}
            className="w-full h-full cursor-crosshair touch-none venue-plan-svg"
            viewBox={viewBoxStr}
            onPointerDown={(e) => handleCanvasPointerDown(e, tool)}
            onPointerMove={(e) => {
              handleCanvasPointerMove(e);
              handleZoneDrag(e);
              handleObjectDrag(e);
              if (isDrawingRoute) handleRouteDraw(e);
            }}
            onPointerUp={() => {
              if (tool === 'drawing-zone') handleZoneDragEnd();
              if (tool === 'drawing-object') handleObjectDragEnd();
              handleCanvasPointerUp();
            }}
            onPointerLeave={() => {
              if (tool === 'drawing-zone') handleZoneDragEnd();
              if (tool === 'drawing-object') handleObjectDragEnd();
              handleCanvasPointerUp();
            }}
            onWheel={(event) => {
              event.preventDefault();
              setZoom((value) => Math.max(0.2, Math.min(5, value * (event.deltaY < 0 ? 1.1 : 0.9))));
            }}
            style={{
              transformOrigin: preview3D ? 'center center' : 'top left',
              transform: preview3D ? `${svgTransform} perspective(1000px) rotateX(7deg) scale(0.94)` : svgTransform,
            }}
          >
            <defs>
              <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="#10B981" />
              </marker>
              <pattern id="wood-floor" width="12" height="6" patternUnits="userSpaceOnUse">
                <rect width="12" height="6" fill={canvasBackground} />
                <rect y="0" width="12" height="3" fill="#D6A873" fillOpacity=".52" />
                <rect y="3" width="12" height="3" fill="#BF8955" fillOpacity=".48" />
                <path d="M0 0H12M0 3H12M3 0V3M9 3V6" fill="none" stroke="#9D6C42" strokeOpacity=".36" strokeWidth=".18" />
              </pattern>
              <pattern id="grid-pattern" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
                <path d={`M ${gridSize} 0H0V${gridSize}`} fill="none" stroke="#FFFDF8" strokeOpacity=".52" strokeWidth=".2" />
              </pattern>
              <filter id="venue-shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx=".3" dy=".5" stdDeviation=".55" floodColor="#4A3424" floodOpacity=".24" />
              </filter>
            </defs>

            <rect x="0" y="0" width={viewBox.width} height={viewBox.height} fill="url(#wood-floor)" />
            <rect x="0.4" y="0.4" width={viewBox.width - 0.8} height={viewBox.height - 0.8} fill="none" stroke="#614932" strokeWidth=".9" />
            <rect x="1.2" y="1.2" width={viewBox.width - 2.4} height={viewBox.height - 2.4} fill="none" stroke="#E9D1A6" strokeWidth=".35" />
            <g aria-label="Venue windows, entrance and lighting" pointerEvents="none">
              {[0.2, 0.5, 0.8].map((position) => (
                <g key={position}>
                  <rect x={viewBox.width * position - 5} y=".05" width="10" height="1.4" fill="#D8E9E8" stroke="#6D7F7B" strokeWidth=".25" />
                  <path d={`M${viewBox.width * position} .1V1.4`} stroke="#8EA19B" strokeWidth=".2" />
                </g>
              ))}
              <path d={`M${viewBox.width * .42} ${viewBox.height - .3}v-4a4 4 0 0 1 8 0v4`} fill="#E8D7B5" stroke="#6F5540" strokeWidth=".35" />
              <path d={`M${viewBox.width * .42} ${viewBox.height - 4.3}a4 4 0 0 1 8 0`} fill="none" stroke="#6F5540" strokeWidth=".2" />
              {[10, viewBox.width - 10].map((x) => [9, viewBox.height - 9].map((y) => (
                <g key={`${x}-${y}`}>
                  <circle cx={x} cy={y} r="1.8" fill="#F6E5B9" fillOpacity=".56" />
                  <circle cx={x} cy={y} r=".55" fill="#E9C777" />
                </g>
              )))}
            </g>

            {showGrid && (
              <rect
                x={0}
                y={0}
                width={viewBox.width}
                height={viewBox.height}
                fill="url(#grid-pattern)"
                pointerEvents="none"
              />
            )}

            <rect
              x={0}
              y={0}
              width={viewBox.width}
              height={viewBox.height}
              fill="none"
              stroke="#59402E"
              strokeWidth="1.3"
              pointerEvents="none"
            />
            <rect
              x={1.5}
              y={1.5}
              width={viewBox.width - 3}
              height={viewBox.height - 3}
              fill="none"
              stroke="#F0D8AD"
              strokeWidth=".35"
              pointerEvents="none"
            />

            {(layout.zones || []).map((zone) => (
              <g key={zone.id}>
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  fill={zone.color}
                  fillOpacity="0.12"
                  stroke={zone.color}
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  cursor="pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedElement({ ...zone, zoneType: zone.type, type: 'zone', id: zone.id });
                  }}
                />
                <text
                  x={zone.x + 8}
                  y={zone.y + 20}
                  fontSize="13"
                  fill={zone.color}
                  fontWeight="600"
                  fontFamily="Georgia, serif"
                  pointerEvents="none"
                >
                  {zone.name}
                </text>
                <text
                  x={zone.x + 8}
                  y={zone.y + 36}
                  fontSize="10"
                  fill="#6B7280"
                  fontFamily="Georgia, serif"
                  pointerEvents="none"
                >
                  {zone.type}
                </text>
                {selectedElement?.type === 'zone' && selectedElement.id === zone.id && (
                  <rect
                    x={zone.x - 3}
                    y={zone.y - 3}
                    width={zone.width + 6}
                    height={zone.height + 6}
                    fill="none"
                    stroke="#701F35"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                    pointerEvents="none"
                  />
                )}
              </g>
            ))}

            {canvasTables.map((table) => {
              const points = getTablePoints(table);
              const color = getTableColor(table);
              const centerX = points.cx;
              const centerY = points.cy;
              const tableWidth = table.footprintWidth || 8;
              const tableHeight = table.footprintHeight || 5;
              const seats = Array.from({ length: Math.max(4, table.capacity || 8) }, (_, index) => {
                if (points.type === 'circle') {
                  const angle = (index / Math.max(4, table.capacity || 8)) * Math.PI * 2 - Math.PI / 2;
                  return {
                    x: centerX + Math.cos(angle) * (points.radius + 2.4),
                    y: centerY + Math.sin(angle) * (points.radius + 2.4),
                    angle: (angle * 180) / Math.PI + 90,
                  };
                }
                const perimeter = (tableWidth + tableHeight) * 2;
                let distance = (index / Math.max(4, table.capacity || 8)) * perimeter;
                if (distance < tableWidth) return { x: centerX - tableWidth / 2 + distance, y: centerY - tableHeight / 2 - 1.8, angle: 0 };
                distance -= tableWidth;
                if (distance < tableHeight) return { x: centerX + tableWidth / 2 + 1.8, y: centerY - tableHeight / 2 + distance, angle: 90 };
                distance -= tableHeight;
                if (distance < tableWidth) return { x: centerX + tableWidth / 2 - distance, y: centerY + tableHeight / 2 + 1.8, angle: 180 };
                distance -= tableWidth;
                return { x: centerX - tableWidth / 2 - 1.8, y: centerY + tableHeight / 2 - distance, angle: 270 };
              });
              return (
                <g key={table.id} cursor="pointer" aria-label={`${table.name}, ${table.capacity} seats`} onClick={(e) => {
                  e.stopPropagation();
                  setSelectedElement({ type: 'table', id: table.id, ...table });
                }}>
                  <title>{table.name} · {table.capacity} seats</title>
                  <g transform={table.rotation ? `rotate(${table.rotation} ${centerX} ${centerY})` : undefined} filter="url(#venue-shadow)">
                    {seats.map((seat, index) => (
                      <g key={`${table.id}-seat-${index}`} transform={`rotate(${seat.angle} ${seat.x} ${seat.y})`} pointerEvents="none">
                        <rect x={seat.x - 1.05} y={seat.y - 1.5} width="2.1" height="3" rx=".7" fill="#795B43" />
                        <rect x={seat.x - .77} y={seat.y - 1.2} width="1.54" height="1.85" rx=".5" fill="#F5EBDD" />
                      </g>
                    ))}
                    {points.type === 'circle' ? (
                      <>
                      <circle
                        cx={points.cx}
                        cy={points.cy}
                        r={points.radius}
                        fill="#FBF8F0"
                        stroke="#B48D59"
                        strokeWidth=".55"
                      />
                      <circle
                        cx={points.cx}
                        cy={points.cy}
                        r={points.radius * .78}
                        fill="none"
                        stroke="#D8C7A7"
                        strokeWidth=".28"
                      />
                    </>
                  ) : (
                    <>
                      <rect
                        x={centerX - tableWidth / 2}
                        y={centerY - tableHeight / 2}
                        width={tableWidth}
                        height={tableHeight}
                        rx={table.name.startsWith('Oval Table') ? tableHeight / 2 : '.8'}
                        fill="#FBF8F0"
                        stroke="#B48D59"
                        strokeWidth=".55"
                      />
                      <rect
                        x={centerX - tableWidth / 2 + .65}
                        y={centerY - tableHeight / 2 + .55}
                        width={tableWidth - 1.3}
                        height={tableHeight - 1.1}
                        rx=".5"
                        fill="none"
                        stroke="#D8C7A7"
                        strokeWidth=".25"
                      />
                    </>
                  )}
                    <circle cx={centerX} cy={centerY} r=".55" fill={color} fillOpacity=".42" />
                    {[0, 1, 2, 3, 4, 5].map((petal) => {
                      const angle = (petal * Math.PI) / 3;
                      return <circle key={petal} cx={centerX + Math.cos(angle) * .78} cy={centerY + Math.sin(angle) * .78} r=".48" fill={petal % 2 ? '#EBCFC4' : '#F4E9D1'} stroke="#B58A68" strokeWidth=".08" />;
                    })}
                  </g>
                  {selectedElement?.type === 'table' && selectedElement.id === table.id && (
                    <>
                      {points.type === 'circle' ? (
                        <circle
                          cx={points.cx}
                          cy={points.cy}
                          r={points.radius + 4}
                          fill="none"
                          stroke="#006B6B"
                          strokeWidth=".12"
                          strokeDasharray=".6 .4"
                          pointerEvents="none"
                        />
                      ) : (
                        <polygon
                          points={points.points.map((p) => `${points.cx + (p.x - points.cx) * 2},${points.cy + (p.y - points.cy) * 2}`).join(' ')}
                          fill="none"
                          stroke="#006B6B"
                          strokeWidth=".12"
                          strokeDasharray=".6 .4"
                          pointerEvents="none"
                        />
                      )}
                      <g>
                        {[-1, 1].map((dx) => [-1, 1].map((dy) => (
                          <circle
                            key={`${dx},${dy}`}
                            cx={points.type === 'circle' ? points.cx + dx * (points.radius + 4) * .7 : points.cx + dx * (points.points[0].x - points.cx) * 2}
                            cy={points.type === 'circle' ? points.cy + dy * (points.radius + 4) * .7 : points.cy + dy * (points.points[0].y - points.cy) * 2}
                            r=".35"
                            fill="#006B6B"
                            stroke="white"
                            strokeWidth=".12"
                            pointerEvents="none"
                            style={{ cursor: 'nwse-resize' }}
                          />
                        )))}
                      </g>
                    </>
                  )}
                </g>
              );
            })}

            {(layout.objects || []).map((obj) => {
              const objType = OBJECT_TYPES.find((t) => t.value === obj.type);
              const color = objType?.color || '#6B7280';
              const cx = obj.x + obj.width / 2;
              const cy = obj.y + obj.height / 2;
              return (
                <g key={obj.id} cursor="pointer" onClick={(e) => {
                  e.stopPropagation();
                  setSelectedElement({ ...obj, objectType: obj.type, type: 'object', id: obj.id });
                }}>
                  {obj.shape === 'ellipse' ? (
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx={obj.width / 2}
                      ry={obj.height / 2}
                      fill={color}
                      fillOpacity="0.15"
                      stroke={color}
                      strokeWidth="2"
                      transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : ''}
                    />
                  ) : (
                    <rect
                      x={obj.x}
                      y={obj.y}
                      width={obj.width}
                      height={obj.height}
                      fill={color}
                      fillOpacity="0.15"
                      stroke={color}
                      strokeWidth="2"
                      rx={4}
                      transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : ''}
                    />
                  )}
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#29252A"
                    fontWeight="600"
                    fontFamily="Georgia, serif"
                    pointerEvents="none"
                    transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : ''}
                  >
                    {obj.label}
                  </text>
                  {obj.blocksSeating && (
                    <text
                      x={cx}
                      y={cy + 18}
                      textAnchor="middle"
                      fontSize="8"
                      fill="#EF4444"
                      fontFamily="Georgia, serif"
                      pointerEvents="none"
                      transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : ''}
                    >
                      No seating
                    </text>
                  )}
                  {obj.blocksRoute && (
                    <text
                      x={cx}
                      y={cy + (obj.blocksSeating ? 30 : 18)}
                      textAnchor="middle"
                      fontSize="8"
                      fill="#F59E0B"
                      fontFamily="Georgia, serif"
                      pointerEvents="none"
                      transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : ''}
                    >
                      Blocks route
                    </text>
                  )}
                  {selectedElement?.type === 'object' && selectedElement.id === obj.id && (
                    <rect
                      x={obj.x - 3}
                      y={obj.y - 3}
                      width={obj.width + 6}
                      height={obj.height + 6}
                      fill="none"
                      stroke="#701F35"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                      rx={7}
                      pointerEvents="none"
                      transform={obj.rotation ? `rotate(${obj.rotation} ${cx} ${cy})` : ''}
                    />
                  )}
                </g>
              );
            })}

            {(layout.routes || []).map((route) => {
              let points;
              try {
                points = JSON.parse(route.pointsJson);
              } catch {
                points = [];
              }
              return (
                <g key={route.id} cursor="pointer" onClick={(e) => {
                  e.stopPropagation();
                  setSelectedElement({ type: 'route', id: route.id, ...route });
                }}>
                  <polyline
                    points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth={route.width || 2}
                    strokeDasharray="8 4"
                    markerEnd="url(#arrowhead)"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {points.length > 0 && (
                    <text
                      x={points[0].x}
                      y={points[0].y - 8}
                      fontSize="10"
                      fill="#10B981"
                      fontWeight="600"
                      fontFamily="Georgia, serif"
                      pointerEvents="none"
                    >
                      {route.name}
                    </text>
                  )}
                  {selectedElement?.type === 'route' && selectedElement.id === route.id && (
                    <g>
                      {points.map((p, i) => (
                        <circle
                          key={i}
                          cx={p.x}
                          cy={p.y}
                          r={4}
                          fill="#10B981"
                          stroke="#701F35"
                          strokeWidth="1.5"
                        />
                      ))}
                    </g>
                  )}
                </g>
              );
            })}

            {tool === 'drawing-zone' && newZoneData && newZoneData.width > 0 && newZoneData.height > 0 && (
              <rect
                x={newZoneData.x}
                y={newZoneData.y}
                width={newZoneData.width}
                height={newZoneData.height}
                fill="#4F46E5"
                fillOpacity="0.25"
                stroke="#4F46E5"
                strokeWidth="2"
                strokeDasharray="6 4"
                rx={4}
              />
            )}

            {tool === 'drawing-object' && newObjectData && newObjectData.width > 0 && newObjectData.height > 0 && (
              <rect
                x={newObjectData.x}
                y={newObjectData.y}
                width={newObjectData.width}
                height={newObjectData.height}
                fill="#6B7280"
                fillOpacity="0.25"
                stroke="#6B7280"
                strokeWidth="2"
                strokeDasharray="6 4"
                rx={4}
              />
            )}

            {isDrawingRoute && routePoints.length > 0 && (
              <polyline
                points={routePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#10B981"
                strokeWidth={routeWidth}
                strokeDasharray="8 4"
                markerEnd="url(#arrowhead)"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {isDrawingRoute && routePoints.length > 0 && (
              <g>
                {routePoints.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={i === routePoints.length - 1 ? 6 : 4}
                    fill={i === routePoints.length - 1 ? '#701F35' : '#10B981'}
                    stroke="#701F35"
                    strokeWidth={1.5}
                  />
                ))}
              </g>
            )}
          </svg>
          <div className="venue-floor-status" aria-label="Wedding floor plan summary">
            <div><small>Venue area</small><strong>{layout.width * layout.height} {layout.unit}<sup>2</sup></strong></div>
            <div><small>Invited guests</small><strong>{invitedGuests}</strong></div>
            <div><small>Total tables</small><strong>{totalTables}</strong></div>
            <div><small>Assigned seats</small><strong>{assignedSeats}</strong></div>
            <Link to="/guests">View Guest List <ChevronRight className="h-3.5 w-3.5" /></Link>
          </div>
          </div>
        </div>

        <aside
          className={cn(
            'venue-inspector border-l transition-all duration-300 ease-in-out overflow-y-auto',
            rightPanelOpen ? 'venue-inspector-open' : 'venue-inspector-closed'
          )}
          aria-label="Elements and properties"
        >
          <div className="flex flex-col h-full">
            <div className="venue-inspector-heading flex items-center justify-between">
              <h3 className={cn(rightPanelOpen ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden')}>
                {activePanel === 'notes' ? 'Notes' : activePanel === 'layout' ? 'Layout settings' : selectedElement ? 'Selected element' : 'Elements'}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRightPanelOpen(!rightPanelOpen)}
                aria-label={rightPanelOpen ? 'Collapse inspector' : 'Expand inspector'}
                aria-expanded={rightPanelOpen}
              >
                {rightPanelOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </Button>
            </div>

            {rightPanelOpen && activePanel !== 'notes' && (
              <div className="venue-inspector-tabs" role="tablist" aria-label="Editor panel">
                <button type="button" role="tab" aria-selected={activePanel === 'elements'} className={activePanel === 'elements' ? 'is-selected' : ''} onClick={() => setActivePanel('elements')}>Elements</button>
                <button type="button" role="tab" aria-selected={activePanel === 'layout'} className={activePanel === 'layout' ? 'is-selected' : ''} onClick={() => setActivePanel('layout')}>Layout</button>
              </div>
            )}

            {rightPanelOpen && activePanel === 'elements' && !selectedElement && (
              <div className="venue-inspector-content">
                <section>
                  <div className="venue-section-title"><h4>Table templates</h4><span>Click to add</span></div>
                  <div className="venue-template-grid">
                    {TABLE_TEMPLATES.map((template) => (
                      <button type="button" className="venue-template-card" key={template.name} onClick={() => handleAddTableTemplate(template)}>
                        <svg viewBox="0 0 64 42" aria-hidden="true">
                          {template.shape === 'round'
                            ? <circle cx="32" cy="21" r="10" />
                            : <rect x="17" y="13" width="30" height="16" rx="4" />}
                          {Array.from({ length: template.capacity }, (_, index) => {
                            const angle = (index / template.capacity) * Math.PI * 2;
                            return <circle key={index} cx={32 + Math.cos(angle) * 16} cy={21 + Math.sin(angle) * 14} r="2.1" className="template-seat" />;
                          })}
                          <circle cx="32" cy="21" r="2.3" className="template-flower" />
                        </svg>
                        <span>{template.name}</span>
                      </button>
                    ))}
                  </div>
                </section>

                {unplacedTables.length > 0 && (
                  <section>
                    <div className="venue-section-title"><h4>Unplaced tables</h4></div>
                    <div className="venue-unplaced-list">
                      {unplacedTables.map((table) => (
                        <button
                          type="button"
                          className="venue-unplaced-table"
                          key={table.id}
                          draggable
                          onDragStart={() => {
                            setDragElement({ type: 'table', ...table });
                            setTool('place-table');
                          }}
                          onClick={() => {
                            setSelectedElement({
                              type: 'table',
                              ...canvasTables.find((canvasTable) => canvasTable.id === table.id),
                            });
                            setDragElement({ type: 'table', ...table });
                            setTool('place-table');
                          }}
                        >
                          <span><Circle className="h-4 w-4" />{table.name}</span>
                          <small>{table.capacity} seats</small>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section>
                  <div className="venue-section-title"><h4>Other elements</h4></div>
                  <div className="venue-object-grid">
                    {OBJECT_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.label}
                        className={cn('venue-object-option', activeCategory === 'objects' && objectLabelToAdd === preset.label && tool === 'object' && 'is-active')}
                        onClick={() => {
                          setActiveCategory('objects');
                          setObjectTypeToAdd(preset.type);
                          setObjectLabelToAdd(preset.label);
                          setTool('object');
                        }}
                      >
                        <preset.icon className="h-4 w-4" aria-hidden="true" />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="venue-panel-hint">Choose an element, then click and drag on the floor plan to place it.</p>
                  <div className="venue-quick-actions">
                    <button type="button" onClick={() => setTool('zone')}><Layers className="h-4 w-4" />Add Zone</button>
                    <button type="button" onClick={() => { setTool('route'); setIsDrawingRoute(false); setRoutePoints([]); setRouteName('Main aisle'); }}><Route className="h-4 w-4" />Accessible Route</button>
                  </div>
                </section>
              </div>
            )}

            {rightPanelOpen && activePanel === 'layout' && (
              <div className="venue-inspector-content venue-layout-settings">
                <label>Venue name<Input value={layoutForm.name} onChange={(event) => setLayoutForm({ ...layoutForm, name: event.target.value })} /></label>
                <div className="venue-field-row">
                  <label>Width ({layout.unit})<Input type="number" min="10" value={layoutForm.width} onChange={(event) => setLayoutForm({ ...layoutForm, width: parseFloat(event.target.value) || 0 })} /></label>
                  <label>Height ({layout.unit})<Input type="number" min="10" value={layoutForm.height} onChange={(event) => setLayoutForm({ ...layoutForm, height: parseFloat(event.target.value) || 0 })} /></label>
                </div>
                <label>Grid size ({layout.unit})<Input type="number" min="0.5" step="0.5" value={layoutForm.gridSize} onChange={(event) => setLayoutForm({ ...layoutForm, gridSize: parseFloat(event.target.value) || 1 })} /></label>
                <label>Canvas background
                  <select value={canvasBackground} onChange={(event) => setCanvasBackground(event.target.value)}>
                    <option value="#F5EBDD">Warm ivory</option>
                    <option value="#EFE3D0">Soft champagne</option>
                    <option value="#E8E1D2">Stone</option>
                  </select>
                </label>
                <button type="button" className="venue-setting-toggle" aria-pressed={showGrid} onClick={() => setShowGrid((value) => !value)}><Grid className="h-4 w-4" />Grid visibility <span>{showGrid ? 'On' : 'Off'}</span></button>
                <button type="button" className="venue-setting-toggle" aria-pressed={snapToGrid} onClick={() => setSnapToGrid((value) => !value)}><Magnet className="h-4 w-4" />Snap to grid <span>{snapToGrid ? 'On' : 'Off'}</span></button>
                <label>Zoom <input type="range" min="20" max="200" value={Math.round(zoom * 100)} onChange={(event) => setZoom(Number(event.target.value) / 100)} /><small>{Math.round(zoom * 100)}%</small></label>
                <Button onClick={() => handleUpdateLayout(layoutForm)} disabled={saving}>Apply layout settings</Button>
              </div>
            )}

            {rightPanelOpen && activePanel === 'notes' && (
              <div className="venue-inspector-content venue-notes-panel">
                <label htmlFor="venue-notes">Wedding floor plan notes</label>
                <textarea
                  id="venue-notes"
                  value={weddingNotes}
                  onChange={(event) => {
                    setWeddingNotes(event.target.value);
                    localStorage.setItem(`wedwise_notes_${weddingId}`, event.target.value);
                  }}
                  placeholder="Add notes for your venue coordinator..."
                />
                <p>Notes are saved in this browser for the selected wedding.</p>
              </div>
            )}

            {rightPanelOpen && activePanel === 'elements' && selectedElement ? (
              <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                <div className="flex items-center gap-2 p-3 bg-wedwise-burgundy/5 rounded-xl">
                  {selectedElement.type === 'table' && <Layout className="w-5 h-5 text-wedwise-burgundy" />}
                  {selectedElement.type === 'zone' && <Layers className="w-5 h-5 text-wedwise-burgundy" />}
                  {selectedElement.type === 'object' && <Crown className="w-5 h-5 text-wedwise-burgundy" />}
                  {selectedElement.type === 'route' && <Route className="w-5 h-5 text-wedwise-burgundy" />}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-wedwise-charcoal truncate">{selectedElement.name || selectedElement.label || selectedElement.id}</p>
                    <p className="text-xs text-wedwise-charcoal/50 capitalize">{selectedElement.type}</p>
                  </div>
                </div>

                {selectedElement.type === 'table' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Table Name</label>
                      <Input
                        value={selectedElement.name || ''}
                        onChange={(e) => setSelectedElement({ ...selectedElement, name: e.target.value })}
                        onBlur={(e) => handleUpdateTable(selectedElement.id, { name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Capacity</label>
                      <Input
                        type="number"
                        min="1"
                        max="20"
                        value={selectedElement.capacity || 0}
                        onChange={(e) => {
                          setSelectedElement({ ...selectedElement, capacity: parseInt(e.target.value, 10) || 0 });
                        }}
                        onBlur={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (val > 0) handleUpdateTable(selectedElement.id, { capacity: val });
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Shape</label>
                      <Select
                        value={selectedElement.shape || 'round'}
                        onValueChange={(value) => handlePlaceTable(selectedElement.id, { shape: value })}
                      >
                        {TABLE_SHAPES.map((s) => (
                          <Select.Item key={s.value} value={s.value}>{s.label}</Select.Item>
                        ))}
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Width ({layout.unit})</label>
                        <Input
                          type="number"
                          min="1"
                          step={layout.gridSize || 1}
                          value={selectedElement.footprintWidth || 8}
                          onChange={(e) => setSelectedElement({ ...selectedElement, footprintWidth: parseFloat(e.target.value) || 1 })}
                          onBlur={(e) => handlePlaceTable(selectedElement.id, { footprintWidth: parseFloat(e.target.value) || 1 })}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Height ({layout.unit})</label>
                        <Input
                          type="number"
                          min="1"
                          step={layout.gridSize || 1}
                          value={selectedElement.footprintHeight || 6}
                          onChange={(e) => setSelectedElement({ ...selectedElement, footprintHeight: parseFloat(e.target.value) || 1 })}
                          onBlur={(e) => handlePlaceTable(selectedElement.id, { footprintHeight: parseFloat(e.target.value) || 1 })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Position X</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          value={selectedElement.positionX || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handlePlaceTable(selectedElement.id, { positionX: val });
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Position Y</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          value={selectedElement.positionY || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handlePlaceTable(selectedElement.id, { positionY: val });
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Rotation</label>
                      <Input
                        type="number"
                        min="0"
                        max="360"
                        step="15"
                        value={selectedElement.rotation || 0}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) handlePlaceTable(selectedElement.id, { rotation: val });
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Zone</label>
                      <Select
                        value={selectedElement.zone || ''}
                        onValueChange={(value) => handleUpdateTable(selectedElement.id, { zone: value || null })}
                      >
                        <Select.Item value="">None</Select.Item>
                        {layout?.zones?.map((z) => (
                          <Select.Item key={z.name} value={z.name}>{z.name}</Select.Item>
                        ))}
                      </Select>
                    </div>
                    <div className="venue-table-style">
                      <span className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide">Colour / style</span>
                      <span><i style={{ backgroundColor: getTableColor(selectedElement) }} />Ivory linen · Zone accent</span>
                    </div>
                    <div className="pt-2 border-t border-wedwise-beige">
                      <Button variant="secondary" size="sm" className="w-full" onClick={() => { handleRemoveTableFromLayout(selectedElement.id); pushHistory(layout); }}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Remove from Layout
                      </Button>
                      <Button variant="destructive" size="sm" className="w-full mt-2" onClick={() => handleDeleteTable(selectedElement.id)}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Table
                      </Button>
                    </div>
                  </div>
                )}

                {selectedElement.type === 'zone' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Zone Name</label>
                      <Input
                        value={selectedElement.name || ''}
                        onChange={(e) => handleUpdateZone(selectedElement.id, { name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Type</label>
                      <Select
                        value={selectedElement.zoneType || 'STANDARD'}
                        onValueChange={(value) => handleUpdateZone(selectedElement.id, { type: value })}
                      >
                        {ZONE_TYPES.map((zt) => (
                          <Select.Item key={zt.value} value={zt.value}><span className="w-2 h-2 rounded-full mr-2 inline-block" style={{ backgroundColor: zt.color }} /> {zt.label}</Select.Item>
                        ))}
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">X</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          value={selectedElement.x || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateZone(selectedElement.id, { x: val });
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Y</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          value={selectedElement.y || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateZone(selectedElement.id, { y: val });
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Width</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          min={1}
                          value={selectedElement.width || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateZone(selectedElement.id, { width: val });
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Height</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          min={1}
                          value={selectedElement.height || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateZone(selectedElement.id, { height: val });
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Color</label>
                      <Input
                        type="color"
                        value={selectedElement.color || '#4F46E5'}
                        onChange={(e) => handleUpdateZone(selectedElement.id, { color: e.target.value })}
                        className="h-10 w-full cursor-pointer"
                      />
                    </div>
                    <div className="pt-2 border-t border-wedwise-beige">
                      <Button variant="destructive" size="sm" className="w-full" onClick={() => { handleDeleteZone(selectedElement.id); pushHistory(layout); }}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Zone
                      </Button>
                    </div>
                  </div>
                )}

                {selectedElement.type === 'object' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Label</label>
                      <Input
                        value={selectedElement.label || ''}
                        onChange={(e) => handleUpdateObject(selectedElement.id, { label: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Type</label>
                      <Select
                        value={selectedElement.objectType || 'STAGE'}
                        onValueChange={(value) => {
                          const objType = OBJECT_TYPES.find((t) => t.value === value);
                          handleUpdateObject(selectedElement.id, { type: value, shape: objType?.shape || 'rectangle' });
                        }}
                      >
                        {OBJECT_TYPES.map((ot) => (
                          <Select.Item key={ot.value} value={ot.value}><ot.icon className="w-4 h-4 mr-2" /> {ot.label}</Select.Item>
                        ))}
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">X</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          value={selectedElement.x || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateObject(selectedElement.id, { x: val });
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Y</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          value={selectedElement.y || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateObject(selectedElement.id, { y: val });
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Width</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          min={1}
                          value={selectedElement.width || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateObject(selectedElement.id, { width: val });
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Height</label>
                        <Input
                          type="number"
                          step={layout?.gridSize || 1}
                          min={1}
                          value={selectedElement.height || 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) handleUpdateObject(selectedElement.id, { height: val });
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Rotation</label>
                      <Input
                        type="number"
                        min="0"
                        max="360"
                        step="15"
                        value={selectedElement.rotation || 0}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) handleUpdateObject(selectedElement.id, { rotation: val });
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="blocksSeating"
                        checked={selectedElement.blocksSeating || false}
                        onChange={(e) => handleUpdateObject(selectedElement.id, { blocksSeating: e.target.checked })}
                        className="w-4 h-4 text-wedwise-burgundy border-wedwise-beige rounded focus:ring-wedwise-burgundy"
                      />
                      <label htmlFor="blocksSeating" className="text-xs text-wedwise-charcoal/70">Blocks Seating</label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="blocksRoute"
                        checked={selectedElement.blocksRoute || false}
                        onChange={(e) => handleUpdateObject(selectedElement.id, { blocksRoute: e.target.checked })}
                        className="w-4 h-4 text-wedwise-burgundy border-wedwise-beige rounded focus:ring-wedwise-burgundy"
                      />
                      <label htmlFor="blocksRoute" className="text-xs text-wedwise-charcoal/70">Blocks Route</label>
                    </div>
                    <div className="pt-2 border-t border-wedwise-beige">
                      <Button variant="destructive" size="sm" className="w-full" onClick={() => { handleDeleteObject(selectedElement.id); pushHistory(layout); }}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Object
                      </Button>
                    </div>
                  </div>
                )}

                {selectedElement.type === 'route' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Route Name</label>
                      <Input
                        value={selectedElement.name || ''}
                        onChange={(e) => handleUpdateRoute(selectedElement.id, { name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Width ({layout?.unit})</label>
                      <Input
                        type="number"
                        min="1"
                        step={layout?.gridSize || 1}
                        value={selectedElement.width || 3}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) handleUpdateRoute(selectedElement.id, { width: val });
                        }}
                      />
                    </div>
                    <div className="pt-2 border-t border-wedwise-beige">
                      <Button variant="destructive" size="sm" className="w-full" onClick={() => { handleDeleteRoute(selectedElement.id); pushHistory(layout); }}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Route
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </aside>

        {hasValidation && (
          <div
            className={cn(
              'venue-old-validation absolute bottom-0 left-0 right-0 bg-white border-t border-wedwise-beige shadow-elegant transition-all duration-300 z-10',
              validationPanelOpen ? 'max-h-96' : 'max-h-16'
            )}
          >
            <button
              onClick={() => setValidationPanelOpen(!validationPanelOpen)}
              className="w-full px-4 py-2 flex items-center justify-between hover:bg-wedwise-ivory transition-colors"
              aria-expanded={validationPanelOpen}
              aria-label={validationPanelOpen ? 'Collapse validation panel' : 'Expand validation panel'}
            >
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500" />
                <h4 className="font-semibold text-wedwise-charcoal text-sm">Layout Validation</h4>
                <Badge variant={validation.errors.length > 0 ? 'destructive' : 'secondary'} size="sm">
                  {validation.errors.length} Errors
                </Badge>
                <Badge variant="secondary" size="sm">
                  {validation.warnings.length} Warnings
                </Badge>
                <Badge variant="secondary" size="sm">
                  {validation.info.length} Info
                </Badge>
              </div>
              {validationPanelOpen ? <ChevronUp className="w-4 h-4 text-wedwise-charcoal/50" /> : <ChevronDown className="w-4 h-4 text-wedwise-charcoal/50" />}
            </button>

            {validationPanelOpen && (
              <div className="px-4 pb-4 max-h-80 overflow-y-auto space-y-2">
                {validation.errors.slice(0, 10).map((err, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-xl">
                    <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-red-600 text-xs font-bold">⨯</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-red-800 text-sm font-medium">{err.description}</p>
                      {err.tableId && <p className="text-red-600 text-xs mt-1">Table: {err.tableId}</p>}
                      {err.zoneId && <p className="text-red-600 text-xs mt-1">Zone: {err.zoneId}</p>}
                      {err.objectId && <p className="text-red-600 text-xs mt-1">Object: {err.objectId}</p>}
                      {err.routeId && <p className="text-red-600 text-xs mt-1">Route: {err.routeId}</p>}
                    </div>
                  </div>
                ))}
                {validation.warnings.slice(0, 10).map((warn, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-yellow-50 border border-yellow-100 rounded-xl">
                    <div className="w-6 h-6 rounded-full bg-yellow-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-yellow-600 text-xs font-bold">!</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-yellow-800 text-sm font-medium">{warn.description}</p>
                      {warn.tableId && <p className="text-yellow-600 text-xs mt-1">Table: {warn.tableId}</p>}
                      {warn.zoneId && <p className="text-yellow-600 text-xs mt-1">Zone: {warn.zoneId}</p>}
                      {warn.objectId && <p className="text-yellow-600 text-xs mt-1">Object: {warn.objectId}</p>}
                      {warn.routeId && <p className="text-yellow-600 text-xs mt-1">Route: {warn.routeId}</p>}
                    </div>
                  </div>
                ))}
                {validation.info.slice(0, 5).map((info, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Info className="w-3 h-3 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-blue-800 text-sm">{info.description}</p>
                    </div>
                  </div>
                ))}
                {(validation.errors.length > 10 || validation.warnings.length > 10 || validation.info.length > 5) && (
                  <p className="text-center text-wedwise-charcoal/50 text-sm py-2">
                    +{validation.errors.length - 10 + validation.warnings.length - 10 + validation.info.length - 5} more issues
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {tool === 'create-layout' && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-lg w-full animate-slide-up">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-display font-semibold text-wedwise-burgundy">Create Venue Layout</h3>
                <Button variant="ghost" size="sm" onClick={() => setTool('select')}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Venue Name</label>
                  <Input
                    value={layoutForm.name}
                    onChange={(e) => setLayoutForm({ ...layoutForm, name: e.target.value })}
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Width</label>
                    <Input
                      type="number"
                      min="10"
                      max="500"
                      value={layoutForm.width}
                      onChange={(e) => setLayoutForm({ ...layoutForm, width: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Height</label>
                    <Input
                      type="number"
                      min="10"
                      max="500"
                      value={layoutForm.height}
                      onChange={(e) => setLayoutForm({ ...layoutForm, height: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Unit</label>
                  <Select
                    value={layoutForm.unit}
                    onValueChange={(value) => setLayoutForm({ ...layoutForm, unit: value })}
                  >
                    <Select.Item value="ft">Feet (ft)</Select.Item>
                    <Select.Item value="m">Metres (m)</Select.Item>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Grid Size</label>
                  <Input
                    type="number"
                    min="0.5"
                    max="10"
                    step="0.5"
                    value={layoutForm.gridSize}
                    onChange={(e) => setLayoutForm({ ...layoutForm, gridSize: parseFloat(e.target.value) || 1 })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-6">
                <Button variant="secondary" onClick={() => setTool('select')}>Cancel</Button>
                <Button onClick={() => { handleCreateLayout(layoutForm); setTool('select'); }}>Create Layout</Button>
              </div>
            </div>
          </div>
        )}

        {isDrawingRoute && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 animate-slide-up">
            <div className="bg-gradient-to-r from-wedwise-burgundy to-wedwise-burgundy-light text-white px-5 py-3 rounded-xl shadow-elegant text-center">
              <p className="text-sm font-medium">Drawing Accessible Route</p>
              <p className="text-xs opacity-80">{routePoints.length} points placed</p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={handleUndoRoutePoint} disabled={routePoints.length <= 1}>
                <Undo className="w-3 h-3 mr-1" /> Undo Point
              </Button>
              <Button variant="destructive" size="sm" onClick={handleCancelRoute}>
                Cancel
              </Button>
              <Button variant="default" size="sm" onClick={handleFinishRoute} disabled={routePoints.length < 2 || !routeName}>
                <Check className="w-3 h-3 mr-1" /> Finish
              </Button>
            </div>
            <div className="bg-white rounded-xl shadow-elegant p-4 w-72 space-y-3">
              <div>
                <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Route Name</label>
                <Input
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="Main aisle"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase tracking-wide mb-1 block">Width ({layout?.unit})</label>
                <Input
                  type="number"
                  min="1"
                  step={layout?.gridSize || 1}
                  value={routeWidth}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!isNaN(val)) setRouteWidth(val);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <footer className="venue-info-bar bg-wedwise-beige/50 border-t border-wedwise-beige px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-wedwise-charcoal/60">
        <div className="flex flex-wrap gap-4">
          <span>Venue: {layout.width} × {layout.height} {layout.unit}</span>
          <span>Grid: {layout.gridSize} {layout.unit}</span>
          <span>Zoom: {Math.round(zoom * 100)}%</span>
          <span>Tables: {placedTables.length} placed, {unplacedTables.length} unplaced</span>
          <span>Zones: {layout.zones?.length || 0}</span>
          <span>Objects: {layout.objects?.length || 0}</span>
          <span>Routes: {layout.routes?.length || 0}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn(
            saveStatus === 'saved' ? 'text-green-600' : saveStatus === 'error' ? 'text-red-600' : 'text-wedwise-charcoal/60'
          )}>
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Unsaved changes'}
          </span>
          <span className="text-wedwise-charcoal/40">History: {historyIndex + 1}/{history.length}</span>
        </div>
      </footer>
    </div>
  );
}

export default FloorPlanEditor;