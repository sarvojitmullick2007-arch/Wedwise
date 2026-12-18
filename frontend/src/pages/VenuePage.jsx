import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MapPin, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { FloorPlanEditor } from '../components/venue/FloorPlanEditor';
import { guestApi, tableApi, weddingApi } from '../services/api';

export function VenuePage() {
  const [weddings, setWeddings] = useState([]);
  const [activeWeddingId, setActiveWeddingId] = useState(null);
  const [tables, setTables] = useState([]);
  const [totalGuests, setTotalGuests] = useState(0);
  const [loadingWedding, setLoadingWedding] = useState(true);
  const [error, setError] = useState('');

  const loadWeddings = useCallback(async () => {
    try {
      const response = await weddingApi.list();
      const items = response.data || [];
      setWeddings(items);
      const savedId = localStorage.getItem('wedwise_active_wedding');
      const selectedId = items.find((wedding) => wedding.id === savedId)?.id || items[0]?.id || null;
      setActiveWeddingId(selectedId);
      if (selectedId && selectedId !== savedId) {
        localStorage.setItem('wedwise_active_wedding', selectedId);
      }
    } catch (err) {
      setError(err.message || 'Failed to load weddings');
    } finally {
      setLoadingWedding(false);
    }
  }, []);

  const loadWeddingStats = useCallback(async () => {
    if (!activeWeddingId) return;
    try {
      const [tableResponse, guestResponse] = await Promise.all([
        tableApi.list(activeWeddingId),
        guestApi.list(activeWeddingId, { page: 1, pageSize: 1 }),
      ]);
      setTables(tableResponse.data || []);
      setTotalGuests(guestResponse.pagination?.total || 0);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load venue information');
    }
  }, [activeWeddingId]);

  useEffect(() => {
    loadWeddings();
  }, [loadWeddings]);

  useEffect(() => {
    loadWeddingStats();
  }, [loadWeddingStats]);

  useEffect(() => {
    const handleWeddingChange = (event) => {
      const id = event.detail?.weddingId;
      if (id) setActiveWeddingId(id);
    };
    window.addEventListener('wedwise:wedding-changed', handleWeddingChange);
    return () => window.removeEventListener('wedwise:wedding-changed', handleWeddingChange);
  }, []);

  const handleWeddingSelect = (weddingId) => {
    setActiveWeddingId(weddingId);
    localStorage.setItem('wedwise_active_wedding', weddingId);
    window.dispatchEvent(new CustomEvent('wedwise:wedding-changed', { detail: { weddingId } }));
  };

  if (loadingWedding) {
    return (
      <div className="venue-loading">
        <Loader2 className="h-7 w-7 animate-spin" aria-label="Loading floor plan" />
      </div>
    );
  }

  if (!activeWeddingId) {
    return (
      <main className="venue-empty-state">
        <MapPin className="h-10 w-10" aria-hidden="true" />
        <h1>Start with your wedding</h1>
        <p>Create a wedding event to design your venue and seating plan.</p>
        <Link to="/settings">
          <Button><Plus className="mr-2 h-4 w-4" />Create a Wedding</Button>
        </Link>
      </main>
    );
  }

  return (
    <div className="venue-route">
      {error && <div className="venue-error" role="alert">{error}</div>}
      <FloorPlanEditor
        weddingId={activeWeddingId}
        weddingName={weddings.find((wedding) => wedding.id === activeWeddingId)?.name}
        weddings={weddings}
        tableRecords={tables}
        totalGuests={totalGuests}
        onWeddingChange={handleWeddingSelect}
        onLayoutSaved={loadWeddingStats}
        onError={setError}
      />
    </div>
  );
}
