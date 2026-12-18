import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Table,
  CheckCircle2,
  Calendar,
  Plus,
  ArrowRight,
  Sparkles,
  LayoutDashboard,
  MapPin,
  SlidersHorizontal,
  BarChart3,
  Loader2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { cn } from '../utils/cn';
import { dashboardApi } from '../services/api';

const workflowSteps = [
  {
    number: '01',
    title: 'Create Your Wedding',
    description: 'Set up your wedding details including date, venue, and basic information.',
    icon: Sparkles,
    href: '/settings',
  },
  {
    number: '02',
    title: 'Add Guests',
    description: 'Import or manually add your guest list with groups, dietary needs, and preferences.',
    icon: Users,
    href: '/guests',
  },
  {
    number: '03',
    title: 'Design Floor Plan',
    description: 'Create tables, define zones, and set capacities for your venue layout.',
    icon: MapPin,
    href: '/venue',
  },
  {
    number: '04',
    title: 'Set Preferences',
    description: 'Define seating constraints, relationships, and accessibility requirements.',
    icon: SlidersHorizontal,
    href: '/preferences',
  },
  {
    number: '05',
    title: 'Generate Seating Plan',
    description: 'Let our optimization engine create the perfect seating arrangement.',
    icon: Table,
    href: '/seating',
  },
  {
    number: '06',
    title: 'Review & Export',
    description: 'Review the plan, make adjustments, and export for your venue coordinator.',
    icon: BarChart3,
    href: '/reports',
  },
];

const getStatConfig = (stats) => [
  {
    name: 'Total Guests',
    value: stats.totalGuests.toString(),
    icon: Users,
    color: 'bg-wedwise-burgundy/10 text-wedwise-burgundy',
    iconColor: 'text-wedwise-burgundy',
    subtext: `${stats.confirmedGuests} confirmed`,
  },
  {
    name: 'Total Tables',
    value: stats.totalTables.toString(),
    icon: Table,
    color: 'bg-wedwise-gold/10 text-wedwise-gold-dark',
    iconColor: 'text-wedwise-gold-dark',
    subtext: `${stats.totalCapacity} total seats`,
  },
  {
    name: 'Guests Seated',
    value: stats.seatedGuests.toString(),
    icon: CheckCircle2,
    color: 'bg-green-100 text-green-700',
    iconColor: 'text-green-700',
    subtext: `${stats.remainingCapacity} seats available`,
  },
  {
    name: 'RSVP Response Rate',
    value: `${stats.rsvpResponseRate}%`,
    icon: Calendar,
    color: 'bg-blue-100 text-blue-700',
    iconColor: 'text-blue-700',
    subtext: `${stats.pendingGuests} pending, ${stats.declinedGuests} declined`,
  },
];

