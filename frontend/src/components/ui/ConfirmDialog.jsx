import { X, AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  variant = 'destructive',
  isLoading = false,
  disabled = false,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-elegant animate-slide-up">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-wedwise-burgundy/10 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-wedwise-burgundy" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-wedwise-charcoal">{title}</h3>
          </div>
          <p className="text-wedwise-charcoal/70 mb-6">{message}</p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button variant={variant} onClick={onConfirm} disabled={isLoading || disabled}>
              {isLoading ? 'Deleting...' : confirmText}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}