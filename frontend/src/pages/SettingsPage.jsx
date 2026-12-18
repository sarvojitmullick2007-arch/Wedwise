import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Edit, Sparkles, Calendar, MapPin, AlertCircle, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { WeddingForm } from '../components/weddings/WeddingForm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { weddingApi } from '../services/api';
import { cn } from '../utils/cn';

export function SettingsPage() {
  const [weddings, setWeddings] = useState([]);
  const [selectedWedding, setSelectedWedding] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWedding, setEditingWedding] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [error, setError] = useState(null);

  const fetchWeddings = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await weddingApi.list();
      setWeddings(response.data || []);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load weddings');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeddings();
  }, [fetchWeddings]);

  const handleCreateWedding = async (data) => {
    try {
      const response = await weddingApi.create(data);
      setWeddings((prev) => [response.data, ...prev]);
      setIsFormOpen(false);
      setSelectedWedding(response.data);
      localStorage.setItem('wedwise_active_wedding', response.data.id);
    } catch (err) {
      setError(err.message || 'Failed to create wedding');
      throw err;
    }
  };

  const handleUpdateWedding = async (data) => {
    try {
      const response = await weddingApi.update(editingWedding.id, data);
      setWeddings((prev) => prev.map((w) => (w.id === editingWedding.id ? response.data : w)));
      if (selectedWedding?.id === editingWedding.id) {
        setSelectedWedding(response.data);
      }
      setEditingWedding(null);
    } catch (err) {
      setError(err.message || 'Failed to update wedding');
      throw err;
    }
  };

  const handleDeleteWedding = async (weddingId) => {
    try {
      await weddingApi.delete(weddingId);
      setWeddings((prev) => prev.filter((w) => w.id !== weddingId));
      if (selectedWedding?.id === weddingId) {
        const remaining = weddings.filter((w) => w.id !== weddingId);
        setSelectedWedding(remaining[0] || null);
        localStorage.setItem('wedwise_active_wedding', remaining[0]?.id || '');
      }
      setDeleteConfirm(null);
    } catch (err) {
      setError(err.message || 'Failed to delete wedding');
    }
  };

  const handleSelectWedding = (wedding) => {
    setSelectedWedding(wedding);
    localStorage.setItem('wedwise_active_wedding', wedding.id);
  };

  const openCreateForm = () => {
    setEditingWedding(null);
    setIsFormOpen(true);
  };

  const openEditForm = (wedding) => {
    setEditingWedding(wedding);
    setIsFormOpen(true);
  };

  const confirmDelete = (wedding) => {
    setDeleteConfirm(wedding);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-wedwise-burgundy border-t-transparent rounded-full animate-spin" aria-label="Loading weddings" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Card className="border-wedwise-burgundy/50 bg-wedwise-burgundy/5">
          <CardContent className="p-6 flex items-center gap-4">
            <AlertCircle className="w-6 h-6 text-wedwise-burgundy flex-shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium text-wedwise-burgundy">Error loading weddings</p>
              <p className="text-sm text-wedwise-burgundy/80">{error}</p>
            </div>
            <Button variant="secondary" onClick={fetchWeddings} className="ml-auto">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Weddings</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Manage your wedding events</p>
        </div>
        <Button onClick={openCreateForm}>
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
          New Wedding
        </Button>
      </div>

      {weddings.length === 0 ? (
        <Card className="border-2 border-dashed border-wedwise-beige/50">
          <CardContent className="p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-wedwise-beige flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Weddings Created Yet</h3>
            <p className="text-wedwise-charcoal/60 mb-6 max-w-md mx-auto">
              Create your first wedding event to start managing guests, tables, and seating arrangements.
            </p>
            <Button onClick={openCreateForm} size="lg">
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
              Create Your First Wedding
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {weddings.map((wedding) => (
            <Card
              key={wedding.id}
              className={cn(
                'transition-all duration-200',
                selectedWedding?.id === wedding.id
                  ? 'border-wedwise-burgundy ring-2 ring-wedwise-burgundy/20'
                  : 'hover:border-wedwise-burgundy/30'
              )}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-wedwise-charcoal truncate">{wedding.name}</h3>
                      {selectedWedding?.id === wedding.id && (
                        <Badge variant="success" className="text-xs">
                          <CheckCircle className="w-3 h-3 mr-1" aria-hidden="true" />
                          Active
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1 text-sm text-wedwise-charcoal/60">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span>{new Date(wedding.eventDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      </div>
                      {wedding.venueName && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                          <span className="truncate">{wedding.venueName}</span>
                        </div>
                      )}
                      {wedding.venueLocation && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                          <span className="truncate text-wedwise-charcoal/50">{wedding.venueLocation}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-3 pt-3 border-t border-wedwise-beige/50 text-xs text-wedwise-charcoal/50">
                      <span>{wedding.guestCount || 0} guests</span>
                      <span>{wedding.tableCount || 0} tables</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSelectWedding(wedding)}
                      className={cn(
                        'text-left justify-start',
                        selectedWedding?.id === wedding.id && 'bg-wedwise-burgundy/10 text-wedwise-burgundy'
                      )}
                    >
                      {selectedWedding?.id === wedding.id ? 'Selected' : 'Select'}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEditForm(wedding)}>
                      <Edit className="w-4 h-4" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => confirmDelete(wedding)} className="text-wedwise-burgundy hover:bg-wedwise-burgundy/10">
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isFormOpen && (
        <WeddingForm
          onClose={() => {
            setIsFormOpen(false);
            setEditingWedding(null);
          }}
          onSubmit={editingWedding ? handleUpdateWedding : handleCreateWedding}
          initialData={editingWedding}
          isLoading={false}
          title={editingWedding ? 'Edit Wedding' : 'Create Wedding'}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          isOpen
          onClose={() => setDeleteConfirm(null)}
          onConfirm={() => handleDeleteWedding(deleteConfirm.id)}
          title="Delete Wedding"
          message={`Are you sure you want to delete "${deleteConfirm.name}"? This will permanently remove all guests, tables, and seating assignments associated with this wedding.`}
          confirmText="Delete Wedding"
          variant="destructive"
          isLoading={false}
        />
      )}
    </div>
  );
}