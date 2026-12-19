import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { PreferencesPage } from './PreferencesPage';
import { guestApi, relationshipGroupApi, seatingConstraintApi } from '../services/api';

vi.mock('../services/api', () => ({
  guestApi: { list: vi.fn() },
  relationshipGroupApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  seatingConstraintApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), validate: vi.fn() },
}));

describe('PreferencesPage', () => {
  beforeEach(() => {
    window.localStorage.getItem = vi.fn(() => 'clx0000000000000000000001');
    guestApi.list.mockResolvedValue({
      data: [
        {
          id: 'g1',
          fullName: 'Alice Smith',
          rsvpStatus: 'CONFIRMED',
          groupName: 'Bride Family',
          requiresWheelchairAccess: true,
          requiresAccessibleRoute: false,
          prefersWarmZone: true,
        },
      ],
    });
    relationshipGroupApi.list.mockResolvedValue({
      data: [
        {
          id: 'grp1',
          name: 'Immediate Family',
          type: 'FAMILY',
          guestCount: 1,
          guests: [{ id: 'g1', fullName: 'Alice Smith' }],
        },
      ],
    });
    seatingConstraintApi.list.mockResolvedValue({
      data: [
        {
          id: 'c1',
          name: 'Keep Together',
          type: 'MUST_SIT_TOGETHER',
          category: 'HARD',
          guests: [{ id: 'g1', fullName: 'Alice Smith', rsvpStatus: 'CONFIRMED' }],
        },
      ],
    });
    seatingConstraintApi.validate.mockResolvedValue({
      data: {
        summary: { totalHardConstraints: 1, totalSoftPreferences: 0, errorCount: 0, warningCount: 0, infoCount: 0 },
        errors: [],
        warnings: [],
        info: [],
      },
    });
  });

  it('renders groups, seating rules, validation summary, and guest requirements', async () => {
    render(<PreferencesPage />);

    await waitFor(() => {
      expect(screen.getByText('Immediate Family')).toBeInTheDocument();
    });

    expect(screen.getByText('Keep Together')).toBeInTheDocument();
    expect(screen.getByText('1 Hard')).toBeInTheDocument();
    expect(screen.getByText('Wheelchair Access')).toBeInTheDocument();
    expect(screen.getByText('Warm Zone')).toBeInTheDocument();
  });
});
