import { istDate } from './timezone';

describe('istDate', () => {
  it('moves to the next day at midnight in India, not at UTC midnight', () => {
    expect(istDate(new Date('2026-12-31T18:29:00Z'))).toBe('2026-12-31');
    expect(istDate(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01');
  });
});
