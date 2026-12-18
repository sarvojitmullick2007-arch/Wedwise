import { cn } from '../../utils/cn';

export function Badge({ className, variant = 'default', children, ...props }) {
  const variants = {
    default: 'bg-wedwise-beige text-wedwise-charcoal/80 border border-wedwise-beige',
    primary: 'bg-wedwise-burgundy/10 text-wedwise-burgundy border border-wedwise-burgundy/20',
    success: 'bg-green-100 text-green-800 border border-green-200',
    warning: 'bg-amber-100 text-amber-800 border border-amber-200',
    danger: 'bg-red-100 text-red-800 border border-red-200',
    gold: 'bg-wedwise-gold/10 text-wedwise-gold-dark border border-wedwise-gold/20',
  };
  
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}