export function Dashboard() {
  const [stats, setStats] = useState(null);
  const [activeWeddingId, setActiveWeddingId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    const savedWeddingId = localStorage.getItem('wedwise_active_wedding');
    if (!savedWeddingId) {
      setStats(null);
      setActiveWeddingId(null);
      setIsLoading(false);
      return;
    }

    if (savedWeddingId !== activeWeddingId) {
      setActiveWeddingId(savedWeddingId);
    }

    try {
      setIsLoading(true);
      const response = await dashboardApi.getStats(savedWeddingId);
      setStats(response.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard stats');
      setStats(null);
    } finally {
      setIsLoading(false);
    }
  }, [activeWeddingId]);

  useEffect(() => {
    fetchStats();
    
    const handleWeddingChange = () => {
      fetchStats();
    };
    
    window.addEventListener('wedwise:wedding-changed', handleWeddingChange);
    return () => window.removeEventListener('wedwise:wedding-changed', handleWeddingChange);
  }, [fetchStats]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 border-4 border-wedwise-burgundy border-t-transparent rounded-full animate-spin" aria-label="Loading dashboard" />
        </div>
      </div>
    );
  }

  if (!activeWeddingId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Dashboard</h1>
            <p className="text-wedwise-charcoal/60 mt-1">Welcome back! Here's an overview of your wedding seating plan.</p>
          </div>
          <div className="flex gap-3">
            <Button variant="secondary" asChild>
              <Link to="/guests">
                <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
                Add Guests
              </Link>
            </Button>
            <Button asChild>
              <Link to="/settings">
                <Sparkles className="w-4 h-4 mr-2" aria-hidden="true" />
                New Wedding
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 animate-slide-up" style={{ animationDelay: '100ms' }}>
            <CardHeader>
              <CardTitle>Getting Started with WedWise</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center py-8">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-wedwise-burgundy/10 flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-wedwise-burgundy" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Wedding Selected</h3>
                <p className="text-wedwise-charcoal/60 max-w-md mx-auto">
                  Select or create a wedding event to view dashboard statistics and manage your seating plan.
                </p>
                <Button asChild className="mt-6">
                  <Link to="/settings">
                    <Sparkles className="w-4 h-4 mr-2" aria-hidden="true" />
                    Create Your First Wedding
                  </Link>
                </Button>
              </div>

              <div className="border-t border-wedwise-beige pt-6">
                <h4 className="font-semibold text-wedwise-charcoal mb-4">How WedWise Works</h4>
                <div className="space-y-4">
                  {workflowSteps.map((step, index) => (
                    <div key={step.title} className="flex gap-4">
                      <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-wedwise-burgundy/10 flex items-center justify-center">
                        <span className="text-sm font-bold text-wedwise-burgundy">{step.number}</span>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <step.icon className="w-5 h-5 text-wedwise-charcoal/40" aria-hidden="true" />
                          <Link to={step.href} className="font-medium text-wedwise-charcoal hover:text-wedwise-burgundy transition-colors">
                            {step.title}
                          </Link>
                        </div>
                        <p className="text-sm text-wedwise-charcoal/60 ml-7 mt-1">{step.description}</p>
                      </div>
                      <Button variant="ghost" size="sm" asChild>
                        <Link to={step.href}>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          <span className="sr-only">Go to {step.title}</span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="animate-slide-up" style={{ animationDelay: '200ms' }}>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-10">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-wedwise-beige flex items-center justify-center">
                  <LayoutDashboard className="w-6 h-6 text-wedwise-charcoal/40" aria-hidden="true" />
                </div>
                <h3 className="font-medium text-wedwise-charcoal mb-1">No Activity Yet</h3>
                <p className="text-sm text-wedwise-charcoal/50">
                  Your recent activity will appear here once you start managing your wedding.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="animate-slide-up" style={{ animationDelay: '300ms' }}>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                <Link to="/guests">
                  <Users className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                  <span className="font-medium text-wedwise-charcoal">Manage Guests</span>
                  <span className="text-xs text-wedwise-charcoal/50">Add, import, organize</span>
                </Link>
              </Button>
              <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                <Link to="/venue">
                  <MapPin className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                  <span className="font-medium text-wedwise-charcoal">Design Venue</span>
                  <span className="text-xs text-wedwise-charcoal/50">Tables, zones, layout</span>
                </Link>
              </Button>
              <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                <Link to="/preferences">
                  <SlidersHorizontal className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                  <span className="font-medium text-wedwise-charcoal">Set Preferences</span>
                  <span className="text-xs text-wedwise-charcoal/50">Constraints & rules</span>
                </Link>
              </Button>
              <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
                <Link to="/seating">
                  <Table className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                  <span className="font-medium text-wedwise-charcoal">Seating Plan</span>
                  <span className="text-xs text-wedwise-charcoal/50">Optimize & visualize</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <Card className="border-wedwise-burgundy/50 bg-wedwise-burgundy/5">
          <CardContent className="p-6 flex items-center gap-4">
            <span className="w-6 h-6 text-wedwise-burgundy flex-shrink-0">⚠</span>
            <div>
              <p className="font-medium text-wedwise-burgundy">Error loading dashboard</p>
              <p className="text-sm text-wedwise-burgundy/80">{error}</p>
            </div>
            <Button variant="secondary" onClick={fetchStats} className="ml-auto">
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statConfig = stats ? getStatConfig(stats) : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Dashboard</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Welcome back! Here's an overview of your wedding seating plan.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" asChild>
            <Link to="/guests">
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
              Add Guests
            </Link>
          </Button>
          <Button asChild>
            <Link to="/settings">
              <Sparkles className="w-4 h-4 mr-2" aria-hidden="true" />
              New Wedding
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" role="list" aria-label="Dashboard statistics">
        {statConfig.map((stat) => (
          <Card key={stat.name} className="animate-slide-up">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-wedwise-charcoal/60">{stat.name}</p>
                  <p className="text-3xl font-bold text-wedwise-charcoal mt-1">{stat.value}</p>
                  {stat.subtext && (
                    <p className="text-xs text-wedwise-charcoal/50 mt-1">{stat.subtext}</p>
                  )}
                </div>
                <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', stat.color)}>
                  <stat.icon className={cn('w-6 h-6', stat.iconColor)} aria-hidden="true" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 animate-slide-up" style={{ animationDelay: '100ms' }}>
          <CardHeader>
            <CardTitle>Getting Started with WedWise</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="border-t border-wedwise-beige pt-6">
              <h4 className="font-semibold text-wedwise-charcoal mb-4">How WedWise Works</h4>
              <div className="space-y-4">
                {workflowSteps.map((step, index) => (
                  <div key={step.title} className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-wedwise-burgundy/10 flex items-center justify-center">
                      <span className="text-sm font-bold text-wedwise-burgundy">{step.number}</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <step.icon className="w-5 h-5 text-wedwise-charcoal/40" aria-hidden="true" />
                        <Link to={step.href} className="font-medium text-wedwise-charcoal hover:text-wedwise-burgundy transition-colors">
                          {step.title}
                        </Link>
                      </div>
                      <p className="text-sm text-wedwise-charcoal/60 ml-7 mt-1">{step.description}</p>
                    </div>
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={step.href}>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        <span className="sr-only">Go to {step.title}</span>
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-slide-up" style={{ animationDelay: '200ms' }}>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-10">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-wedwise-beige flex items-center justify-center">
                <LayoutDashboard className="w-6 h-6 text-wedwise-charcoal/40" aria-hidden="true" />
              </div>
              <h3 className="font-medium text-wedwise-charcoal mb-1">No Activity Yet</h3>
              <p className="text-sm text-wedwise-charcoal/50">
                Your recent activity will appear here once you start managing your wedding.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="animate-slide-up" style={{ animationDelay: '300ms' }}>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
              <Link to="/guests">
                <Users className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                <span className="font-medium text-wedwise-charcoal">Manage Guests</span>
                <span className="text-xs text-wedwise-charcoal/50">Add, import, organize</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
              <Link to="/venue">
                <MapPin className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                <span className="font-medium text-wedwise-charcoal">Design Venue</span>
                <span className="text-xs text-wedwise-charcoal/50">Tables, zones, layout</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
              <Link to="/preferences">
                <SlidersHorizontal className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                <span className="font-medium text-wedwise-charcoal">Set Preferences</span>
                <span className="text-xs text-wedwise-charcoal/50">Constraints & rules</span>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-24 flex flex-col items-center justify-center gap-2 text-left">
              <Link to="/seating">
                <Table className="w-8 h-8 text-wedwise-charcoal/40" aria-hidden="true" />
                <span className="font-medium text-wedwise-charcoal">Seating Plan</span>
                <span className="text-xs text-wedwise-charcoal/50">Optimize & visualize</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}