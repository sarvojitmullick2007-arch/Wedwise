import { useState, useEffect, useCallback } from 'react';
import { MapPin, Plus, Grid, Layers, Eye, RotateCcw, Edit, Trash2, Loader2, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { cn } from '../utils/cn';
import { tableApi } from '../services/api';
import { TableForm } from '../components/tables/TableForm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FloorPlanEditor } from '../components/venue/FloorPlanEditor';

export function VenuePage() {
  const [tables, setTables] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [activeWeddingId, setActiveWeddingId] = useState(null);
  const [stats, setStats] = useState(null);

  const fetchTables = useCallback(async () => {
    const savedWeddingId = localStorage.getItem('wedwise_active_wedding');
    if (!savedWeddingId) {
      setTables([]);
      setIsLoading(false);
      setActiveWeddingId(null);
      return;
    }

    setActiveWeddingId(savedWeddingId);

    try {
      setIsLoading(true);
      const response = await tableApi.list(savedWeddingId);
      setTables(response.data || []);
      
      // Calculate stats
      const totalTables = response.data?.length || 0;
      const totalCapacity = response.data?.reduce((sum, t) => sum + (t.capacity || 0), 0) || 0;
      const zones = [...new Set(response.data?.map((t) => t.zone).filter(Boolean) || [])];
      setStats({ totalTables, totalCapacity, zoneCount: zones.length, zones });
      
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load tables');
      setTables([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
    
    const handleWeddingChange = () => {
      fetchTables();
    };
    
    window.addEventListener('wedwise:wedding-changed', handleWeddingChange);
    return () => window.removeEventListener('wedwise:wedding-changed', handleWeddingChange);
  }, [fetchTables]);

  const handleCreateTable = async (data) => {
    try {
      if (!activeWeddingId) throw new Error('No active wedding selected');
      const response = await tableApi.create(activeWeddingId, data);
      setTables((prev) => [...prev, response.data]);
      setIsFormOpen(false);
      setEditingTable(null);
    } catch (err) {
      setError(err.message || 'Failed to create table');
      throw err;
    }
  };

  const handleUpdateTable = async (data) => {
    try {
      if (!activeWeddingId) throw new Error('No active wedding selected');
      const response = await tableApi.update(activeWeddingId, editingTable.id, data);
      setTables((prev) => prev.map((t) => (t.id === editingTable.id ? response.data : t)));
      setIsFormOpen(false);
      setEditingTable(null);
    } catch (err) {
      setError(err.message || 'Failed to update table');
      throw err;
    }
  };

  const handleDeleteTable = async (tableId) => {
    try {
      if (!activeWeddingId) throw new Error('No active wedding selected');
      await tableApi.delete(activeWeddingId, tableId);
      setTables((prev) => prev.filter((t) => t.id !== tableId));
      setDeleteConfirm(null);
    } catch (err) {
      setError(err.message || 'Failed to delete table');
    }
  };

  const openCreateForm = () => {
    setEditingTable(null);
    setIsFormOpen(true);
  };

  const openEditForm = (table) => {
    setEditingTable(table);
    setIsFormOpen(true);
  };

  const confirmDelete = (table) => {
    setDeleteConfirm(table);
  };

  if (!activeWeddingId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Venue &amp; Floor Plan</h1>
            <p className="text-wedwise-charcoal/60 mt-1">Design your wedding venue layout</p>
          </div>
          <Button onClick={() => window.location.href = '/settings'}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Create Wedding First
          </Button>
        </div>

        <Card className="border-2 border-dashed border-wedwise-beige/50">
          <CardContent className="p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-wedwise-beige flex items-center justify-center">
              <MapPin className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Wedding Selected</h3>
            <p className="text-wedwise-charcoal/60 mb-6 max-w-md mx-auto">
              Select or create a wedding event to start designing your venue layout.
            </p>
            <Button onClick={() => window.location.href = '/settings'} size="lg">
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
              Go to Weddings
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 border-4 border-wedwise-burgundy border-t-transparent rounded-full animate-spin" aria-label="Loading tables" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Card className="border-wedwise-burgundy/50 bg-wedwise-burgundy/5">
          <CardContent className="p-6 flex items-center gap-4">
            <span className="w-6 h-6 text-wedwise-burgundy flex-shrink-0">⚠</span>
            <div className="flex-1">
              <p className="font-medium text-wedwise-burgundy">Error loading tables</p>
              <p className="text-sm text-wedwise-burgundy/80">{error}</p>
            </div>
            <Button variant="secondary" onClick={fetchTables}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalAssignedGuests = tables.reduce((sum, t) => sum + (t.assignmentCount || 0), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Venue &amp; Floor Plan</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Design your wedding venue layout</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" disabled>
            <Grid className="w-4 h-4 mr-2" aria-hidden="true" />
            View Grid
          </Button>
          <Button onClick={openCreateForm}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Add Table
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Floor Plan Canvas</CardTitle>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" disabled>
                <RotateCcw className="w-4 h-4" aria-hidden="true" /><span className="ml-1">Reset View</span>
              </Button>
              <Button variant="ghost" size="sm" disabled>
                <Eye className="w-4 h-4" aria-hidden="true" /><span className="ml-1">Preview</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {tables.length === 0 ? (
              <div className="aspect-[4/3] bg-wedwise-ivory/50 rounded-lg border-2 border-dashed border-wedwise-beige/50 flex flex-col items-center justify-center p-12">
                <div className="text-center">
                  <MapPin className="w-16 h-16 mx-auto mb-4 text-wedwise-charcoal/20" aria-hidden="true" />
                  <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Tables Configured</h3>
                  <p className="text-wedwise-charcoal/60 mb-6 max-w-md mx-auto">
                    Add tables first, then use the floor plan editor to arrange them.
                  </p>
                  <Button onClick={openCreateForm}>
                    <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
                    Create Your First Table
                  </Button>
                </div>
              </div>
            ) : (
              <FloorPlanEditor
                weddingId={activeWeddingId}
                onLayoutSaved={() => fetchTables()}
                onError={(msg) => setError(msg)}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tables Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-wedwise-burgundy/10">
                <p className="text-2xl font-bold text-wedwise-burgundy">{stats?.totalTables || 0}</p>
                <p className="text-xs text-wedwise-charcoal/60">Total Tables</p>
              </div>
              <div className="p-3 rounded-lg bg-wedwise-gold/10">
                <p className="text-2xl font-bold text-wedwise-gold-dark">{stats?.totalCapacity || 0}</p>
                <p className="text-xs text-wedwise-charcoal/60">Total Capacity</p>
              </div>
              <div className="p-3 rounded-lg bg-green-100">
                <p className="text-2xl font-bold text-green-700">{stats?.zoneCount || 0}</p>
                <p className="text-xs text-wedwise-charcoal/60">Zones</p>
              </div>
            </div>
            {stats?.zones?.length > 0 && (
              <div>
                <h4 className="font-medium text-wedwise-charcoal mb-2">Zones</h4>
                <div className="flex flex-wrap gap-2">
                  {stats.zones.map((zone) => (
                    <Badge key={zone} variant="secondary" className="text-xs">
                      {zone}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            <div className="pt-4 border-t border-wedwise-beige">
              <p className="text-sm text-wedwise-charcoal/60">
                {totalAssignedGuests} of {stats?.totalCapacity || 0} seats assigned
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Table List</CardTitle>
          <Button onClick={openCreateForm} size="sm">
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Add Table
          </Button>
        </CardHeader>
        <CardContent>
          {tables.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-wedwise-beige flex items-center justify-center">
                <Layers className="w-6 h-6 text-wedwise-charcoal/40" aria-hidden="true" />
              </div>
              <p className="text-wedwise-charcoal/60 text-sm">No tables configured yet.</p>
              <Button variant="outline" onClick={openCreateForm} className="mt-4 w-full sm:w-auto">
                Add Table
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead>
                  <tr className="border-b border-wedwise-beige">
                    <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Name</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Capacity</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Zone</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Assigned</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-wedwise-beige/50">
                  {tables.map((table) => (
                    <tr key={table.id} className="hover:bg-wedwise-ivory/50">
                      <td className="py-4 px-4 font-medium text-wedwise-charcoal">{table.name}</td>
                      <td className="py-4 px-4 text-wedwise-charcoal/70">{table.capacity}</td>
                      <td className="py-4 px-4">
                        {table.zone ? (
                          <Badge variant="secondary" className="text-xs">{table.zone}</Badge>
                        ) : (
                          <span className="text-wedwise-charcoal/40">-</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-wedwise-charcoal/70">
                        {table.assignmentCount || 0} / {table.capacity}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEditForm(table)}>
                            <Edit className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => confirmDelete(table)} className="text-wedwise-burgundy hover:bg-wedwise-burgundy/10" disabled={table.assignmentCount > 0}>
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {isFormOpen && (
        <TableForm
          onClose={() => {
            setIsFormOpen(false);
            setEditingTable(null);
          }}
          onSubmit={editingTable ? handleUpdateTable : handleCreateTable}
          initialData={editingTable}
          isLoading={false}
          title={editingTable ? 'Edit Table' : 'Add Table'}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          isOpen
          onClose={() => setDeleteConfirm(null)}
          onConfirm={() => handleDeleteTable(deleteConfirm.id)}
          title="Delete Table"
          message={deleteConfirm.assignmentCount > 0
            ? `Cannot delete "${deleteConfirm.name}" because it has ${deleteConfirm.assignmentCount} guest(s) assigned. Please reassign or remove guests first.`
            : `Are you sure you want to delete "${deleteConfirm.name}"? This action cannot be undone.`}
          confirmText="Delete Table"
          variant="destructive"
          isLoading={false}
          disabled={deleteConfirm.assignmentCount > 0}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Upcoming Features</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-wedwise-charcoal/70">
          <p>The following venue and floor plan features are planned for future releases:</p>
          <ul className="list-disc list-inside space-y-2 ml-4">
            <li>Venue background image upload</li>
            <li>Multiple floor plan versions</li>
            <li>Export floor plan as PDF/image</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}