import { useState, useEffect } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { cn } from '../../utils/cn';

const initialFormData = {
  name: '',
  capacity: 10,
  zone: '',
};

export function TableForm({ onClose, onSubmit, initialData, isLoading = false, title = 'Add Table' }) {
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        capacity: initialData.capacity || 10,
        zone: initialData.zone || '',
      });
    }
  }, [initialData]);

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Table name is required';
    if (formData.capacity < 1) newErrors.capacity = 'Capacity must be at least 1';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit(formData);
  };

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'number' ? parseInt(value, 10) || 0 : value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-elegant animate-slide-up max-h-[90vh] overflow-y-auto">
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
              <Input
                id="name"
                name="name"
                label="Table Name *"
                placeholder="e.g., Table 1, VIP Table, A1"
                value={formData.name}
                onChange={handleChange}
                error={errors.name}
                required
                autoFocus
              />

              <Input
                id="capacity"
                name="capacity"
                label="Seating Capacity *"
                type="number"
                min="1"
                max="50"
                value={formData.capacity}
                onChange={handleChange}
                error={errors.capacity}
                required
              />

              <Input
                id="zone"
                name="zone"
                label="Zone"
                placeholder="e.g., Warm Zone, Indoor, Outdoor, Standard"
                value={formData.zone}
                onChange={handleChange}
                hint="Optional: Define seating area (Warm Zone, Indoor, Outdoor, etc.)"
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
                      {initialData ? 'Update Table' : 'Add Table'}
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