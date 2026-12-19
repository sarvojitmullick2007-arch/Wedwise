import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserMinus,
  Heart,
  Shield,
  AlertTriangle,
  Plus,
  Edit,
  Trash2,
  Loader2,
  Search,
  X,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { RsvpBadge } from '../components/guests/RsvpBadge';
import { guestApi, relationshipGroupApi, seatingConstraintApi } from '../services/api';

const GROUP_TYPES = [
  { value: 'FAMILY', label: 'Family' },
  { value: 'FRIENDS', label: 'Friends' },
  { value: 'RELATIVES', label: 'Relatives' },
  { value: 'COLLEAGUES', label: 'Colleagues' },
  { value: 'CUSTOM', label: 'Custom' },
];

const RULE_TYPES = [
  { value: 'MUST_SIT_TOGETHER', label: 'Must Sit Together', category: 'HARD', icon: Users },
  { value: 'MUST_NOT_SIT_TOGETHER', label: 'Must Not Sit Together', category: 'HARD', icon: UserMinus },
  { value: 'PREFER_SIT_TOGETHER', label: 'Prefer Sitting Together', category: 'SOFT', icon: Heart },
  { value: 'PREFER_SEPARATE', label: 'Prefer Sitting Separately', category: 'SOFT', icon: Shield },
];

