import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Dashboard } from '../../pages/Dashboard';
import { Button } from './Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './Card';
import { Input } from './Input';
import { Badge } from './Badge';
import { GuestForm } from '../guests/GuestForm';
import { fireEvent } from '@testing-library/react';

const renderWithRouter = (component) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('Dashboard', () => {
  it('renders successfully', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText("Welcome back! Here's an overview of your wedding seating plan.")).toBeInTheDocument();
  });

  it('shows no wedding selected state', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Getting Started with WedWise')).toBeInTheDocument();
    expect(screen.getByText('No Wedding Selected')).toBeInTheDocument();
    expect(screen.getByText('Create Your First Wedding')).toBeInTheDocument();
  });

  it('displays workflow steps', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('How WedWise Works')).toBeInTheDocument();
    expect(screen.getByText('Create Your Wedding')).toBeInTheDocument();
    const addGuests = screen.getAllByText('Add Guests');
    expect(addGuests.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Design Floor Plan')).toBeInTheDocument();
    const setPrefs = screen.getAllByText('Set Preferences');
    expect(setPrefs.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Generate Seating Plan')).toBeInTheDocument();
    expect(screen.getByText('Review & Export')).toBeInTheDocument();
  });

  it('shows recent activity empty state', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.getByText('No Activity Yet')).toBeInTheDocument();
  });

  it('displays quick actions', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Quick Actions')).toBeInTheDocument();
    expect(screen.getByText('Manage Guests')).toBeInTheDocument();
    expect(screen.getByText('Design Venue')).toBeInTheDocument();
    // Use getAllByText for duplicate texts
    const setPrefs = screen.getAllByText('Set Preferences');
    expect(setPrefs.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Seating Plan')).toBeInTheDocument();
  });
});

describe('Button', () => {
  it('renders with children', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
  });

  it('applies variant classes', () => {
    render(<Button variant="secondary">Secondary</Button>);
    const button = screen.getByRole('button', { name: 'Secondary' });
    expect(button).toHaveClass('bg-wedwise-gold/10');
  });

  it('applies size classes', () => {
    render(<Button size="sm">Small</Button>);
    const button = screen.getByRole('button', { name: 'Small' });
    expect(button).toHaveClass('px-3');
    expect(button).toHaveClass('py-1.5');
  });

  it('handles disabled state', () => {
    render(<Button disabled>Disabled</Button>);
    const button = screen.getByRole('button', { name: 'Disabled' });
    expect(button).toBeDisabled();
  });
});

describe('Card', () => {
  it('renders with children', () => {
    render(<Card><CardContent>Content</CardContent></Card>);
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders CardHeader, CardTitle, CardDescription', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Title</CardTitle>
          <CardDescription>Description</CardDescription>
        </CardHeader>
      </Card>
    );
    expect(screen.getByText('Title')).toBeInTheDocument();
    expect(screen.getByText('Description')).toBeInTheDocument();
  });
});

describe('Input', () => {
  it('renders with label', () => {
    render(<Input id="email" label="Email" placeholder="Enter email" />);
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter email')).toBeInTheDocument();
  });

  it('shows error message', () => {
    render(<Input id="email" label="Email" error="Invalid email" />);
    expect(screen.getByText('Invalid email')).toBeInTheDocument();
  });

  it('shows hint message', () => {
    render(<Input id="email" label="Email" hint="We'll never share your email" />);
    expect(screen.getByText("We'll never share your email")).toBeInTheDocument();
  });
});

describe('Badge', () => {
  it('renders with children', () => {
    render(<Badge>New</Badge>);
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  it('applies variant classes', () => {
    render(<Badge variant="success">Success</Badge>);
    const badge = screen.getByText('Success');
    expect(badge).toHaveClass('bg-green-100');
    expect(badge).toHaveClass('text-green-800');
  });
});

describe('GuestForm', () => {
  it('submits a blank optional email as null and keeps RSVP/accessibility values', () => {
    const onSubmit = vi.fn();
    render(<GuestForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Full Name *'), { target: { value: 'Jamie Guest' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'CONFIRMED' } });
    fireEvent.click(screen.getByLabelText('Requires Wheelchair Access'));
    fireEvent.click(screen.getByLabelText('Requires Accessible Route'));
    fireEvent.click(screen.getByLabelText('Prefers Warm Zone'));
    fireEvent.click(screen.getByRole('button', { name: 'Add Guest' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      fullName: 'Jamie Guest',
      email: null,
      rsvpStatus: 'CONFIRMED',
      requiresWheelchairAccess: true,
      requiresAccessibleRoute: true,
      prefersWarmZone: true,
    }));
  });
});