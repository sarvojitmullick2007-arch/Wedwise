import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Minus, Maximize, RotateCcw, Grid, Trash2, Save, Check, X, Eye, Layout, MapPin } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';
import { cn } from '../../utils/cn';
import { venueLayoutApi } from '../../services/api';

const ZONE_TYPES = [
  { value: 'WARM', label: 'Warm', color: '#F59E0B' },
  { value: 'STANDARD', label: 'Standard', color: '#6B7280' },
  { value: 'ACCESSIBLE', label: 'Accessible', color: '#10B981' },
  { value: 'INDOOR', label: 'Indoor', color: '#3B82F6' },
  { value: 'OUTDOOR', label: 'Outdoor', color: '#22C55E' },
  { value: 'CUSTOM', label: 'Custom', color: '#8B5CF6' },
];

const OBJECT_TYPES = [
  { value: 'STAGE', label: 'Stage', color: '#EF4444', shape: 'rectangle' },
  { value: 'DANCE_FLOOR', label: 'Dance Floor', color: '#06B6D4', shape: 'rectangle' },
  { value: 'ENTRANCE', label: 'Entrance', color: '#84CC16', shape: 'rectangle' },
  { value: 'BUFFET', label: 'Buffet', color: '#F59E0B', shape: 'rectangle' },
  { value: 'BAR', label: 'Bar', color: '#EC4899', shape: 'rectangle' },
  { value: 'RESTROOM', label: 'Restroom', color: '#6366F1', shape: 'rectangle' },
  { value: 'PILLAR', label: 'Pillar', color: '#9CA3AF', shape: 'ellipse' },
  { value: 'CUSTOM', label: 'Custom', color: '#8B5CF6', shape: 'rectangle' },
];