function GuestMultiSelect({ guests, selectedIds, onToggle }) {
  const [query, setQuery] = useState('');
  const filtered = guests.filter((g) =>
    g.fullName.toLowerCase().includes(query.toLowerCase()) ||
    (g.groupName && g.groupName.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="w-4 h-4 text-wedwise-charcoal/40 absolute left-3 top-2.5" aria-hidden="true" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search guests by name or group..."
          className="pl-9 h-9 text-sm"
        />
      </div>
      <div className="max-h-48 overflow-y-auto border border-wedwise-beige rounded-lg divide-y divide-wedwise-beige/50 bg-white">
        {filtered.length === 0 ? (
          <p className="p-3 text-xs text-wedwise-charcoal/50 text-center">No matching guests.</p>
        ) : (
          filtered.map((guest) => {
            const checked = selectedIds.includes(guest.id);
            return (
              <label
                key={guest.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-wedwise-ivory/60 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(guest.id)}
                  />
                  <span className="font-medium text-wedwise-charcoal truncate">{guest.fullName}</span>
                  {guest.groupName && (
                    <span className="text-xs text-wedwise-charcoal/50 truncate">({guest.groupName})</span>
                  )}
                </div>
                <RsvpBadge status={guest.rsvpStatus} />
              </label>
            );
          })
        )}
      </div>
      <p className="text-xs text-wedwise-charcoal/60">{selectedIds.length} guest(s) selected</p>
    </div>
  );
}

export function PreferencesPage() {
  const [activeWeddingId, setActiveWeddingId] = useState(null);
  const [guests, setGuests] = useState([]);
  const [groups, setGroups] = useState([]);
  const [constraints, setConstraints] = useState([]);
  const [validation, setValidation] = useState({
    summary: { totalHardConstraints: 0, totalSoftPreferences: 0, errorCount: 0, warningCount: 0, infoCount: 0 },
    errors: [],
    warnings: [],
    info: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Group Modal
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [groupForm, setGroupForm] = useState({ name: '', type: 'FAMILY', notes: '', guestIds: [] });
  const [groupSaving, setGroupSaving] = useState(false);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState(null);

  // Rule Modal
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState({ name: '', type: 'MUST_SIT_TOGETHER', notes: '', guestIds: [] });
  const [ruleSaving, setRuleSaving] = useState(false);
  const [deleteRuleTarget, setDeleteRuleTarget] = useState(null);

  const fetchData = useCallback(async () => {
    const savedWeddingId = localStorage.getItem('wedwise_active_wedding');
    if (!savedWeddingId) {
      setActiveWeddingId(null);
      setIsLoading(false);
      return;
    }
    setActiveWeddingId(savedWeddingId);
    try {
      setIsLoading(true);
      const [guestsRes, groupsRes, rulesRes, valRes] = await Promise.all([
        guestApi.list(savedWeddingId, { pageSize: 500 }),
        relationshipGroupApi.list(savedWeddingId),
        seatingConstraintApi.list(savedWeddingId),
        seatingConstraintApi.validate(savedWeddingId),
      ]);
      setGuests(guestsRes.data || []);
      setGroups(groupsRes.data || []);
      setConstraints(rulesRes.data || []);
      setValidation(valRes.data || {
        summary: { totalHardConstraints: 0, totalSoftPreferences: 0, errorCount: 0, warningCount: 0, infoCount: 0 },
        errors: [],
        warnings: [],
        info: [],
      });
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load preferences and constraints');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const handler = () => fetchData();
    window.addEventListener('wedwise:wedding-changed', handler);
    return () => window.removeEventListener('wedwise:wedding-changed', handler);
  }, [fetchData]);

  const openAddGroup = () => {
    setEditingGroup(null);
    setGroupForm({ name: '', type: 'FAMILY', notes: '', guestIds: [] });
    setGroupModalOpen(true);
  };

  const openEditGroup = (group) => {
    setEditingGroup(group);
    setGroupForm({
      name: group.name,
      type: group.type,
      notes: group.notes || '',
      guestIds: group.guests.map((g) => g.id),
    });
    setGroupModalOpen(true);
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    if (!activeWeddingId) return;
    setGroupSaving(true);
    try {
      if (editingGroup) {
        await relationshipGroupApi.update(activeWeddingId, editingGroup.id, groupForm);
      } else {
        await relationshipGroupApi.create(activeWeddingId, groupForm);
      }
      setGroupModalOpen(false);
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to save relationship group');
    } finally {
      setGroupSaving(false);
    }
  };

  const handleDeleteGroup = async (groupId) => {
    try {
      await relationshipGroupApi.delete(activeWeddingId, groupId);
      setDeleteGroupTarget(null);
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to delete relationship group');
    }
  };

  const openAddRule = (defaultType = 'MUST_SIT_TOGETHER') => {
    setEditingRule(null);
    setRuleForm({ name: '', type: defaultType, notes: '', guestIds: [] });
    setRuleModalOpen(true);
  };

  const openEditRule = (rule) => {
    setEditingRule(rule);
    setRuleForm({
      name: rule.name,
      type: rule.type,
      notes: rule.notes || '',
      guestIds: rule.guests.map((g) => g.id),
    });
    setRuleModalOpen(true);
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (!activeWeddingId) return;
    setRuleSaving(true);
    try {
      if (editingRule) {
        await seatingConstraintApi.update(activeWeddingId, editingRule.id, ruleForm);
      } else {
        await seatingConstraintApi.create(activeWeddingId, ruleForm);
      }
      setRuleModalOpen(false);
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to save seating rule');
    } finally {
      setRuleSaving(false);
    }
  };

  const handleDeleteRule = async (constraintId) => {
    try {
      await seatingConstraintApi.delete(activeWeddingId, constraintId);
      setDeleteRuleTarget(null);
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to delete seating rule');
    }
  };

  if (!activeWeddingId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Preferences &amp; Constraints</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Define seating rules and guest preferences</p>
        </div>
        <Card className="border-2 border-dashed border-wedwise-beige/50">
          <CardContent className="p-12 text-center">
            <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Wedding Selected</h3>
            <p className="text-wedwise-charcoal/60 mb-6">
              Select or create a wedding event to manage guest relationships and seating constraints.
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
        <Loader2 className="w-8 h-8 text-wedwise-burgundy animate-spin" aria-label="Loading preferences" />
      </div>
    );
  }

  const { summary } = validation;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Preferences &amp; Constraints</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Define guest relationship groups, hard seating rules, and soft preferences</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={openAddGroup}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Add Group
          </Button>
          <Button onClick={() => openAddRule('MUST_SIT_TOGETHER')}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Add Seating Rule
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

      {/* Constraint Validation Interface */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Constraint Validation Summary</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Badge variant="default">{summary.totalHardConstraints} Hard</Badge>
            <Badge variant="gold">{summary.totalSoftPreferences} Soft</Badge>
            <Badge variant={summary.errorCount > 0 ? 'destructive' : 'secondary'}>
              {summary.errorCount} Errors
            </Badge>
            <Badge variant={summary.warningCount > 0 ? 'warning' : 'secondary'}>
              {summary.warningCount} Warnings
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {validation.errors.length === 0 && validation.warnings.length === 0 && validation.info.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>No constraint conflicts or feasibility warnings detected.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {validation.errors.map((err, idx) => (
                <div key={`err-${idx}`} className="p-3 bg-red-50 border border-red-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-sm">
                    <p className="font-medium text-red-800">ERROR: {err.description}</p>
                    {err.suggestion && <p className="text-xs text-red-700/80 mt-0.5">{err.suggestion}</p>}
                  </div>
                  {err.ruleIds?.[0] && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = constraints.find((c) => c.id === err.ruleIds[0]);
                        if (target) openEditRule(target);
                      }}
                    >
                      Edit Rule
                    </Button>
                  )}
                </div>
              ))}
              {validation.warnings.map((warn, idx) => (
                <div key={`warn-${idx}`} className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-sm">
                    <p className="font-medium text-amber-900">WARNING: {warn.description}</p>
                    {warn.suggestion && <p className="text-xs text-amber-800/80 mt-0.5">{warn.suggestion}</p>}
                  </div>
                  {warn.ruleIds?.[0] && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = constraints.find((c) => c.id === warn.ruleIds[0]);
                        if (target) openEditRule(target);
                      }}
                    >
                      Edit Rule
                    </Button>
                  )}
                </div>
              ))}
              {validation.info.map((inf, idx) => (
                <div key={`info-${idx}`} className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
                  INFO: {inf.description}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section A: Guest Groups */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>A. Guest Relationship Groups</CardTitle>
          <Button size="sm" variant="secondary" onClick={openAddGroup}>
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Add Group
          </Button>
        </CardHeader>
        <CardContent>
          {groups.length === 0 ? (
            <p className="text-sm text-wedwise-charcoal/60 py-6 text-center">
              No relationship groups created yet. Group guests by family, friends, relatives, or colleagues.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groups.map((group) => (
                <div key={group.id} className="p-4 border border-wedwise-beige rounded-xl bg-wedwise-ivory/40 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-wedwise-charcoal">{group.name}</h3>
                        <Badge variant="gold" size="sm">{group.type}</Badge>
                        <Badge variant="secondary" size="sm">{group.guestCount} guests</Badge>
                      </div>
                      {group.notes && <p className="text-xs text-wedwise-charcoal/60 mt-1">{group.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEditGroup(group)} aria-label={`Edit ${group.name}`}>
                        <Edit className="w-4 h-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="sm" className="text-wedwise-burgundy" onClick={() => setDeleteGroupTarget(group)} aria-label={`Delete ${group.name}`}>
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {group.guests.map((g) => (
                      <Badge key={g.id} variant="secondary" size="sm">{g.fullName}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section B: Seating Rules */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>B. Seating Rules (Hard Constraints &amp; Soft Preferences)</CardTitle>
          <Button size="sm" onClick={() => openAddRule('MUST_SIT_TOGETHER')}>
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Add Rule
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {RULE_TYPES.map((rt) => {
              const rulesOfType = constraints.filter((c) => c.type === rt.value);
              const Icon = rt.icon;
              return (
                <div key={rt.value} className="border border-wedwise-beige rounded-xl p-4 space-y-3 bg-white">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-wedwise-burgundy" aria-hidden="true" />
                      <h3 className="font-semibold text-wedwise-charcoal text-sm">{rt.label}</h3>
                    </div>
                    <Badge variant={rt.category === 'HARD' ? 'destructive' : 'gold'} size="sm">
                      {rt.category === 'HARD' ? 'Hard Constraint' : 'Soft Preference'}
                    </Badge>
                  </div>

                  {rulesOfType.length === 0 ? (
                    <p className="text-xs text-wedwise-charcoal/50">No {rt.label.toLowerCase()} rules yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {rulesOfType.map((rule) => (
                        <div key={rule.id} className="p-3 rounded-lg bg-wedwise-ivory/50 border border-wedwise-beige/70 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-sm text-wedwise-charcoal">{rule.name}</span>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="sm" onClick={() => openEditRule(rule)} aria-label={`Edit ${rule.name}`}>
                                <Edit className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                              <Button variant="ghost" size="sm" className="text-wedwise-burgundy" onClick={() => setDeleteRuleTarget(rule)} aria-label={`Delete ${rule.name}`}>
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                          {rule.notes && <p className="text-xs text-wedwise-charcoal/60">{rule.notes}</p>}
                          <div className="flex flex-wrap gap-1">
                            {rule.guests.map((g) => (
                              <Badge key={g.id} variant={g.rsvpStatus === 'DECLINED' ? 'destructive' : 'secondary'} size="sm">
                                {g.fullName}{g.rsvpStatus === 'DECLINED' ? ' (Declined)' : ''}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Section C: Guest Requirements Overview */}
      <Card>
        <CardHeader>
          <CardTitle>C. Guest Requirements Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-wedwise-charcoal/60 mb-4">
            Existing individual guest requirements from guest records (considered by the future optimization engine).
          </p>
          {guests.length === 0 ? (
            <p className="text-sm text-wedwise-charcoal/60 text-center py-6">No guests found for this wedding.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-wedwise-beige text-left text-xs font-semibold text-wedwise-charcoal/60 uppercase">
                    <th className="py-2.5 px-3">Guest</th>
                    <th className="py-2.5 px-3">RSVP</th>
                    <th className="py-2.5 px-3">Group</th>
                    <th className="py-2.5 px-3">Requirements</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-wedwise-beige/50">
                  {guests.map((guest) => (
                    <tr key={guest.id} className="hover:bg-wedwise-ivory/40">
                      <td className="py-2.5 px-3 font-medium text-wedwise-charcoal">{guest.fullName}</td>
                      <td className="py-2.5 px-3"><RsvpBadge status={guest.rsvpStatus} /></td>
                      <td className="py-2.5 px-3 text-wedwise-charcoal/70">{guest.groupName || '-'}</td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1.5">
                          {guest.requiresWheelchairAccess && <Badge variant="secondary" size="sm">Wheelchair Access</Badge>}
                          {guest.requiresAccessibleRoute && <Badge variant="secondary" size="sm">Accessible Route</Badge>}
                          {guest.prefersWarmZone && <Badge variant="gold" size="sm">Warm Zone</Badge>}
                          {!guest.requiresWheelchairAccess && !guest.requiresAccessibleRoute && !guest.prefersWarmZone && (
                            <span className="text-xs text-wedwise-charcoal/40">None</span>
                          )}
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

      {/* Add/Edit Group Modal */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveGroup} className="bg-white rounded-2xl shadow-xl p-6 max-w-lg w-full space-y-4">
            <h3 className="text-xl font-bold text-wedwise-burgundy">
              {editingGroup ? 'Edit Relationship Group' : 'Add Relationship Group'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Group Name</label>
                <Input
                  value={groupForm.name}
                  onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Group Type</label>
                <Select
                  value={groupForm.type}
                  onValueChange={(value) => setGroupForm({ ...groupForm, type: value })}
                >
                  {GROUP_TYPES.map((gt) => (
                    <Select.Item key={gt.value} value={gt.value}>{gt.label}</Select.Item>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Select Guests</label>
              <GuestMultiSelect
                guests={guests}
                selectedIds={groupForm.guestIds}
                onToggle={(id) =>
                  setGroupForm((prev) => ({
                    ...prev,
                    guestIds: prev.guestIds.includes(id)
                      ? prev.guestIds.filter((gid) => gid !== id)
                      : [...prev.guestIds, id],
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Notes (optional)</label>
              <Input
                value={groupForm.notes}
                onChange={(e) => setGroupForm({ ...groupForm, notes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setGroupModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={groupSaving || groupForm.guestIds.length < 1}>
                {groupSaving ? 'Saving...' : 'Save Group'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Add/Edit Rule Modal */}
      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveRule} className="bg-white rounded-2xl shadow-xl p-6 max-w-lg w-full space-y-4">
            <h3 className="text-xl font-bold text-wedwise-burgundy">
              {editingRule ? 'Edit Seating Rule' : 'Add Seating Rule'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Rule Name</label>
                <Input
                  value={ruleForm.name}
                  onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Rule Type</label>
                <Select
                  value={ruleForm.type}
                  onValueChange={(value) => setRuleForm({ ...ruleForm, type: value })}
                >
                  {RULE_TYPES.map((rt) => (
                    <Select.Item key={rt.value} value={rt.value}>
                      {rt.label} ({rt.category === 'HARD' ? 'Hard' : 'Soft'})
                    </Select.Item>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Select Guests (at least 2)</label>
              <GuestMultiSelect
                guests={guests}
                selectedIds={ruleForm.guestIds}
                onToggle={(id) =>
                  setRuleForm((prev) => ({
                    ...prev,
                    guestIds: prev.guestIds.includes(id)
                      ? prev.guestIds.filter((gid) => gid !== id)
                      : [...prev.guestIds, id],
                  }))
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-wedwise-charcoal mb-1">Notes (optional)</label>
              <Input
                value={ruleForm.notes}
                onChange={(e) => setRuleForm({ ...ruleForm, notes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setRuleModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={ruleSaving || ruleForm.guestIds.length < 2}>
                {ruleSaving ? 'Saving...' : 'Save Rule'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {deleteGroupTarget && (
        <ConfirmDialog
          isOpen
          onClose={() => setDeleteGroupTarget(null)}
          onConfirm={() => handleDeleteGroup(deleteGroupTarget.id)}
          title="Delete Relationship Group"
          message={`Are you sure you want to delete "${deleteGroupTarget.name}"?`}
          confirmText="Delete Group"
          variant="destructive"
        />
      )}

      {deleteRuleTarget && (
        <ConfirmDialog
          isOpen
          onClose={() => setDeleteRuleTarget(null)}
          onConfirm={() => handleDeleteRule(deleteRuleTarget.id)}
          title="Delete Seating Rule"
          message={`Are you sure you want to delete "${deleteRuleTarget.name}"?`}
          confirmText="Delete Rule"
          variant="destructive"
        />
      )}
    </div>
  );
}
