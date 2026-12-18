import { Link } from 'react-router-dom';
import { Table, Zap, Shuffle, Eye, Download, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export function SeatingPage() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Seating Plan</h1>
          <p className="text-wedwise-charcoal/60 mt-1">Optimize and visualize seating arrangements</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary">
            <Download className="w-4 h-4 mr-2" aria-hidden="true" />
            Export Plan
          </Button>
          <Button variant="secondary">
            <RefreshCw className="w-4 h-4 mr-2" aria-hidden="true" />
            Regenerate
          </Button>
          <Button>
            <Zap className="w-4 h-4 mr-2" aria-hidden="true" />
            Auto-Optimize
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Seating Visualization</CardTitle>
            <div className="flex gap-2">
              <Badge variant="gold">Draft</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="aspect-[4/3] bg-wedwise-ivory/50 rounded-lg border-2 border-dashed border-wedwise-beige/50 flex flex-col items-center justify-center">
              <div className="text-center">
                <Table className="w-16 h-16 mx-auto mb-4 text-wedwise-charcoal/20" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-wedwise-charcoal mb-2">No Seating Plan Generated</h3>
                <p className="text-wedwise-charcoal/60 mb-6 max-w-md mx-auto">
                  Once you have guests, tables, and preferences configured, use the optimization engine to generate an optimal seating arrangement.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button variant="secondary" disabled>
                    <Shuffle className="w-4 h-4 mr-2" aria-hidden="true" />
                    Run Optimization
                  </Button>
                  <Button variant="outline" disabled>
                    <Eye className="w-4 h-4 mr-2" aria-hidden="true" />
                    Preview
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Optimization Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center py-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-wedwise-beige flex items-center justify-center">
                <Zap className="w-6 h-6 text-wedwise-charcoal/40" aria-hidden="true" />
              </div>
              <p className="text-wedwise-charcoal/60 text-sm">Ready to optimize</p>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Guests to seat</span>
                <span className="font-medium">0</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Available seats</span>
                <span className="font-medium">0</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Constraints defined</span>
                <span className="font-medium">0</span>
              </div>
              <div className="flex justify-between text-wedwise-charcoal/70">
                <span>Optimization engine</span>
                <span className="font-medium text-wedwise-charcoal">Google OR-Tools (Python)</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-wedwise-charcoal/70">
          <p>The following seating plan features will be implemented in future phases:</p>
          <ul className="list-disc list-inside space-y-2 ml-4">
            <li>Google OR-Tools optimization engine (Python microservice)</li>
            <li>Hard constraints (must sit together, must not sit together)</li>
            <li>Soft constraints (preferences with weights)</li>
            <li>Accessibility-aware seating</li>
            <li>Family/group clustering algorithms</li>
            <li>Table balancing (gender, age, interests)</li>
            <li>Interactive manual adjustment with drag-and-drop</li>
            <li>Conflict detection and explanation</li>
            <li>Last-minute RSVP change handling with re-optimization</li>
            <li>Multiple optimization scenarios comparison</li>
            <li>Export seating chart for venue coordinator</li>
            <li>Print-ready place cards and table charts</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}