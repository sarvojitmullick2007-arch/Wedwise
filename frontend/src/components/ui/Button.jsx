import { forwardRef } from 'react';
import { cn } from '../../utils/cn';

export const Button = forwardRef(({ className, variant = 'primary', size = 'default', disabled, children, ...props }, ref) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  
  const variants = {
    primary: 'bg-wedwise-burgundy text-white hover:bg-wedwise-burgundy-light focus:ring-wedwise-burgundy',
    secondary: 'bg-wedwise-gold/10 text-wedwise-burgundy border border-wedwise-gold/30 hover:bg-wedwise-gold/20 focus:ring-wedwise-gold',
    ghost: 'text-wedwise-charcoal/70 hover:bg-wedwise-beige focus:ring-wedwise-burgundy',
    outline: 'border border-wedwise-beige/50 bg-white text-wedwise-charcoal hover:bg-wedwise-ivory focus:ring-wedwise-burgundy',
    destructive: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  };
  
  const sizes = {
    default: 'px-5 py-2.5 text-sm',
    sm: 'px-3 py-1.5 text-xs',
    lg: 'px-6 py-3 text-base',
    icon: 'p-2.5',
  };
  
  return (
    <button
      ref={ref}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
});

Button.displayName = 'Button';