import { BarChart3, Download, FileText, Printer, Users, Table, CheckCircle2, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export function ReportsPage() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-wedwise-burgundy">Reports</h1>
          <p className="text-wedwise-charcoal/60 mt-1">View and export seating reports</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary">
            <FileText className="w-4 h-4 mr-2" aria-hidden="true" />
            Generate Report
          </Button>
          <Button variant="secondary">
            <Printer className="w-4 h-4 mr-2" aria-hidden="true" />
            Print All
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-wedwise-charcoal/60">Seating Charts</p>
                <p className="text-3xl font-bold text-wedwise-charcoal mt-1">0</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <FileText className="w-6 h-6 text-blue-700" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-wedwise-charcoal/60">Place Cards</p>
                <p className="text-3xl font-bold text-wedwise-charcoal mt-1">0</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-green-700" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-wedwise-charcoal/60">Table Lists</p>
                <p className="text-3xl font-bold text-wedwise-charcoal mt-1">0</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                <Table className="w-6 h-6 text-purple-700" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-wedwise-charcoal/60">Conflicts</p>
                <p className="text-3xl font-bold text-wedwise-charcoal mt-1">0</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-700" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Available Reports</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { name: 'Master Seating Chart', desc: 'Complete venue layout with all table assignments', icon: BarChart3, color: 'text-wedwise-burgundy' },
              { name: 'Individual Place Cards', desc: 'Printable cards for each guest with table number', icon: FileText, color: 'text-green-700' },
              { name: 'Table Assignment Lists', desc: 'Organized by table with guest names and details', icon: Table, color: 'text-purple-700' },
              { name: 'Guest Directory', desc: 'Complete guest list with RSVP status and assignments', icon: Users, color: 'text-blue-700' },
              { name: 'Conflict Analysis', desc: 'Detailed constraint violations and recommendations', icon: AlertCircle, color: 'text-red-700' },
              { name: 'Optimization Summary', desc: 'Algorithm performance and seating quality metrics', icon: BarChart3, color: 'text-wedwise-gold-dark' },
            ].map((report) => (
              <Button key={report.name} variant="outline" className="h-28 flex flex-col items-start justify-center gap-3 text-left">
                <div className="w-10 h-10 rounded-lg bg-wedwise-ivory flex items-center justify-center">
                  <report.icon className={cn('w-5 h-5', report.color)} aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-wedwise-charcoal">{report.name}</p>
                  <p className="text-xs text-wedwise-charcoal/50">{report.desc}</p>
                </div>
                <Download className="w-4 h-4 text-wedwise-charcoal/40 ml-auto" aria-hidden="true" />
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-wedwise-charcoal/70">
          <p>The following reporting features will be implemented in future phases:</p>
          <ul className="list-disc list-inside space-y-2 ml-4">
            <li>PDF export for all report types</li>
            <li>Customizable report templates</li>
            <li>Print-ready place cards with design options</li>
            <li>CSV export for vendor coordination</li>
            <li>Real-time report preview</li>
            <li>Automated report generation on optimization</li>
            <li>Email delivery of reports to vendors</li>
            <li>Historical report versioning</li>
            <li>Analytics dashboard with seating efficiency metrics</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}