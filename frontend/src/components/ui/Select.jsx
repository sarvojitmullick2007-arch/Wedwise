import { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export const Select = forwardRef(({ className, value, onValueChange, children, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-lg border border-wedwise-beige bg-white px-3 py-2 text-sm shadow-sm focus:border-wedwise-burgundy focus:ring-1 focus:ring-wedwise-burgundy disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
      value={value || ''}
      onChange={(e) => onValueChange(e.target.value)}
      {...props}
    >
      {children}
    </select>
  );
});

Select.displayName = 'Select';

export const SelectItem = ({ value, children, ...props }) => {
  return (
    <option value={value} {...props}>
      {children}
    </option>
  );
};

SelectItem.displayName = 'Select.Item';

Select.Item = SelectItem;
