import { useState, useEffect, useCallback } from 'react';
import { Menu, User, Bell, ChevronDown, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { weddingApi } from '../../services/api';

export function TopNav({ onMenuClick, title = 'Dashboard' }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [weddingMenuOpen, setWeddingMenuOpen] = useState(false);
  const [weddings, setWeddings] = useState([]);
  const [activeWeddingId, setActiveWeddingId] = useState(null);
  const [isLoadingWeddings, setIsLoadingWeddings] = useState(true);

  const fetchWeddings = useCallback(async () => {
    try {
      const response = await weddingApi.list();
      const weddingList = response.data || [];
      setWeddings(weddingList);
      
      // Validate saved wedding still exists, otherwise select first available
      const savedWeddingId = localStorage.getItem('wedwise_active_wedding');
      if (savedWeddingId && weddingList.some((w) => w.id === savedWeddingId)) {
        setActiveWeddingId(savedWeddingId);
      } else if (weddingList.length > 0) {
        const firstWedding = weddingList[0];
        setActiveWeddingId(firstWedding.id);
        localStorage.setItem('wedwise_active_wedding', firstWedding.id);
      }
    } catch (err) {
      console.error('Failed to load weddings:', err);
    } finally {
      setIsLoadingWeddings(false);
    }
  }, []);

  useEffect(() => {
    fetchWeddings();
  }, [fetchWeddings]);

  const handleWeddingSelect = (weddingId) => {
    setActiveWeddingId(weddingId);
    localStorage.setItem('wedwise_active_wedding', weddingId);
    setWeddingMenuOpen(false);
    // Trigger a custom event so other components can react
    window.dispatchEvent(new CustomEvent('wedwise:wedding-changed', { detail: { weddingId } }));
  };

  const activeWedding = weddings.find((w) => w.id === activeWeddingId);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-wedwise-beige">
      <div className="flex items-center justify-between h-16 px-4 lg:px-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg text-wedwise-charcoal/50 hover:bg-wedwise-beige hover:text-wedwise-charcoal transition-colors"
            aria-label="Open menu"
            aria-expanded="false"
          >
            <Menu className="w-6 h-6" aria-hidden="true" />
          </button>
          
          <div className="hidden sm:block">
            <h1 className="page-title">{title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Wedding Selector */}
          <div className="relative hidden md:block">
            <button
              onClick={() => setWeddingMenuOpen(!weddingMenuOpen)}
              className="flex items-center gap-2 px-4 py-2 bg-wedwise-ivory rounded-lg border border-wedwise-beige hover:border-wedwise-burgundy/50 transition-colors"
              aria-label="Select wedding"
              aria-expanded={weddingMenuOpen}
              aria-haspopup="true"
            >
              <Sparkles className="w-4 h-4 text-wedwise-burgundy" aria-hidden="true" />
              <span className="text-sm font-medium text-wedwise-charcoal/70 truncate max-w-[200px]">
                {isLoadingWeddings ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : activeWedding ? (
                  activeWedding.name
                ) : (
                  'Select Wedding'
                )}
              </span>
              <ChevronDown className={cn('w-4 h-4 text-wedwise-charcoal/50 transition-transform', weddingMenuOpen && 'rotate-180')} aria-hidden="true" />
            </button>

            {weddingMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setWeddingMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg border border-wedwise-beige shadow-elegant py-1 animate-fade-in z-50" role="menu">
                  {weddings.length === 0 ? (
                    <div className="px-4 py-3 text-center text-sm text-wedwise-charcoal/60">
                      No weddings yet. Create one in Settings.
                    </div>
                  ) : (
                    weddings.map((wedding) => (
                      <button
                        key={wedding.id}
                        onClick={() => handleWeddingSelect(wedding.id)}
                        className={cn(
                          'w-full px-4 py-2 text-sm text-left transition-colors',
                          activeWeddingId === wedding.id
                            ? 'bg-wedwise-burgundy/10 text-wedwise-burgundy font-medium'
                            : 'text-wedwise-charcoal/70 hover:bg-wedwise-beige'
                        )}
                        role="menuitem"
                        aria-current={activeWeddingId === wedding.id ? 'true' : 'false'}
                      >
                        <div className="flex items-center justify-between">
                          <span className="truncate">{wedding.name}</span>
                          {activeWeddingId === wedding.id && (
                            <Sparkles className="w-4 h-4 text-wedwise-burgundy flex-shrink-0 ml-2" aria-hidden="true" />
                          )}
                        </div>
                        <div className="text-xs text-wedwise-charcoal/50 mt-0.5">
                          {new Date(wedding.eventDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                      </button>
                    ))
                  )}
                  <hr className="my-1 border-wedwise-beige" />
                  <button
                    onClick={() => {
                      setWeddingMenuOpen(false);
                      // Navigate to settings to create new wedding
                      window.location.href = '/settings';
                    }}
                    className="w-full px-4 py-2 text-sm text-left text-wedwise-burgundy hover:bg-wedwise-beige transition-colors"
                    role="menuitem"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      Create New Wedding
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button className="relative p-2 rounded-lg text-wedwise-charcoal/50 hover:bg-wedwise-beige hover:text-wedwise-charcoal transition-colors" aria-label="Notifications">
            <Bell className="w-5 h-5" aria-hidden="true" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-wedwise-burgundy rounded-full" aria-hidden="true" />
          </button>

          <div className="relative">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-wedwise-beige transition-colors"
              aria-label="User menu"
              aria-expanded={profileOpen}
              aria-haspopup="true"
            >
              <div className="w-8 h-8 rounded-full bg-wedwise-gold/20 flex items-center justify-center">
                <User className="w-5 h-5 text-wedwise-gold-dark" aria-hidden="true" />
              </div>
              <span className="hidden md:block text-sm font-medium text-wedwise-charcoal">Sarah Chen</span>
              <ChevronDown className="w-4 h-4 text-wedwise-charcoal/50 hidden md:block" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg border border-wedwise-beige shadow-elegant py-1 animate-fade-in" role="menu">
                <div className="px-4 py-3 border-b border-wedwise-beige">
                  <p className="text-sm font-medium text-wedwise-charcoal">Sarah Chen</p>
                  <p className="text-xs text-wedwise-charcoal/50">sarah@wedwise.com</p>
                </div>
                <a href="#" className="block px-4 py-2 text-sm text-wedwise-charcoal/70 hover:bg-wedwise-beige" role="menuitem">Profile</a>
                <a href="#" className="block px-4 py-2 text-sm text-wedwise-charcoal/70 hover:bg-wedwise-beige" role="menuitem">Settings</a>
                <hr className="my-1 border-wedwise-beige" />
                <button className="w-full text-left px-4 py-2 text-sm text-wedwise-burgundy hover:bg-wedwise-beige" role="menuitem">Sign out</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}