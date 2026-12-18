import { SlidersHorizontal, Users, Heart, UserMinus, Shield, AlertTriangle, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const constraintTypes = [
  { name: 'Must Sit Together', icon: Users, color: 'bg-green-100 text-green-700', count: 0, description: 'Guests who must be at the same table' },
  { name: 'Must Not Sit Together', icon: UserMinus, color: 'bg-red-100 text-red-700', count: 0, description: 'Guests who must be separated' },
  { name: 'Accessibility Needs', icon: Shield, color: 'bg-blue-100 text-blue-700', count: 0, description: 'Wheelchair access, proximity to entrance, etc.' },
  { name: 'Table Preferences', icon: Heart, color: 'bg-purple-100 text-purple-700', count: 0, description: 'Preferred table zones or specific tables' },
];

export function PreferencesPage() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Preferences &amp; Constraints</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Define seating rules and guest preferences</p>
        </div>
        <Button>
          <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
          Add Constraint
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {constraintTypes.map((type) => (
          <Card key={type.name} className="hover:shadow-elegant">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0', type.color)}>
                  <type.icon className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-wedwise-charcoal">{type.name}</h3>
                  <p className="text-sm text-wedwise-charcoal/60 mt-1">{type.description}</p>
                  <div className="mt-4 flex items-center gap-3">
                    <Badge variant="gold">{type.count} rules</Badge>
                    <Button variant="ghost" size="sm">Manage</Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Active Constraints</CardTitle>
          <Badge variant="default">0 total</Badge>
        </CardHeader>
        <CardContent>
          <div className="text-center py-10">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-wedwise-beige flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-wedwise-charcoal/40" aria-hidden="true" />
            </div>
            <h3 className="font-medium text-wedwise-charcoal mb-1">No Constraints Defined</h3>
            <p className="text-wedwise-charcoal/60 text-sm mb-6">
              Add seating constraints to guide the optimization engine. Constraints help ensure guests are seated according to your requirements.
            </p>
            <Button>
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
              Create First Constraint
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-wedwise-charcoal/70">
          <p>The following preference and constraint features will be implemented in future phases:</p>
          <ul className="list-disc list-inside space-y-2 ml-4">
            <li>Visual constraint builder with drag-and-drop</li>
            <li>Must-sit-together groups (families, couples, friend groups)</li>
            <li>Must-not-sit-together conflicts (divorced couples, feuding relatives)</li>
            <li>Accessibility requirements (wheelchair, hearing, vision, mobility)</li>
            <li>Table zone preferences (near dance floor, quiet area, near bar)</li>
            <li>Priority weights for soft constraints</li>
            <li>Constraint conflict detection and resolution</li>
            <li>Guest preference survey integration</li>
            <li>Dietary restriction proximity seating</li>
            <li>Age-based seating suggestions</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}