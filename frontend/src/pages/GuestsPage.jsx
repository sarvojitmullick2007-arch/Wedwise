import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, Plus, Search, Filter, Download, Upload, Edit, Trash2, Loader2, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { cn } from '../utils/cn';
import { guestApi } from '../services/api';
import { GuestForm } from '../components/guests/GuestForm';
import { RsvpBadge } from '../components/guests/RsvpBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const RSVP_OPTIONS = [
  { value: '', label: 'All Status' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'DECLINED', label: 'Declined' },
];

export function GuestsPage() {
  const [guests, setGuests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [rsvpFilter, setRsvpFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalGuests, setTotalGuests] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [groups, setGroups] = useState([]);
  const [activeWeddingId, setActiveWeddingId] = useState(null);

  const fetchGuests = useCallback(async () => {
    const savedWeddingId = localStorage.getItem('wedwise_active_wedding');
    if (!savedWeddingId) {
      setGuests([]);
      setIsLoading(false);
      setTotalGuests(0);
      setTotalPages(1);
      setActiveWeddingId(null);
      return;
    }

    setActiveWeddingId(savedWeddingId);

    try {
      setIsLoading(true);
      const response = await guestApi.list(savedWeddingId, {
        search: search || undefined,
        rsvpStatus: rsvpFilter || undefined,
        groupName: groupFilter || undefined,
        page,
        pageSize,
      });
      setGuests(response.data || []);
      setTotalGuests(response.pagination?.total || 0);
      setTotalPages(response.pagination?.totalPages || 1);
      
      // Extract unique groups
      const uniqueGroups = [...new Set((response.data || []).map((g) => g.groupName).filter(Boolean))];
      setGroups(uniqueGroups);
      
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load guests');
      setGuests([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, rsvpFilter, groupFilter, page, pageSize]);

  useEffect(() => {
    fetchGuests();
    
    const handleWeddingChange = () => {
      setPage(1);
      fetchGuests();
    };
    
    window.addEventListener('wedwise:wedding-changed', handleWeddingChange);
    return () => window.removeEventListener('wedwise:wedding-changed', handleWeddingChange);
  }, [fetchGuests]);

  const handleCreateGuest = async (data) => {
    try {
      if (!activeWeddingId) throw new Error('No active wedding selected');
      const response = await guestApi.create(activeWeddingId, data);
      setGuests((prev) => [response.data, ...prev]);
      setTotalGuests((prev) => prev + 1);
      setIsFormOpen(false);
      setEditingGuest(null);
    } catch (err) {
      setError(err.message || 'Failed to create guest');
      throw err;
    }
  };

  const handleUpdateGuest = async (data) => {
    try {
      if (!activeWeddingId) throw new Error('No active wedding selected');
      const response = await guestApi.update(activeWeddingId, editingGuest.id, data);
      setGuests((prev) => prev.map((g) => (g.id === editingGuest.id ? response.data : g)));
      setIsFormOpen(false);
      setEditingGuest(null);
    } catch (err) {
      setError(err.message || 'Failed to update guest');
      throw err;
    }
  };

  const handleDeleteGuest = async (guestId) => {
    try {
      if (!activeWeddingId) throw new Error('No active wedding selected');
      await guestApi.delete(activeWeddingId, guestId);
      setGuests((prev) => prev.filter((g) => g.id !== guestId));
      setTotalGuests((prev) => prev - 1);
      setDeleteConfirm(null);
    } catch (err) {
      setError(err.message || 'Failed to delete guest');
    }
  };

  const openCreateForm = () => {
    setEditingGuest(null);
    setIsFormOpen(true);
  };

  const openEditForm = (guest) => {
    setEditingGuest(guest);
    setIsFormOpen(true);
  };

  const confirmDelete = (guest) => {
    setDeleteConfirm(guest);
  };

  const clearFilters = () => {
    setSearch('');
    setRsvpFilter('');
    setGroupFilter('');
    setPage(1);
  };

  const hasFilters = search || rsvpFilter || groupFilter;

  if (!activeWeddingId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Guests</h1>
            <p className="text-wedwise-charcoal/60 mt-1">Manage your wedding guest list</p>
          </div>
          <Button onClick={() => window.location.href = '/settings'}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Create Wedding First
          </Button>
        </div>

        <Card className="border-2 border-dashed border-wedwise-beige/50">
          <CardContent className="p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-wedwise-beige flex items-center justify-center">
              <Users className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Wedding Selected</h3>
            <p className="text-wedwise-charcoal/60 mb-6 max-w-md mx-auto">
              Select or create a wedding event to start managing your guest list.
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
          <Loader2 className="w-8 h-8 border-4 border-wedwise-burgundy border-t-transparent rounded-full animate-spin" aria-label="Loading guests" />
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
              <p className="font-medium text-wedwise-burgundy">Error loading guests</p>
              <p className="text-sm text-wedwise-burgundy/80">{error}</p>
            </div>
            <Button variant="secondary" onClick={fetchGuests}>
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
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Guests</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Manage your wedding guest list</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" disabled={true}>
            <Download className="w-4 h-4 mr-2" aria-hidden="true" />
            Export
          </Button>
          <Button variant="secondary" disabled={true}>
            <Upload className="w-4 h-4 mr-2" aria-hidden="true" />
            Import CSV
          </Button>
          <Button onClick={openCreateForm}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Add Guest
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Guest List ({totalGuests} total)</CardTitle>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <Input
              placeholder="Search guests by name, email, phone..."
              className="max-w-xs"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              icon={<Search className="w-4 h-4" aria-hidden="true" />}
            />
            <select
              className="input-field max-w-xs"
              value={rsvpFilter}
              onChange={(e) => { setRsvpFilter(e.target.value); setPage(1); }}
              aria-label="Filter by RSVP status"
            >
              {RSVP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <select
              className="input-field max-w-xs"
              value={groupFilter}
              onChange={(e) => { setGroupFilter(e.target.value); setPage(1); }}
              aria-label="Filter by group"
            >
              <option value="">All Groups</option>
              {groups.map((group) => (
                <option key={group} value={group}>{group}</option>
              ))}
            </select>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="w-4 h-4 mr-1" aria-hidden="true" />
                Clear Filters
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {guests.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-wedwise-beige flex items-center justify-center">
                <Users className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Guests Found</h3>
              <p className="text-wedwise-charcoal/60 mb-6 max-w-md mx-auto">
                {hasFilters ? 'Try adjusting your search or filters.' : 'Start building your guest list by adding guests manually.'}
              </p>
              {!hasFilters && (
                <Button onClick={openCreateForm}>
                  <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
                  Add First Guest
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full" role="table">
                  <thead>
                    <tr className="border-b border-wedwise-beige">
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Name</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Group</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Contact</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">RSVP</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Accessibility</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Table</th>
                      <th className="text-left py-3 px-4 text-xs font-semibold text-wedwise-charcoal/60 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-wedwise-beige/50">
                    {guests.map((guest) => (
                      <tr key={guest.id} className="hover:bg-wedwise-ivory/50">
                        <td className="py-4 px-4 font-medium text-wedwise-charcoal">{guest.fullName}</td>
                        <td className="py-4 px-4 text-wedwise-charcoal/70">{guest.groupName || '-'}</td>
                        <td className="py-4 px-4 text-wedwise-charcoal/70 text-sm">
                          {guest.email && <div>{guest.email}</div>}
                          {guest.phone && <div>{guest.phone}</div>}
                          {!guest.email && !guest.phone && <span className="text-wedwise-charcoal/40">-</span>}
                        </td>
                        <td className="py-4 px-4"><RsvpBadge status={guest.rsvpStatus} /></td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1">
                            {guest.requiresWheelchairAccess && (
                              <span className="w-2 h-2 rounded-full bg-blue-500" title="Wheelchair Access" />
                            )}
                            {guest.requiresAccessibleRoute && (
                              <span className="w-2 h-2 rounded-full bg-green-500" title="Accessible Route" />
                            )}
                            {guest.prefersWarmZone && (
                              <span className="w-2 h-2 rounded-full bg-orange-500" title="Prefers Warm Zone" />
                            )}
                            {!guest.requiresWheelchairAccess && !guest.requiresAccessibleRoute && !guest.prefersWarmZone && (
                              <span className="text-wedwise-charcoal/40 text-xs">None</span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-wedwise-charcoal/70">
                          {guest.assignment ? `Table ${guest.assignment.tableId.slice(-4)}` : 'Unassigned'}
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openEditForm(guest)}>
                              <Edit className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => confirmDelete(guest)} className="text-wedwise-burgundy hover:bg-wedwise-burgundy/10">
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-wedwise-beige">
                  <p className="text-sm text-wedwise-charcoal/60">
                    Page {page} of {totalPages} ({totalGuests} total guests)
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {isFormOpen && (
        <GuestForm
          onClose={() => {
            setIsFormOpen(false);
            setEditingGuest(null);
          }}
          onSubmit={editingGuest ? handleUpdateGuest : handleCreateGuest}
          initialData={editingGuest}
          isLoading={false}
          title={editingGuest ? 'Edit Guest' : 'Add Guest'}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          isOpen
          onClose={() => setDeleteConfirm(null)}
          onConfirm={() => handleDeleteGuest(deleteConfirm.id)}
          title="Delete Guest"
          message={`Are you sure you want to delete "${deleteConfirm.fullName}"? This action cannot be undone.`}
          confirmText="Delete Guest"
          variant="destructive"
          isLoading={false}
        />
      )}
    </div>
  );
}