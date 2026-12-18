import { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export const Input = forwardRef(({ className, type = 'text', label, error, hint, id, ...props }, ref) => {
  const inputId = id || `input-${Math.random().toString(36).slice(2, 9)}`;
  
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-wedwise-charcoal/80 mb-1.5">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        type={type}
        className={cn(
          'w-full px-4 py-2.5 text-sm text-wedwise-charcoal bg-white border rounded-lg placeholder:text-wedwise-charcoal/40 focus:outline-none focus:ring-2 focus:ring-offset-0 transition-all duration-200',
          error
            ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
            : 'border-wedwise-beige/50 focus:ring-wedwise-burgundy focus:border-transparent',
          className
        )}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-wedwise-charcoal/50">
          {hint}
        </p>
      )}
    </div>
  );
});

Input.displayName = 'Input';