/**
 * Facts about the company that only its owner can supply. The site says plainly where one is missing.
 * Indian e-commerce rules ask for the legal name, address, and customer care and grievance contacts to be shown.
 */
export interface GrievanceOfficer { name: string; email: string; phone: string }
export const company = {
  name: 'Navuka',
  legalName: null as string | null,
  registrationNumber: null as string | null,
  address: null as string | null,
  supportEmail: null as string | null,
  supportPhone: null as string | null,
  grievanceOfficer: null as GrievanceOfficer | null,
  /** Set to the date a lawyer approved the policies. Until then each one is marked as a draft. */
  policiesApprovedOn: null as string | null,
  policiesUpdatedOn: '2026-12-25',
};
