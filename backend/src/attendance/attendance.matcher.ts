import { normalizeEmpCode } from './attendance.parser';

export interface MatchCandidate {
  id: string;
  name: string;
  emp_number: string | null;
}

export type MatchResult =
  | { status: 'matched'; employee: MatchCandidate; by: 'code' | 'number_and_name' }
  | { status: 'ambiguous' }
  | { status: 'none' };

/** The number a code ends with, ignoring leading zeros: "RT - ADM - 020" → "20". */
export function codeNumber(code: string): string | null {
  const match = /(\d+)\s*$/.exec(code);
  return match ? match[1].replace(/^0+(?=\d)/, '') : null;
}

/** Name words, lower-cased. Initials ("V.") are too weak to identify anyone. */
function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^\p{L}\p{M}]+/u)
    .filter((word) => word.length > 1);
}

/** True when first name, last name or full name appear in both. */
export function namesMatch(a: string, b: string): boolean {
  const words = new Set(nameWords(a));
  return nameWords(b).some((word) => words.has(word));
}

/**
 * 1. The same employee code (ignoring spaces and capitals).
 * 2. Otherwise the same ending number AND a matching name, so that
 *    "RT - 136" finds "RT - MKT - 136". A number alone is never enough.
 */
export function createMatcher(employees: MatchCandidate[]) {
  const coded = employees.filter((e) => e.emp_number?.trim());

  return (empCode: string, name: string): MatchResult => {
    const code = normalizeEmpCode(empCode);
    const exact = coded.filter(
      (e) => normalizeEmpCode(e.emp_number!) === code,
    );
    if (exact.length === 1) {
      return { status: 'matched', employee: exact[0], by: 'code' };
    }

    const number = codeNumber(empCode);
    const candidates = (exact.length ? exact : coded).filter(
      (e) =>
        number !== null &&
        codeNumber(e.emp_number!) === number &&
        namesMatch(e.name, name),
    );
    if (candidates.length === 1) {
      return {
        status: 'matched',
        employee: candidates[0],
        by: 'number_and_name',
      };
    }
    return { status: exact.length || candidates.length ? 'ambiguous' : 'none' };
  };
}
