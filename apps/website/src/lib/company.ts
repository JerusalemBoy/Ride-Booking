/**
 * Facts about the company that only its owner can supply. The site says plainly where one is missing.
 * Indian e-commerce rules ask for the legal name, address, and customer care and grievance contacts to be shown.
 */
export interface GrievanceOfficer { name: string; email: string; phone: string }
export const company = {
  name: 'Navuka',
  legalName: 'TECH-BRO' as string | null,
  registrationNumber: null as string | null,
  address: 'Hudco Place, Andrews Ganj Extension, Andrews Ganj, New Delhi, Delhi 110049, India' as string | null,
  supportEmail: 'jeffquater@gmail.com' as string | null,
  supportPhone: '+91 96256 18850' as string | null,
  /** The owner gave the company's name here. A named person is probably needed before launch. */
  grievanceOfficer: { name: 'TECH-BRO', email: 'jeffquater@gmail.com', phone: '+91 96256 18850' } as GrievanceOfficer | null,
  /** Set to the date a lawyer approved the policies. Until then each one is marked as a draft. */
  policiesApprovedOn: null as string | null,
  policiesUpdatedOn: '2026-12-25',
};
