import { useState, useEffect } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { cn } from '../../utils/cn';

const initialFormData = {
  fullName: '',
  email: '',
  phone: '',
  groupName: '',
  rsvpStatus: 'PENDING',
  requiresWheelchairAccess: false,
  requiresAccessibleRoute: false,
  prefersWarmZone: false,
  notes: '',
};

const RSVP_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'DECLINED', label: 'Declined' },
];

export function GuestForm({ onClose, onSubmit, initialData, isLoading = false, title = 'Add Guest' }) {
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        fullName: initialData.fullName || '',
        email: initialData.email || '',
        phone: initialData.phone || '',
        groupName: initialData.groupName || '',
        rsvpStatus: initialData.rsvpStatus || 'PENDING',
        requiresWheelchairAccess: initialData.requiresWheelchairAccess || false,
        requiresAccessibleRoute: initialData.requiresAccessibleRoute || false,
        prefersWarmZone: initialData.prefersWarmZone || false,
        notes: initialData.notes || '',
      });
    }
  }, [initialData]);

  const validate = () => {
    const newErrors = {};
    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({ ...formData, email: formData.email.trim() || null });
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-elegant animate-slide-up max-h-[90vh] overflow-y-auto">
        <Card className="border-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between p-6 border-b border-wedwise-beige">
            <CardTitle className="text-2xl font-display text-wedwise-burgundy">{title}</CardTitle>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-wedwise-charcoal/50 hover:bg-wedwise-beige hover:text-wedwise-charcoal transition-colors"
              aria-label="Close form"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="fullName"
                  name="fullName"
                  label="Full Name *"
                  placeholder="John Doe"
                  value={formData.fullName}
                  onChange={handleChange}
                  error={errors.fullName}
                  required
                  autoFocus
                />

                <Input
                  id="email"
                  name="email"
                  label="Email"
                  type="email"
                  placeholder="john@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  error={errors.email}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="phone"
                  name="phone"
                  label="Phone"
                  placeholder="+1 (555) 123-4567"
                  value={formData.phone}
                  onChange={handleChange}
                />

                <Input
                  id="groupName"
                  name="groupName"
                  label="Group / Family"
                  placeholder="Bride's Family"
                  value={formData.groupName}
                  onChange={handleChange}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-wedwise-charcoal mb-1">RSVP Status *</label>
                <select
                  id="rsvpStatus"
                  name="rsvpStatus"
                  value={formData.rsvpStatus}
                  onChange={handleChange}
                  className="input-field w-full"
                  required
                >
                  {RSVP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {errors.rsvpStatus && <p className="mt-1 text-sm text-wedwise-burgundy">{errors.rsvpStatus}</p>}
              </div>

              <div className="border-t border-wedwise-beige pt-4">
                <h4 className="font-medium text-wedwise-charcoal mb-3">Accessibility & Preferences</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="requiresWheelchairAccess"
                      checked={formData.requiresWheelchairAccess}
                      onChange={handleChange}
                      className="w-4 h-4 rounded border-wedwise-beige text-wedwise-burgundy focus:ring-wedwise-burgundy"
                    />
                    <span className="text-sm text-wedwise-charcoal/70">Requires Wheelchair Access</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="requiresAccessibleRoute"
                      checked={formData.requiresAccessibleRoute}
                      onChange={handleChange}
                      className="w-4 h-4 rounded border-wedwise-beige text-wedwise-burgundy focus:ring-wedwise-burgundy"
                    />
                    <span className="text-sm text-wedwise-charcoal/70">Requires Accessible Route</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="prefersWarmZone"
                      checked={formData.prefersWarmZone}
                      onChange={handleChange}
                      className="w-4 h-4 rounded border-wedwise-beige text-wedwise-burgundy focus:ring-wedwise-burgundy"
                    />
                    <span className="text-sm text-wedwise-charcoal/70">Prefers Warm Zone</span>
                  </label>
                </div>
              </div>

              <Input
                id="notes"
                name="notes"
                label="Additional Notes"
                placeholder="Any special requirements, dietary restrictions, etc."
                value={formData.notes}
                onChange={handleChange}
                multiline
                rows={3}
              />

              <div className="flex justify-end gap-3 pt-4 border-t border-wedwise-beige">
                <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" aria-hidden="true" />
                      {initialData ? 'Update Guest' : 'Add Guest'}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}