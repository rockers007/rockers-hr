import { codeNumber, createMatcher, namesMatch } from './attendance.matcher';

const employee = (id: string, name: string, emp_number: string | null) => ({
  id,
  name,
  emp_number,
});

describe('attendance matcher', () => {
  const match = createMatcher([
    employee('k', 'Kuldeepsinh Jadeja', 'RT- MKT - 136'),
    employee('b', 'Bhrugisha V.', 'RT - ADM - 020'),
    employee('d', 'Dishank Bhatt', 'RT - MKT - 082'),
    employee('n', 'No Code', null),
  ]);
  const id = (code: string, name: string) => {
    const r = match(code, name);
    return r.status === 'matched' ? `${r.employee.id}:${r.by}` : r.status;
  };

  it('reads the ending number and compares names', () => {
    expect(codeNumber('RT - ADM - 020')).toBe('20');
    expect(codeNumber('100')).toBe('100');
    expect(codeNumber('RT')).toBeNull();
    expect(namesMatch('Kuldeepsinh  Jadeja', 'jadeja')).toBe(true);
    expect(namesMatch('Ravi V.', 'Bhrugisha V.')).toBe(false);
  });

  it('matches by exact code, or by ending number plus name', () => {
    expect(id('rt-adm-020', 'anything')).toBe('b:code');
    expect(id('RT - 136', 'Kuldeepsinh  Jadeja')).toBe('k:number_and_name');
    expect(id('82', 'Dishank')).toBe('d:number_and_name');
    expect(id('20', 'Bhrugisha V.')).toBe('b:number_and_name');
  });

  it('needs both the number and the name', () => {
    expect(id('RT - 136', 'Meet Patel')).toBe('none');
    expect(id('RT - 999', 'Kuldeepsinh Jadeja')).toBe('none');
    expect(id('RT - 1', 'No Code')).toBe('none');
  });

  it('refuses to guess between two candidates', () => {
    const two = createMatcher([
      employee('1', 'Amit Shah', 'RT - DEV - 5'),
      employee('2', 'Amit Patel', 'RT - MKT - 005'),
    ]);
    expect(two('5', 'Amit').status).toBe('ambiguous');
  });
});
