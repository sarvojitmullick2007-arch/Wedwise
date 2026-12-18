import { cn } from '../../utils/cn';

const variantStyles = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  CONFIRMED: 'bg-green-100 text-green-800',
  DECLINED: 'bg-red-100 text-red-800',
  default: 'bg-wedwise-beige text-wedwise-charcoal',
};

export function RsvpBadge({ status }) {
  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium', variantStyles[status] || variantStyles.default)}>
      {status}
    </span>
  );
}