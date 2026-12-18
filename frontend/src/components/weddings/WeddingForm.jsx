import { useState, useEffect } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { cn } from '../../utils/cn';

const initialFormData = {
  name: '',
  eventDate: '',
  venueName: '',
  venueLocation: '',
};

export function WeddingForm({ onClose, onSubmit, initialData, isLoading = false, title = 'Create Wedding' }) {
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        eventDate: initialData.eventDate ? initialData.eventDate.split('T')[0] : '',
        venueName: initialData.venueName || '',
        venueLocation: initialData.venueLocation || '',
      });
    }
  }, [initialData]);

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Wedding name is required';
    if (!formData.eventDate) newErrors.eventDate = 'Event date is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit(formData);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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
              <Input
                id="name"
                name="name"
                label="Wedding Name *"
                placeholder="e.g., Smith & Johnson Wedding"
                value={formData.name}
                onChange={handleChange}
                error={errors.name}
                required
                autoFocus
              />

              <Input
                id="eventDate"
                name="eventDate"
                label="Event Date *"
                type="date"
                value={formData.eventDate}
                onChange={handleChange}
                error={errors.eventDate}
                required
              />

              <Input
                id="venueName"
                name="venueName"
                label="Venue Name"
                placeholder="e.g., The Grand Ballroom"
                value={formData.venueName}
                onChange={handleChange}
              />

              <Input
                id="venueLocation"
                name="venueLocation"
                label="Venue Location"
                placeholder="e.g., 123 Main St, City, State"
                value={formData.venueLocation}
                onChange={handleChange}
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
                      {initialData ? 'Update Wedding' : 'Create Wedding'}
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