const TABLE_SHAPES = [
  { value: 'round', label: 'Round', icon: 'circle' },
  { value: 'rectangle', label: 'Rectangle', icon: 'rect' },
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

export function FloorPlanEditor({ weddingId, onLayoutSaved, onError }) {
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
  const [dragStart, setDragStart] = useState(null);
  const [dragElement, setDragElement] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [viewBox, setViewBox] = useState({ x: 0, y: 0, width: 100, height: 70 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [newZoneData, setNewZoneData] = useState(null);
  const [zoneDragStart, setZoneDragStart] = useState(null);
  const [objectDragStart, setObjectDragStart] = useState(null);
  const [routeName, setRouteName] = useState('');
  const [routeWidth, setRouteWidth] = useState(3);

  const svgRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    loadLayout();
  }, [weddingId]);

  const loadLayout = async () => {
    try {
      setLoading(true);
      const response = await venueLayoutApi.get(weddingId);
      setLayout(response.data);
      setViewBox({
        x: 0,
        y: 0,
        width: response.data?.width || 100,
        height: response.data?.height || 70,
      });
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
    } catch {
      setValidation({ errors: [], warnings: [], info: [] });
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
      setLayout(response.data);
      setViewBox((prev) => ({
        ...prev,
        width: response.data.width,
        height: response.data.height,
      }));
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
      const response = await venueLayoutApi.table.place(weddingId, tableId, data);
      setLayout((prev) => {
        if (!prev) return prev;
        const tables = prev.tables?.map((t) =>
          t.id === tableId ? { ...t, ...data } : t
        ) || [];
        return { ...prev, tables };
      });
      setSelectedElement(null);
      await validateLayout();
      return response.data;
    } catch (err) {
      onError?.(err.message || 'Failed to place table');
      throw err;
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
      await validateLayout();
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
      setSelectedElement(null);
      await validateLayout();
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
      await validateLayout();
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
      await validateLayout();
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

  const handleCanvasPointerDown = (e, type) => {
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
        setDragStart({ x: svgP.x, y: svgP.y });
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
      const w = dragElement.shape === 'round' ? (dragElement.footprintWidth || 0) * 2 : (dragElement.footprintWidth || 0);
      const h = dragElement.shape === 'round' ? (dragElement.footprintWidth || 0) * 2 : (dragElement.footprintHeight || 0);
      newX = Math.max(0, Math.min(newX, layout.width - w));
      newY = Math.max(0, Math.min(newY, layout.height - h));

      handlePlaceTable(dragElement.id, {
        positionX: newX,
        positionY: newY,
      });
    } else if (dragElement.type === 'zone') {
      handleUpdateZone(dragElement.id, { x: newX, y: newY });
    } else if (dragElement.type === 'object') {
      handleUpdateObject(dragElement.id, { x: newX, y: newY });
    }
  };

  const handleCanvasPointerUp = () => {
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
        x: newX,
        y: newY,
        width: Math.max(newWidth, 1),
        height: Math.max(newHeight, 1),
      });
    }
  };

  const [newObjectData, setNewObjectData] = useState(null);
  const [layoutForm, setLayoutForm] = useState({
    name: 'Main Venue',
    width: 100,
    height: 70,
    unit: 'ft',
    gridSize: 1,
  });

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

  const findElementAt = (x, y) => {
    if (!layout) return null;

    for (const table of (layout.tables || []).filter((t) => t.positionX !== null && t.positionY !== null)) {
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
        return { type: 'object', id: obj.id, ...obj };
      }
    }

    for (const zone of (layout.zones || [])) {
      if (x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height) {
        return { type: 'zone', id: zone.id, ...zone };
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

  const pointInPolygon = (x, y, polygon) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  };

  const handleDeleteSelected = async () => {
    if (!selectedElement) return;
    if (selectedElement.type === 'table') {
      await handleRemoveTableFromLayout(selectedElement.id);
    } else if (selectedElement.type === 'zone') {
      await handleDeleteZone(selectedElement.id);
    } else if (selectedElement.type === 'object') {
      await handleDeleteObject(selectedElement.id);
    }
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

  const unplacedTables = layout?.tables?.filter(
    (t) => t.positionX === null || t.positionY === null
  ) || [];

  const placedTables = layout?.tables?.filter(
    (t) => t.positionX !== null && t.positionY !== null
  ) || [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-wedwise-burgundy"></div>
      </div>
    );
  }

  if (!layout) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-wedwise-charcoal/70 space-y-6">
        <div className="w-20 h-20 rounded-full bg-wedwise-beige flex items-center justify-center mb-4">
          <MapPin className="w-10 h-10 text-wedwise-burgundy/40" aria-hidden="true" />
        </div>
        <h3 className="text-xl font-semibold text-wedwise-charcoal">
          Your venue layout hasn&apos;t been created yet.
        </h3>
        <Button
          onClick={() => setTool('create-layout')}
          className="bg-wedwise-burgundy text-white px-8 py-3 text-lg"
        >
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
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
    background: '#FFF9F0',
  };

  const svgTransform = `translate(${pan.x}, ${pan.y}) scale(${zoom})`;
  const viewBoxStr = `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`;

  const gridSize = layout.gridSize || 1;
  const gridLines = [];
  for (let x = 0; x <= viewBox.width; x += gridSize) {
    gridLines.push(<line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={viewBox.height} stroke="#E5E7EB" strokeWidth={1} />);
  }
  for (let y = 0; y <= viewBox.height; y += gridSize) {
    gridLines.push(<line key={`hy-${y}`} x1={0} y1={y} x2={viewBox.width} y2={y} stroke="#E5E7EB" strokeWidth={1} />);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="bg-wedwise-burgundy text-white px-6 py-3 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-champagne-gold flex items-center justify-center">
              <Layout className="w-5 h-5 text-wedwise-burgundy" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold">{layout.name}</h2>
              <p className="text-xs opacity-80">{weddingId}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs opacity-80">
              {layout.width} × {layout.height} {layout.unit}
            </span>
            <Badge variant={saveStatus === 'saved' ? 'success' : saveStatus === 'error' ? 'destructive' : 'secondary'} size="sm">
              {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Unsaved'}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={handleZoomOut} disabled={zoom <= 0.2}>
            <Minus className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleZoomIn} disabled={zoom >= 5}>
            <Plus className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleFitToScreen}>
            <Maximize className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            variant={showGrid ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setShowGrid(!showGrid)}
          >
            <Grid className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            variant={snapToGrid ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setSnapToGrid(!snapToGrid)}
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleResetView} disabled={zoom === 1 && pan.x === 0 && pan.y === 0}>
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button onClick={handleSave} disabled={saving || saveStatus === 'idle'} className="bg-wedwise-burgundy text-white">
            <Save className="w-4 h-4 mr-2" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Layout'}
          </Button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-64 bg-wedwise-ivory/50 border-r border-wedwise-beige p-4 overflow-y-auto">
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-wedwise-charcoal mb-3">Tools</h3>
              <div className="space-y-2">
                <Button
                  variant={tool === 'select' ? 'default' : 'ghost'}
                  onClick={() => setTool('select')}
                  className="w-full justify-start text-sm"
                >
                    Select
                </Button>
                <Button
                  variant={tool === 'table' ? 'default' : 'ghost'}
                  onClick={() => setTool('table')}
                  className="w-full justify-start text-sm"
                >
                  <Plus className="w-3 h-3 mr-2" aria-hidden="true" />
                  Add Table
                </Button>
                <Button
                  variant={tool === 'zone' ? 'default' : 'ghost'}
                  onClick={() => setTool('zone')}
                  className="w-full justify-start text-sm"
                >
                  <Plus className="w-3 h-3 mr-2" aria-hidden="true" />
                  Add Seating Zone
                </Button>
                <Button
                  variant={tool === 'object' ? 'default' : 'ghost'}
                  onClick={() => setTool('object')}
                  className="w-full justify-start text-sm"
                >
                  <Plus className="w-3 h-3 mr-2" aria-hidden="true" />
                  Add Venue Object
                </Button>
                <Button
                  variant={tool === 'route' ? 'default' : 'ghost'}
                  onClick={() => setTool('route')}
                  className="w-full justify-start text-sm"
                >
                  <Plus className="w-3 h-3 mr-2" aria-hidden="true" />
                  Draw Accessible Route
                </Button>
              </div>
            </div>

            {unplacedTables.length > 0 && (
              <div>
                <h3 className="font-semibold text-wedwise-charcoal mb-3">Unplaced Tables</h3>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {unplacedTables.map((table) => (
                    <div
                      key={table.id}
                      onClick={() => {
                        setSelectedElement({ type: 'table', id: table.id, ...table });
                        setIsDragging(true);
                        setDragElement({ type: 'table', id: table.id, ...table });
                        setDragStart({ x: 0, y: 0 });
                        setDragOffset({ x: 0, y: 0 });
                        setTool('place-table');
                      }}
                      className="p-3 border rounded-lg bg-white hover:bg-wedwise-beige cursor-pointer transition-colors"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-wedwise-charcoal text-sm">{table.name}</p>
                          <p className="text-xs text-wedwise-charcoal/60">{table.capacity} seats</p>
                        </div>
                        <Badge variant="secondary" size="sm">{table.zone || 'No zone'}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="font-semibold text-wedwise-charcoal mb-3">Zones</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {(layout.zones || []).map((zone) => (
                  <div
                    key={zone.id}
                    onClick={() => setSelectedElement({ type: 'zone', id: zone.id, ...zone })}
                    className={cn(
                      'p-2 border rounded-lg cursor-pointer transition-colors',
                      selectedElement?.type === 'zone' && selectedElement.id === zone.id
                        ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy'
                        : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded" style={{ backgroundColor: zone.color }} />
                      <p className="text-sm font-medium text-wedwise-charcoal">{zone.name}</p>
                    </div>
                    <p className="text-xs text-wedwise-charcoal/50">{zone.type}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-wedwise-charcoal mb-3">Venue Objects</h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {(layout.objects || []).map((obj) => (
                  <div
                    key={obj.id}
                    onClick={() => setSelectedElement({ type: 'object', id: obj.id, ...obj })}
                    className={cn(
                      'p-2 border rounded-lg cursor-pointer transition-colors',
                      selectedElement?.type === 'object' && selectedElement.id === obj.id
                        ? 'bg-wedwise-burgundy/10 border-wedwise-burgundy'
                        : 'bg-white border-wedwise-beige hover:bg-wedwise-ivory'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded" style={{ backgroundColor: obj.color || '#6B7280' }} />
                      <p className="text-sm font-medium text-wedwise-charcoal">{obj.label}</p>
                    </div>
                    <p className="text-xs text-wedwise-charcoal/50">{obj.type}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <div className="flex-1 relative bg-white" ref={containerRef}>
          <svg
            ref={svgRef}
            className="w-full h-full cursor-crosshair"
            viewBox={viewBoxStr}
            onPointerDown={(e) => handleCanvasPointerDown(e, tool)}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            style={{ transformOrigin: 'top left', transform: svgTransform }}
          >
            <defs>
              <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="#10B981" />
              </marker>
            </defs>

            {showGrid && <g strokeDasharray="2 2">{gridLines}</g>}

            <rect
              x={0}
              y={0}
              width={viewBox.width}
              height={viewBox.height}
              fill="none"
              stroke="#701F35"
              strokeWidth="2"
              strokeDasharray="4 4"
            />

            {(layout.zones || []).map((zone) => (
              <g key={zone.id}>
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  fill={zone.color}
                  fillOpacity="0.15"
                  stroke={zone.color}
                  strokeOpacity="0.5"
                  strokeWidth="1"
                  cursor="pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedElement({ type: 'zone', id: zone.id, ...zone });
                  }}
                />
                <text
                  x={zone.x + 5}
                  y={zone.y + 18}
                  fontSize="12"
                  fill={zone.color}
                  fontWeight="600"
                  pointerEvents="none"
                >
                  {zone.name}
                </text>
                <text
                  x={zone.x + 5}
                  y={zone.y + 32}
                  fontSize="10"
                  fill="#6B7280"
                  pointerEvents="none"
                >
                  {zone.type}
                </text>
                {selectedElement?.type === 'zone' && selectedElement.id === zone.id && (
                  <rect
                    x={zone.x - 2}
                    y={zone.y - 2}
                    width={zone.width + 4}
                    height={zone.height + 4}
                    fill="none"
                    stroke="#701F35"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                )}
              </g>
            ))}

            {placedTables.map((table) => {
              const points = getTablePoints(table);
              const color = getTableColor(table);
              return (
                <g key={table.id} cursor="pointer" onClick={(e) => {
                  e.stopPropagation();
                  setSelectedElement({ type: 'table', id: table.id, ...table });
                }}>
                  {points.type === 'circle' ? (
                    <circle
                      cx={points.cx}
                      cy={points.cy}
                      r={points.radius}
                      fill={color}
                      fillOpacity="0.2"
                      stroke={color}
                      strokeWidth="2"
                    />
                  ) : (
                    <polygon
                      points={points.points.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill={color}
                      fillOpacity="0.2"
                      stroke={color}
                      strokeWidth="2"
                    />
                  )}
                  <text
                    x={points.cx}
                    y={points.cy + 5}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#29252A"
                    fontWeight="600"
                    pointerEvents="none"
                  >
                    {table.name}
                  </text>
                  <text
                    x={points.cx}
                    y={points.cy + 18}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#6B7280"
                    pointerEvents="none"
                  >
                    {table.capacity} seats
                  </text>
                  {selectedElement?.type === 'table' && selectedElement.id === table.id && (
                    <circle
                      cx={points.cx}
                      cy={points.cy}
                      r={points.radius + 6}
                      fill="none"
                      stroke="#701F35"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                    />
                  )}
                </g>
              );
            })}

            {(layout.objects || []).map((obj) => {
              const objType = OBJECT_TYPES.find((t) => t.value === obj.type);
              const color = objType?.color || '#6B7280';
              return (
                <g key={obj.id} cursor="pointer" onClick={(e) => {
                  e.stopPropagation();
                  setSelectedElement({ type: 'object', id: obj.id, ...obj });
                }}>
                  {obj.shape === 'ellipse' ? (
                    <ellipse
                      cx={obj.x + obj.width / 2}
                      cy={obj.y + obj.height / 2}
                      rx={obj.width / 2}
                      ry={obj.height / 2}
                      fill={color}
                      fillOpacity="0.2"
                      stroke={color}
                      strokeWidth="2"
                    />
                  ) : (
                    <rect
                      x={obj.x}
                      y={obj.y}
                      width={obj.width}
                      height={obj.height}
                      fill={color}
                      fillOpacity="0.2"
                      stroke={color}
                      strokeWidth="2"
                      transform={obj.rotation ? `rotate(${obj.rotation} ${obj.x + obj.width / 2} ${obj.y + obj.height / 2})` : ''}
                    />
                  )}
                  <text
                    x={obj.x + obj.width / 2}
                    y={obj.y + obj.height / 2 + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#29252A"
                    fontWeight="600"
                    pointerEvents="none"
                  >
                    {obj.label}
                  </text>
                  {selectedElement?.type === 'object' && selectedElement.id === obj.id && (
                    <rect
                      x={obj.x - 2}
                      y={obj.y - 2}
                      width={obj.width + 4}
                      height={obj.height + 4}
                      fill="none"
                      stroke="#701F35"
                      strokeWidth="2"
                      strokeDasharray="4 4"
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
                    strokeDasharray="6 4"
                    markerEnd="url(#arrowhead)"
                  />
                  {points.length > 0 && (
                    <text
                      x={points[0].x}
                      y={points[0].y - 5}
                      fontSize="10"
                      fill="#10B981"
                      fontWeight="600"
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
                          r={3}
                          fill="#10B981"
                          stroke="#701F35"
                          strokeWidth="1"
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
                fillOpacity="0.3"
                stroke="#4F46E5"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            )}

            {tool === 'drawing-object' && newObjectData && newObjectData.width > 0 && newObjectData.height > 0 && (
              <rect
                x={newObjectData.x}
                y={newObjectData.y}
                width={newObjectData.width}
                height={newObjectData.height}
                fill="#6B7280"
                fillOpacity="0.3"
                stroke="#6B7280"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            )}

            {isDrawingRoute && routePoints.length > 0 && (
              <polyline
                points={routePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#10B981"
                strokeWidth={routeWidth}
                strokeDasharray="6 4"
                markerEnd="url(#arrowhead)"
              />
            )}
            {isDrawingRoute && routePoints.length > 0 && (
              <g>
                {routePoints.map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={3}
                    fill="#10B981"
                    stroke="#701F35"
                    strokeWidth="1"
                  />
                ))}
              </g>
            )}
          </svg>
        </div>

        <aside className="w-72 bg-wedwise-ivory/50 border-l border-wedwise-beige p-4 overflow-y-auto">
          {selectedElement ? (
            <div className="space-y-4">
              <h3 className="font-semibold text-wedwise-charcoal">Properties</h3>
              {selectedElement.type === 'table' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Table Name</label>
                    <Input
                      value={selectedElement.name || ''}
                      onChange={(e) => {}}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Capacity</label>
                    <Input
                      type="number"
                      value={selectedElement.capacity || 0}
                      onChange={(e) => {}}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Shape</label>
                    <Select
                      value={selectedElement.shape || 'round'}
                      onValueChange={(value) => {
                        handlePlaceTable(selectedElement.id, { shape: value });
                      }}
                    >
                      {TABLE_SHAPES.map((s) => (
                        <Select.Item key={s.value} value={s.value}>{s.label}</Select.Item>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Position X</label>
                    <Input
                      type="number"
                      value={selectedElement.positionX || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handlePlaceTable(selectedElement.id, { positionX: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Position Y</label>
                    <Input
                      type="number"
                      value={selectedElement.positionY || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handlePlaceTable(selectedElement.id, { positionY: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Rotation</label>
                    <Input
                      type="number"
                      value={selectedElement.rotation || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handlePlaceTable(selectedElement.id, { rotation: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Zone</label>
                    <Input
                      value={selectedElement.zone || ''}
                      onChange={(e) => {
                        handlePlaceTable(selectedElement.id, { zone: e.target.value || null });
                      }}
                    />
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => handleRemoveTableFromLayout(selectedElement.id)}>
                    <Trash2 className="w-3 h-3 mr-2" aria-hidden="true" />
                    Remove from Layout
                  </Button>
                </div>
              )}
              {selectedElement.type === 'zone' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Zone Name</label>
                    <Input
                      value={selectedElement.name || ''}
                      onChange={(e) => {
                        handleUpdateZone(selectedElement.id, { name: e.target.value });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Type</label>
                    <Select
                      value={selectedElement.type || 'STANDARD'}
                      onValueChange={(value) => {
                        handleUpdateZone(selectedElement.id, { type: value });
                      }}
                    >
                      {ZONE_TYPES.map((zt) => (
                        <Select.Item key={zt.value} value={zt.value}>{zt.label}</Select.Item>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">X</label>
                    <Input
                      type="number"
                      value={selectedElement.x || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateZone(selectedElement.id, { x: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Y</label>
                    <Input
                      type="number"
                      value={selectedElement.y || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateZone(selectedElement.id, { y: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Width</label>
                    <Input
                      type="number"
                      value={selectedElement.width || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateZone(selectedElement.id, { width: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Height</label>
                    <Input
                      type="number"
                      value={selectedElement.height || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateZone(selectedElement.id, { height: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Color</label>
                    <Input
                      type="color"
                      value={selectedElement.color || '#4F46E5'}
                      onChange={(e) => {
                        handleUpdateZone(selectedElement.id, { color: e.target.value });
                      }}
                    />
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => handleDeleteZone(selectedElement.id)}>
                    <Trash2 className="w-3 h-3 mr-2" aria-hidden="true" />
                    Delete Zone
                  </Button>
                </div>
              )}
              {selectedElement.type === 'object' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Label</label>
                    <Input
                      value={selectedElement.label || ''}
                      onChange={(e) => {
                        handleUpdateObject(selectedElement.id, { label: e.target.value });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Type</label>
                    <Select
                      value={selectedElement.type || 'STAGE'}
                      onValueChange={(value) => {
                        handleUpdateObject(selectedElement.id, { type: value });
                      }}
                    >
                      {OBJECT_TYPES.map((ot) => (
                        <Select.Item key={ot.value} value={ot.value}>{ot.label}</Select.Item>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">X</label>
                    <Input
                      type="number"
                      value={selectedElement.x || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateObject(selectedElement.id, { x: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Y</label>
                    <Input
                      type="number"
                      value={selectedElement.y || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateObject(selectedElement.id, { y: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Width</label>
                    <Input
                      type="number"
                      value={selectedElement.width || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateObject(selectedElement.id, { width: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Height</label>
                    <Input
                      type="number"
                      value={selectedElement.height || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateObject(selectedElement.id, { height: val });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Rotation</label>
                    <Input
                      type="number"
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
                      checked={selectedElement.blocksSeating || false}
                      onChange={(e) => {
                        handleUpdateObject(selectedElement.id, { blocksSeating: e.target.checked });
                      }}
                    />
                    <label className="text-xs text-wedwise-charcoal/70">Blocks Seating</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedElement.blocksRoute || false}
                      onChange={(e) => {
                        handleUpdateObject(selectedElement.id, { blocksRoute: e.target.checked });
                      }}
                    />
                    <label className="text-xs text-wedwise-charcoal/70">Blocks Route</label>
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => handleDeleteObject(selectedElement.id)}>
                    <Trash2 className="w-3 h-3 mr-2" aria-hidden="true" />
                    Delete Object
                  </Button>
                </div>
              )}
              {selectedElement.type === 'route' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Route Name</label>
                    <Input
                      value={selectedElement.name || ''}
                      onChange={(e) => {
                        handleUpdateRoute(selectedElement.id, { name: e.target.value });
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase">Width</label>
                    <Input
                      type="number"
                      value={selectedElement.width || 3}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!isNaN(val)) handleUpdateRoute(selectedElement.id, { width: val });
                      }}
                    />
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => handleDeleteRoute(selectedElement.id)}>
                    <Trash2 className="w-3 h-3 mr-2" aria-hidden="true" />
                    Delete Route
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-wedwise-charcoal/50 space-y-3">
              <div className="w-12 h-12 rounded-full bg-wedwise-beige flex items-center justify-center">
                <Layout className="w-6 h-6 text-wedwise-charcoal/30" aria-hidden="true" />
              </div>
              <p className="text-sm">Select an element to edit properties</p>
            </div>
          )}
        </aside>
      </div>

      <div className="bg-wedwise-beige border-t border-wedwise-beige p-4 flex justify-between items-center text-xs text-wedwise-charcoal/60">
        <div className="flex gap-4">
          <span>Venue: {layout.width} × {layout.height} {layout.unit}</span>
          <span>Grid: {layout.gridSize} {layout.unit}</span>
          <span>Zoom: {Math.round(zoom * 100)}%</span>
          <span>Unplaced: {unplacedTables.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-${saveStatus === 'saved' ? 'green-600' : saveStatus === 'error' ? 'red-600' : 'charcoal/60'}`}>
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Unsaved changes'}
          </span>
        </div>
      </div>

      {validation.errors.length > 0 || validation.warnings.length > 0 || validation.info.length > 0 ? (
        <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-wedwise-beige p-4 max-h-64 overflow-y-auto z-10 shadow-lg">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-semibold text-wedwise-charcoal">Layout Validation</h3>
            <Badge variant={validation.errors.length > 0 ? 'destructive' : 'secondary'} size="sm">
              {validation.errors.length} Errors | {validation.warnings.length} Warnings | {validation.info.length} Info
            </Badge>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {validation.errors.slice(0, 5).map((err, i) => (
              <div key={i} className="flex items-start gap-2 p-2 bg-red-50 border border-red-100 rounded text-sm">
                <span className="text-red-600">⨯</span>
                <span className="text-red-800">{err.description}</span>
              </div>
            ))}
            {validation.warnings.slice(0, 5).map((warn, i) => (
              <div key={i} className="flex items-start gap-2 p-2 bg-yellow-50 border border-yellow-100 rounded text-sm">
                <span className="text-yellow-600">⚠</span>
                <span className="text-yellow-800">{warn.description}</span>
              </div>
            ))}
            {validation.info.slice(0, 3).map((info, i) => (
              <div key={i} className="flex items-start gap-2 p-2 bg-blue-50 border border-blue-100 rounded text-sm">
                <span className="text-blue-600">ℹ</span>
                <span className="text-blue-800">{info.description}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tool === 'create-layout' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
            <h3 className="text-xl font-bold text-wedwise-burgundy mb-6">Create Venue Layout</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Venue Name</label>
                  <Input
                    value={layoutForm.name}
                    onChange={(e) => setLayoutForm({ ...layoutForm, name: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Width</label>
                    <Input
                      type="number"
                      value={layoutForm.width}
                      onChange={(e) => setLayoutForm({ ...layoutForm, width: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Height</label>
                    <Input
                      type="number"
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
                    value={layoutForm.gridSize}
                    onChange={(e) => setLayoutForm({ ...layoutForm, gridSize: parseFloat(e.target.value) || 1 })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-6">
                <Button variant="secondary" onClick={() => setTool('select')}>Cancel</Button>
                <Button onClick={() => {
                  handleCreateLayout(layoutForm);
                  setTool('select');
                }}>Create Layout</Button>
              </div>
          </div>
        </div>
      )}

      {isDrawingRoute && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2">
          <div className="bg-wedwise-burgundy text-white px-4 py-2 rounded-lg shadow-lg">
            <p className="text-sm">Drawing Accessible Route</p>
            <p className="text-xs opacity-80">{routePoints.length} points placed</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleUndoRoutePoint} disabled={routePoints.length <= 1}>
              <X className="w-3 h-3" aria-hidden="true" /> Undo Point
            </Button>
            <Button variant="destructive" size="sm" onClick={handleCancelRoute}>
              Cancel
            </Button>
            <Button variant="default" size="sm" onClick={handleFinishRoute} disabled={routePoints.length < 2 || !routeName}>
              <Check className="w-3 h-3" aria-hidden="true" /> Finish
            </Button>
          </div>
          <div className="space-y-2 w-full">
            <div>
              <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase block mb-1">Route Name</label>
              <Input
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-wedwise-charcoal/60 uppercase block mb-1">Width</label>
              <Input
                type="number"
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
  );
}

export default FloorPlanEditor;
