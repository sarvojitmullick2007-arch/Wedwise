import { useState, useEffect, useCallback } from 'react';
import {
  Table as TableIcon,
  Zap,
  Check,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  guestApi,
  tableApi,
  seatingConstraintApi,
  seatingOptimizationApi,
} from '../services/api';

export function SeatingPage() {
  const [activeWeddingId, setActiveWeddingId] = useState(null);
  const [guests, setGuests] = useState([]);
  const [tables, setTables] = useState([]);
  const [constraints, setConstraints] = useState([]);
  const [includePending, setIncludePending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSolving, setIsSolving] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [error, setError] = useState(null);
  const [applySuccess, setApplySuccess] = useState(null);

  const fetchReadiness = useCallback(async () => {
    const savedWeddingId = localStorage.getItem('wedwise_active_wedding');
    if (!savedWeddingId) {
      setActiveWeddingId(null);
      setIsLoading(false);
      return;
    }
    setActiveWeddingId(savedWeddingId);
    try {
      setIsLoading(true);
      const [guestsRes, tablesRes, rulesRes] = await Promise.all([
        guestApi.list(savedWeddingId, { pageSize: 500 }),
        tableApi.list(savedWeddingId),
        seatingConstraintApi.list(savedWeddingId),
      ]);
      setGuests(guestsRes.data || []);
      setTables(tablesRes.data || []);
      setConstraints(rulesRes.data || []);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load wedding seating readiness');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReadiness();
    const handler = () => {
      setRunResult(null);
      setApplySuccess(null);
      fetchReadiness();
    };
    window.addEventListener('wedwise:wedding-changed', handler);
    return () => window.removeEventListener('wedwise:wedding-changed', handler);
  }, [fetchReadiness]);

  const handleGenerate = async () => {
    if (!activeWeddingId) return;
    setIsSolving(true);
    setError(null);
    setApplySuccess(null);
    try {
      const res = await seatingOptimizationApi.optimize(activeWeddingId, { includePending });
      setRunResult(res.data);
    } catch (err) {
      setError(err.message || 'Optimization failed');
    } finally {
      setIsSolving(false);
    }
  };

  const handleApply = async () => {
    if (!activeWeddingId || !runResult?.runId) return;
    setIsApplying(true);
    setError(null);
    try {
      const res = await seatingOptimizationApi.applyRun(activeWeddingId, runResult.runId);
      setConfirmApplyOpen(false);
      setRunResult((prev) => (prev ? { ...prev, applied: true } : prev));
      setApplySuccess(`Applied seating plan: ${res.data.assignedCount} guest(s) assigned.`);
      await fetchReadiness();
    } catch (err) {
      setConfirmApplyOpen(false);
      setError(err.message || 'Failed to apply seating plan');
    } finally {
      setIsApplying(false);
    }
  };

  if (!activeWeddingId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Seating Plan</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Optimize and visualize seating arrangements</p>
        </div>
        <Card className="border-2 border-dashed border-wedwise-beige/50">
          <CardContent className="p-12 text-center">
            <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Wedding Selected</h3>
            <p className="text-wedwise-charcoal/60 mb-6">
              Select or create a wedding event to run the seating optimizer.
            </p>
            <Button onClick={() => { window.location.href = '/settings'; }}>Go to Weddings</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-wedwise-burgundy animate-spin" aria-label="Loading seating readiness" />
      </div>
    );
  }

  const confirmedCount = guests.filter((g) => g.rsvpStatus === 'CONFIRMED').length;
  const pendingCount = guests.filter((g) => g.rsvpStatus === 'PENDING').length;
  const declinedCount = guests.filter((g) => g.rsvpStatus === 'DECLINED').length;
  const eligibleCount = confirmedCount + (includePending ? pendingCount : 0);

  const placedTables = tables.filter((t) => t.positionX !== null && t.positionY !== null);
  const availableCapacity = placedTables.reduce((sum, t) => sum + (t.capacity || 0), 0);
  const hardCount = constraints.filter((c) => c.category === 'HARD').length;
  const softCount = constraints.filter((c) => c.category === 'SOFT').length;

  const isValidCandidate = runResult && ['OPTIMAL', 'FEASIBLE'].includes(runResult.status);
  const guestById = new Map(guests.map((g) => [g.id, g]));
  const tableById = new Map(tables.map((t) => [t.id, t]));

  // Group assignments by table
  const assignmentsByTable = new Map();
  if (isValidCandidate) {
    for (const a of runResult.assignments || []) {
      if (!assignmentsByTable.has(a.tableId)) {
        assignmentsByTable.set(a.tableId, []);
      }
      assignmentsByTable.get(a.tableId).push(a);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Seating Plan</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Generate and apply an intelligent seating arrangement</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isValidCandidate && !runResult.applied && (
            <Button variant="secondary" onClick={() => setConfirmApplyOpen(true)} disabled={isApplying}>
              <Check className="w-4 h-4 mr-2" aria-hidden="true" />
              Apply Seating Plan
            </Button>
          )}
          <Button onClick={handleGenerate} disabled={isSolving}>
            {isSolving ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
            ) : (
              <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
            )}
            {isSolving ? 'Solving...' : 'Generate Seating Plan'}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4 flex items-center justify-between gap-3 text-sm text-red-800">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-red-600 hover:text-red-800">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </CardContent>
        </Card>
      )}

      {applySuccess && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-4 flex items-center gap-2 text-sm text-green-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{applySuccess}</span>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Preview Area */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Seating Result Preview</CardTitle>
            {runResult && (
              <div className="flex items-center gap-2">
                <Badge variant={isValidCandidate ? 'success' : 'destructive'}>
                  {runResult.status}
                </Badge>
                {runResult.applied && <Badge variant="gold">Applied</Badge>}
              </div>
            )}
          </CardHeader>
          <CardContent>
            {isSolving ? (
              <div className="py-16 text-center space-y-3">
                <Loader2 className="w-10 h-10 mx-auto text-wedwise-burgundy animate-spin" aria-hidden="true" />
                <p className="text-sm font-medium text-wedwise-charcoal">
                  Running Google OR-Tools CP-SAT solver...
                </p>
              </div>
            ) : !runResult ? (
              <div className="py-14 bg-wedwise-ivory/50 rounded-lg border-2 border-dashed border-wedwise-beige/50 text-center px-6">
                <TableIcon className="w-12 h-12 mx-auto mb-3 text-wedwise-charcoal/25" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-wedwise-charcoal mb-1">No Seating Plan Generated</h3>
                <p className="text-sm text-wedwise-charcoal/60 max-w-md mx-auto">
                  Review your wedding readiness summary on the right, then click Generate Seating Plan.
                </p>
              </div>
            ) : !isValidCandidate ? (
              <div className="p-6 bg-red-50 border border-red-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-red-800 font-semibold">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  <span>Seating Plan Infeasible ({runResult.status})</span>
                </div>
                <ul className="list-disc list-inside text-sm text-red-800/90 space-y-1">
                  {(runResult.infeasibilityReasons || []).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-wedwise-ivory border border-wedwise-beige">
                    <p className="text-xl font-bold text-wedwise-burgundy">{runResult.metrics.seatedGuestCount}</p>
                    <p className="text-xs text-wedwise-charcoal/60">Seated Guests</p>
                  </div>
                  <div className="p-3 rounded-lg bg-wedwise-ivory border border-wedwise-beige">
                    <p className="text-xl font-bold text-wedwise-charcoal">{runResult.metrics.tablesUsed}</p>
                    <p className="text-xs text-wedwise-charcoal/60">Tables Used</p>
                  </div>
                  <div className="p-3 rounded-lg bg-wedwise-ivory border border-wedwise-beige">
                    <p className="text-xl font-bold text-wedwise-gold-dark">
                      {runResult.metrics.softPreferencesSatisfied}/{runResult.metrics.totalSoftPreferences}
                    </p>
                    <p className="text-xs text-wedwise-charcoal/60">Soft Preferences</p>
                  </div>
                  <div className="p-3 rounded-lg bg-wedwise-ivory border border-wedwise-beige">
                    <p className="text-xl font-bold text-wedwise-charcoal">{runResult.metrics.objectiveScore}</p>
                    <p className="text-xs text-wedwise-charcoal/60">Objective Score</p>
                  </div>
                </div>

                {runResult.warnings?.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                    {runResult.warnings.map((w, i) => (
                      <p key={i}>⚠ {w}</p>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[...assignmentsByTable.entries()].map(([tableId, tableAssignments]) => {
                    const table = tableById.get(tableId);
                    const cap = table?.capacity || tableAssignments.length;
                    return (
                      <div key={tableId} className="border border-wedwise-beige rounded-xl p-4 bg-white space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold text-wedwise-charcoal">
                              {table?.name || tableAssignments[0]?.tableName}
                            </h4>
                            {table?.zone && (
                              <span className="text-xs text-wedwise-charcoal/60">Zone: {table.zone}</span>
                            )}
                          </div>
                          <Badge variant="secondary" size="sm">
                            {tableAssignments.length} / {cap}
                          </Badge>
                        </div>
                        <ul className="divide-y divide-wedwise-beige/50 text-sm">
                          {tableAssignments.map((a) => {
                            const g = guestById.get(a.guestId);
                            return (
                              <li key={a.guestId} className="py-1.5 flex items-center justify-between gap-2">
                                <span className="text-wedwise-charcoal">{a.guestName}</span>
                                <div className="flex gap-1">
                                  {g?.requiresWheelchairAccess && <Badge variant="secondary" size="sm">Wheelchair</Badge>}
                                  {g?.requiresAccessibleRoute && <Badge variant="secondary" size="sm">Route</Badge>}
                                  {g?.prefersWarmZone && <Badge variant="gold" size="sm">Warm</Badge>}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Readiness & Settings Sidebar */}
        <Card>
          <CardHeader>
            <CardTitle>Wedding Readiness</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-wedwise-charcoal/80">
                <span>Eligible guests</span>
                <span className="font-semibold">{eligibleCount}</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Pending guests</span>
                <span className="font-medium">{pendingCount}</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Declined guests</span>
                <span className="font-medium">{declinedCount}</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70 border-t border-wedwise-beige pt-2">
                <span>Placed tables</span>
                <span className="font-medium">{placedTables.length}</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Available capacity</span>
                <span className="font-medium">{availableCapacity}</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70 border-t border-wedwise-beige pt-2">
                <span>Hard constraints</span>
                <span className="font-medium">{hardCount}</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Soft preferences</span>
                <span className="font-medium">{softCount}</span>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-wedwise-charcoal/80 pt-2 border-t border-wedwise-beige cursor-pointer">
              <input
                type="checkbox"
                checked={includePending}
                onChange={(e) => setIncludePending(e.target.checked)}
              />
              Include pending RSVP guests
            </label>

            {placedTables.length === 0 && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                Place tables on the Venue &amp; Floor Plan page before running optimization.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {confirmApplyOpen && (
        <ConfirmDialog
          isOpen
          onClose={() => setConfirmApplyOpen(false)}
          onConfirm={handleApply}
          title="Apply Seating Plan"
          message="Applying this seating plan will replace existing table assignments for the included guests. Excluded guests' assignments will be preserved. Continue?"
          confirmText={isApplying ? 'Applying...' : 'Apply Seating Plan'}
          isLoading={isApplying}
        />
      )}
    </div>
  );
}
