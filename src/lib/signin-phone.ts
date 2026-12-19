import { cleanPhoneNumber } from '@/lib/countries';

// Keep every historical dial code, in the original order, for existing accounts.
const signInDialCodes = ['237', '226', '225', '229', '242', '241', '243', '235', '224', '223', '227', '221', '228'];

/**
 * Builds the candidate auth emails for phone sign-in.
 *
 * Sign-up stores the account email as the normalized MSISDN
 * (`validateRegistrationPhone`), which strips national trunk prefixes such as
 * Gabon's leading 0 (077123456 -> 24177123456). Sign-in must therefore try
 * both the number as typed and the same number without a leading 0, so users
 * who signed up with the trunk zero can log in with the same digits.
 */
export function buildSignInEmailCandidates(phone: string): string[] {
  const possibleEmails = new Set<string>();

  // If user pasted an email, try it directly.
  if (phone.includes('@')) {
    possibleEmails.add(phone);
  }

  const cleanedPhone = cleanPhoneNumber(phone);

  // National variants: as typed, and without a leading trunk zero (Gabon).
  const nationalVariants = new Set<string>([cleanedPhone]);
  if (cleanedPhone.startsWith('0') && cleanedPhone.length > 1) {
    nationalVariants.add(cleanedPhone.slice(1));
  }

  for (const national of nationalVariants) {
    // Try as-is (covers cases where the user types the full MSISDN without '+')
    possibleEmails.add(`${national}@puzzle.io`);

    // Try each supported country dial code + national number
    for (const dial of signInDialCodes) {
      if (national.startsWith(dial)) {
        // Already prefixed, no need to double-prefix.
        possibleEmails.add(`${national}@puzzle.io`);
      } else {
        possibleEmails.add(`${dial}${national}@puzzle.io`);
      }

      // Full MSISDN typed with the trunk zero still inside
      // (e.g. 241077123456): also try the zero-stripped national part.
      if (national.startsWith(`${dial}0`)) {
        possibleEmails.add(`${dial}${national.slice(dial.length + 1)}@puzzle.io`);
      }
    }
  }

  return [...possibleEmails];
}
