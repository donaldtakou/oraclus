import { describe, it, expect } from 'vitest';
import { buildSignInEmailCandidates } from './signin-phone';

describe('buildSignInEmailCandidates', () => {
  it('includes the Gabon MSISDN without trunk zero when the user types the local 0XXXXXXXX format', () => {
    const candidates = buildSignInEmailCandidates('077123456');
    expect(candidates).toContain('24177123456@puzzle.io');
  });

  it('keeps the as-typed Gabon variants so legacy accounts still work', () => {
    const candidates = buildSignInEmailCandidates('077123456');
    expect(candidates).toContain('077123456@puzzle.io');
    expect(candidates).toContain('241077123456@puzzle.io');
  });

  it('strips the trunk zero when the full MSISDN is typed with it (241077123456)', () => {
    const candidates = buildSignInEmailCandidates('241077123456');
    expect(candidates).toContain('24177123456@puzzle.io');
  });

  it('handles a +241-prefixed input the same way', () => {
    const candidates = buildSignInEmailCandidates('+241 077 12 34 56');
    expect(candidates).toContain('24177123456@puzzle.io');
  });

  it('does not strip a meaningful leading digit for numbers not starting with 0', () => {
    const candidates = buildSignInEmailCandidates('690123456');
    expect(candidates).toContain('237690123456@puzzle.io');
    expect(candidates).not.toContain('23790123456@puzzle.io');
  });

  it.each(['241','242','243','235','224'])('retains legacy sign-in for +%s', dial => {
    expect(buildSignInEmailCandidates('66123456')).toContain(dial + '66123456@puzzle.io');
  });

  it('tries a pasted email address directly', () => {
    const candidates = buildSignInEmailCandidates('user@example.com');
    expect(candidates).toContain('user@example.com');
  });

  it('returns unique candidates', () => {
    const candidates = buildSignInEmailCandidates('077123456');
    expect(new Set(candidates).size).toBe(candidates.length);
  });
});
