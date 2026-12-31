/**
 * Reference tables used by the CIN decoder.
 *
 * IMPORTANT: these were compiled from public compliance explainers, not from an MCA
 * specification. Entries flagged `unverified` have conflicting or single-source
 * descriptions. Verify against MCA master data before relying on them, and update here
 * only — no other file hardcodes these values.
 */

export interface StateInfo {
  name: string;
  /** Shown to the user next to the decoded state. */
  note?: string;
  unverified?: boolean;
}

/** Two-letter code in CIN positions 7-8. It identifies the ROC jurisdiction, not just the state. */
export const STATE_CODES: Record<string, StateInfo> = {
  AN: { name: 'Andaman and Nicobar Islands' },
  AP: { name: 'Andhra Pradesh' },
  AR: { name: 'Arunachal Pradesh' },
  AS: { name: 'Assam' },
  BR: { name: 'Bihar' },
  CH: { name: 'Chandigarh' },
  CT: { name: 'Chhattisgarh' },
  DD: { name: 'Daman and Diu' },
  DL: { name: 'Delhi' },
  DN: { name: 'Dadra and Nagar Haveli' },
  GA: { name: 'Goa' },
  GJ: { name: 'Gujarat' },
  HP: { name: 'Himachal Pradesh' },
  HR: { name: 'Haryana' },
  JH: { name: 'Jharkhand' },
  JK: { name: 'Jammu and Kashmir' },
  KA: { name: 'Karnataka' },
  KL: { name: 'Kerala' },
  LD: { name: 'Lakshadweep' },
  LH: { name: 'Ladakh', note: 'some older Ladakh companies carry JK', unverified: true },
  MH: { name: 'Maharashtra' },
  ML: { name: 'Meghalaya' },
  MN: { name: 'Manipur' },
  MP: { name: 'Madhya Pradesh' },
  MZ: { name: 'Mizoram' },
  NL: { name: 'Nagaland' },
  OR: { name: 'Odisha' },
  PB: { name: 'Punjab' },
  PY: { name: 'Puducherry' },
  RJ: { name: 'Rajasthan' },
  SK: { name: 'Sikkim' },
  TG: { name: 'Telangana', note: 'older Telangana code; newer companies use TS' },
  TN: { name: 'Tamil Nadu' },
  TR: { name: 'Tripura' },
  TS: { name: 'Telangana' },
  TZ: { name: 'Tamil Nadu', note: 'ROC Coimbatore', unverified: true },
  UP: { name: 'Uttar Pradesh' },
  UT: { name: 'Uttarakhand', unverified: true },
  UW: { name: 'Uttar Pradesh', note: 'ROC Uttar Pradesh-II, reported from Feb 2026', unverified: true },
  WB: { name: 'West Bengal' },
};

export interface ClassInfo {
  label: string;
  /** True for classes that are private companies and so cannot be listed (used for the L/U consistency warning). */
  private?: boolean;
  unverified?: boolean;
}

/** Three-letter company class in CIN positions 13-15. A closed set: anything else is rejected. */
export const CLASS_CODES: Record<string, ClassInfo> = {
  PTC: { label: 'Private limited company', private: true },
  PLC: { label: 'Public limited company' },
  OPC: { label: 'One person company', private: true },
  NPL: { label: 'Not-for-profit (Section 8) licensed company' },
  FTC: { label: 'Private company, subsidiary of a foreign company', private: true },
  FLC: { label: 'Public company (FLC); sources disagree on the exact meaning', unverified: true },
  GOI: { label: 'Company owned by the Government of India' },
  SGC: { label: 'Company owned by a State Government' },
  GAP: { label: 'Public company limited by guarantee / general association (public)', unverified: true },
  GAT: { label: 'Private company limited by guarantee / general association (private)', private: true, unverified: true },
  ULL: { label: 'Public company with unlimited liability' },
  ULT: { label: 'Private company with unlimited liability', private: true },
};

/** Years earlier than this get a warning (not a rejection). */
export const EARLIEST_PLAUSIBLE_YEAR = 1850;
