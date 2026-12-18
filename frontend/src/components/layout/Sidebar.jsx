import { useState } from 'react';
import { Link, useLocation, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  MapPin,
  Table,
  SlidersHorizontal,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { cn } from '../../utils/cn';

const navigation = [
  { name: 'Overview', href: '/', icon: LayoutDashboard },
  { name: 'Guests', href: '/guests', icon: Users },
  { name: 'Venue & Floor Plan', href: '/venue', icon: MapPin },
  { name: 'Seating Plan', href: '/seating', icon: Table },
  { name: 'Preferences', href: '/preferences', icon: SlidersHorizontal },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar({ isOpen, onClose }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const toggleCollapse = () => {
    setCollapsed(!collapsed);
  };

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 transition-opacity lg:hidden',
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      
      <aside
        className={cn(
          'fixed lg:static z-50 flex flex-col flex-shrink-0 h-screen lg:h-auto bg-white border-r border-wedwise-beige transition-all duration-300 ease-in-out',
          collapsed ? 'w-20' : 'w-72',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
        aria-label="Main navigation"
      >
        <div className="flex flex-col h-full">
          <div className={cn('flex items-center justify-between h-16 px-4 border-b border-wedwise-beige', collapsed && 'justify-center')}>
            <Link to="/" className={cn('flex items-center gap-3', collapsed && 'justify-center')} aria-label="WedWise Home">
              <div className="w-9 h-9 rounded-lg bg-wedwise-burgundy flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              {!collapsed && (
                <span className="font-display font-bold text-xl text-wedwise-burgundy">WedWise</span>
              )}
            </Link>
            {!collapsed && (
              <button
                onClick={toggleCollapse}
                className="p-1.5 rounded-lg text-wedwise-charcoal/50 hover:bg-wedwise-beige hover:text-wedwise-charcoal transition-colors"
                aria-label="Collapse sidebar"
                aria-expanded={!collapsed}
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>

          <nav className="flex-1 py-4 px-3 overflow-y-auto" aria-label="Main navigation">
            <ul className="space-y-1" role="list">
              {navigation.map((item) => {
                const isActive = location.pathname === item.href || 
                  (item.href !== '/' && location.pathname.startsWith(item.href));
                return (
                  <li key={item.name}>
                    <NavLink
                      to={item.href}
                      onClick={onClose}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                        collapsed ? 'justify-center' : 'justify-start',
                        isActive
                          ? 'bg-wedwise-burgundy/10 text-wedwise-burgundy'
                          : 'text-wedwise-charcoal/70 hover:bg-wedwise-beige hover:text-wedwise-charcoal'
                      )}
                      aria-current={isActive ? 'page' : undefined}
                      title={collapsed ? item.name : undefined}
                    >
                      <item.icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-wedwise-burgundy')} aria-hidden="true" />
                      {!collapsed && <span>{item.name}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className={cn('p-4 border-t border-wedwise-beige', collapsed && 'hidden')}>
            <div className="text-xs text-wedwise-charcoal/50 text-center">
              WedWise v1.0.0
            </div>
          </div>
        </div>
        
        {collapsed && (
          <button
            onClick={toggleCollapse}
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 p-1.5 rounded-lg bg-white border border-wedwise-beige shadow-elegant lg:hidden"
            aria-label="Expand sidebar"
            aria-expanded={false}
          >
            <ChevronRight className="w-5 h-5 text-wedwise-charcoal/50" aria-hidden="true" />
          </button>
        )}
      </aside>
    </>
  );
}