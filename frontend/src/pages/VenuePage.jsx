import { useState, useEffect, useCallback } from 'react';
import { MapPin, Plus, Layers, Edit, Trash2, Loader2, Zap, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { tableApi, autoSetupApi, seatingOptimizationApi } from '../services/api';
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

  const [isAutoSetupOpen, setIsAutoSetupOpen] = useState(false);
  const [autoSetupStep, setAutoSetupStep] = useState('analyze');
  const [autoSetupData, setAutoSetupData] = useState({
    includePending: false,
    defaultTableCapacity: 8,
    layoutWidth: null,
    layoutHeight: null,
  });
  const [analysis, setAnalysis] = useState(null);
  const [draft, setDraft] = useState(null);
  const [isAutoSetupLoading, setIsAutoSetupLoading] = useState(false);
  const [autoSetupError, setAutoSetupError] = useState(null);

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

  const openAutoSetup = () => {
    setAutoSetupData({ includePending: false, defaultTableCapacity: 8, layoutWidth: null, layoutHeight: null });
    setAnalysis(null);
    setDraft(null);
    setAutoSetupStep('analyze');
    setAutoSetupError(null);
    setIsAutoSetupOpen(true);
  };

  const handleAnalyze = async () => {
    setIsAutoSetupLoading(true);
    setAutoSetupError(null);
    try {
      const result = await autoSetupApi.analyze(activeWeddingId, autoSetupData);
      setAnalysis(result.data);
      setAutoSetupStep('review');
    } catch (err) {
      setAutoSetupError(err.message || 'Failed to analyze wedding');
    } finally {
      setIsAutoSetupLoading(false);
    }
  };

  const handleGenerateDraft = async () => {
    setIsAutoSetupLoading(true);
    setAutoSetupError(null);
    try {
      const result = await autoSetupApi.generate(activeWeddingId, autoSetupData);
      setDraft(result.data.draft);
      setAutoSetupStep('preview');
    } catch (err) {
      setAutoSetupError(err.message || 'Failed to generate draft layout');
    } finally {
      setIsAutoSetupLoading(false);
    }
  };

  const handleApplyDraft = async () => {
    setIsAutoSetupLoading(true);
    setAutoSetupError(null);
    try {
      await autoSetupApi.apply(activeWeddingId, draft);
      const optResult = await seatingOptimizationApi.optimize(activeWeddingId, { includePending: autoSetupData.includePending });
      if (optResult.data.status === 'INFEASIBLE') {
        setAutoSetupError(`Layout saved but optimization is infeasible: ${optResult.data.infeasibilityReasons?.join(', ') || 'Unknown reason'}`);
        setIsAutoSetupLoading(false);
        return;
      }
      setIsAutoSetupOpen(false);
      setAutoSetupStep('analyze');
      fetchTables();
      window.location.href = `/seating`;
    } catch (err) {
      setAutoSetupError(err.message || 'Failed to apply draft layout');
    } finally {
      setIsAutoSetupLoading(false);
    }
  };

  const closeAutoSetup = () => {
    setIsAutoSetupOpen(false);
    setAutoSetupStep('analyze');
    setAnalysis(null);
    setDraft(null);
    setAutoSetupError(null);
  };

  const handleAutoSetupInputChange = (field, value) => {
    setAutoSetupData((prev) => ({ ...prev, [field]: value }));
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
        <div className="flex gap-3 flex-wrap">
          <Button onClick={openAutoSetup} variant="secondary">
            <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
            Auto Setup &amp; Optimize
          </Button>
          <Button onClick={openCreateForm}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Add Table
          </Button>
        </div>
      </div>

      <Card className="w-full">
        <CardHeader className="flex flex-row items-center justify-between py-3 px-4 border-b border-wedwise-beige">
          <CardTitle>Floor Plan Canvas</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {tables.length === 0 ? (
            <div className="aspect-[4/3] max-h-[480px] bg-wedwise-ivory/50 rounded-lg border-2 border-dashed border-wedwise-beige/50 flex flex-col items-center justify-center p-12">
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
            <div className="w-full min-h-[620px] lg:h-[calc(100vh-14rem)] flex flex-col">
              <FloorPlanEditor
                weddingId={activeWeddingId}
                onLayoutSaved={() => fetchTables()}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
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

        <Card className="lg:col-span-2">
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
      </div>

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

      {isAutoSetupOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-wedwise-beige flex justify-between items-center">
              <h2 className="text-xl font-bold text-wedwise-burgundy">Auto Setup &amp; Optimize</h2>
              <Button variant="ghost" size="sm" onClick={closeAutoSetup}>
                <XCircle className="w-5 h-5" aria-hidden="true" />
              </Button>
            </div>

            {autoSetupError && (
              <div className="mx-6 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{autoSetupError}</span>
              </div>
            )}

            <div className="p-6">
              {autoSetupStep === 'analyze' && (
                <div className="space-y-6">
                  <h3 className="font-semibold text-wedwise-charcoal">Step 1: Analyze Wedding</h3>
                  <p className="text-wedwise-charcoal/60 text-sm">
                    Review the guest count and table requirements before generating a layout.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-wedwise-charcoal/60 mb-1">
                        Include Pending Guests
                      </label>
                      <Select
                        value={autoSetupData.includePending.toString()}
                        onValueChange={(value) => handleAutoSetupInputChange('includePending', value === 'true')}
                      >
                        <Select.Item value="false">No (Confirmed only)</Select.Item>
                        <Select.Item value="true">Yes (Include pending)</Select.Item>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-wedwise-charcoal/60 mb-1">
                        Default Table Capacity
                      </label>
                      <Input
                        type="number"
                        value={autoSetupData.defaultTableCapacity}
                        onChange={(e) => handleAutoSetupInputChange('defaultTableCapacity', parseInt(e.target.value) || 8)}
                        min="1"
                        max="20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-wedwise-charcoal/60 mb-1">
                        Room Width (optional)
                      </label>
                      <Input
                        type="number"
                        value={autoSetupData.layoutWidth || ''}
                        onChange={(e) => handleAutoSetupInputChange('layoutWidth', e.target.value ? parseFloat(e.target.value) : null)}
                        placeholder="Auto-estimate"
                        min="1"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-wedwise-charcoal/60 mb-1">
                        Room Length (optional)
                      </label>
                      <Input
                        type="number"
                        value={autoSetupData.layoutHeight || ''}
                        onChange={(e) => handleAutoSetupInputChange('layoutHeight', e.target.value ? parseFloat(e.target.value) : null)}
                        placeholder="Auto-estimate"
                        min="1"
                      />
                    </div>
                  </div>

                  {analysis && (
                    <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                      <h4 className="font-semibold text-wedwise-charcoal">Analysis Summary</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Eligible Guests</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.totalEligible}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Wheelchair Access</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.totalWheelchair}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Accessible Route Only</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.totalRouteOnly}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Existing Tables</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.existingTables.length}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Additional Tables</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.additionalTablesNeeded}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Accessible Tables</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.accessibleTablesNeeded}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Draft Room Size</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.dimensions.width} × {analysis.dimensions.height} {analysis.layout?.unit || 'ft'}</p>
                        </div>
                        <div className="p-2 bg-white rounded">
                          <p className="text-wedwise-charcoal/60">Existing Capacity</p>
                          <p className="font-bold text-wedwise-burgundy">{analysis.existingCapacity}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-wedwise-beige">
                    <Button variant="secondary" onClick={closeAutoSetup}>Cancel</Button>
                    <Button onClick={handleAnalyze} disabled={isAutoSetupLoading}>
                      {isAutoSetupLoading ? 'Analyzing...' : 'Analyze & Continue'}
                    </Button>
                  </div>
                </div>
              )}

              {autoSetupStep === 'review' && analysis && (
                <div className="space-y-6">
                  <h3 className="font-semibold text-wedwise-charcoal">Step 2: Review Analysis</h3>
                  <p className="text-wedwise-charcoal/60 text-sm">
                    The analysis is complete. Click below to generate the draft floor plan layout.
                  </p>

                  <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-600" aria-hidden="true" />
                      <span className="text-sm text-wedwise-charcoal">
                        {analysis.totalEligible} eligible guests will be seated
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-600" aria-hidden="true" />
                      <span className="text-sm text-wedwise-charcoal">
                        {analysis.requiredTables} tables needed ({analysis.existingTables.length} existing + {analysis.additionalTablesNeeded} new)
                      </span>
                    </div>
                    {analysis.totalWheelchair > 0 && (
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-green-600" aria-hidden="true" />
                        <span className="text-sm text-wedwise-charcoal">
                          Accessible zone with {analysis.accessibleTablesNeeded} tables for {analysis.totalWheelchair} wheelchair guest(s)
                        </span>
                      </div>
                    )}
                    {analysis.totalRouteOnly > 0 && (
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-green-600" aria-hidden="true" />
                        <span className="text-sm text-wedwise-charcoal">
                          Accessible route for {analysis.totalRouteOnly} guest(s) requiring route access
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between gap-3 pt-4 border-t border-wedwise-beige">
                    <Button variant="secondary" onClick={() => setAutoSetupStep('analyze')}>Back</Button>
                    <Button onClick={handleGenerateDraft} disabled={isAutoSetupLoading}>
                      {isAutoSetupLoading ? 'Generating...' : 'Generate Draft Layout'}
                    </Button>
                  </div>
                </div>
              )}

              {autoSetupStep === 'preview' && draft && (
                <div className="space-y-6">
                  <h3 className="font-semibold text-wedwise-charcoal">Step 3: Preview Draft Layout</h3>
                  <p className="text-wedwise-charcoal/60 text-sm">
                    Review the generated layout. Estimated dimensions are shown as a draft — verify against your actual venue.
                  </p>

                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-yellow-600" aria-hidden="true" />
                      <span className="text-sm text-yellow-800">
                        <strong>Draft Layout:</strong> Room dimensions are estimated. Please verify against your actual venue before finalizing.
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                      <h4 className="font-semibold text-wedwise-charcoal">Venue Layout</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-wedwise-charcoal/60">Name:</span>
                          <span className="font-medium">{draft.layout.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-wedwise-charcoal/60">Dimensions:</span>
                          <span className="font-medium">{draft.layout.width} × {draft.layout.height} {draft.layout.unit}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-wedwise-charcoal/60">Grid Size:</span>
                          <span className="font-medium">{draft.layout.gridSize} {draft.layout.unit}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                      <h4 className="font-semibold text-wedwise-charcoal">Tables ({draft.tables.length})</h4>
                      <div className="space-y-2 text-sm">
                        {draft.tables.map((t, i) => (
                          <div key={i} className="flex justify-between py-1 border-b border-wedwise-beige/50">
                            <span>{t.name}</span>
                            <span className="text-wedwise-charcoal/60">{t.capacity} seats</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                      <h4 className="font-semibold text-wedwise-charcoal">Zones ({draft.zones.length})</h4>
                      <div className="space-y-2 text-sm">
                        {draft.zones.map((z, i) => (
                          <div key={i} className="flex justify-between py-1 border-b border-wedwise-beige/50">
                            <span>{z.name} ({z.type})</span>
                            <span className="text-wedwise-charcoal/60">{z.width} × {z.height}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                      <h4 className="font-semibold text-wedwise-charcoal">Objects ({draft.objects.length})</h4>
                      <div className="space-y-2 text-sm">
                        {draft.objects.map((o, i) => (
                          <div key={i} className="flex justify-between py-1 border-b border-wedwise-beige/50">
                            <span>{o.label} ({o.type})</span>
                            <span className="text-wedwise-charcoal/60">{o.width} × {o.height}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-wedwise-ivory/50 border border-wedwise-beige rounded-lg p-4 space-y-3">
                      <h4 className="font-semibold text-wedwise-charcoal">Accessible Routes ({draft.routes.length})</h4>
                      <div className="space-y-2 text-sm">
                        {draft.routes.map((r, i) => (
                          <div key={i} className="flex justify-between py-1 border-b border-wedwise-beige/50">
                            <span>{r.name}</span>
                            <span className="text-wedwise-charcoal/60">Width: {r.width}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between gap-3 pt-4 border-t border-wedwise-beige">
                    <Button variant="secondary" onClick={() => setAutoSetupStep('review')}>Back</Button>
                    <Button onClick={handleApplyDraft} disabled={isAutoSetupLoading} className="bg-wedwise-burgundy text-white">
                      {isAutoSetupLoading ? 'Applying...' : 'Apply Layout & Run Optimization'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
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
    </div>
  );
}