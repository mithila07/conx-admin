/**
 * A sample of the dm+d (Dictionary of medicines and devices): one row per pack (VMPP) with its
 * Drug Tariff price. Review-only; the real list comes from the NHSBSA dm+d release and the
 * monthly Drug Tariff. Prices here are sample values to confirm.
 */
export type DmdPack = { id: string; name: string; pack: string; tariffGbp: number };

export const DMD: DmdPack[] = [
  { id: '1027611000001100', name: 'Amoxicillin 500mg capsules', pack: '21 capsules', tariffGbp: 1.12 },
  { id: '1027711000001108', name: 'Amoxicillin 250mg capsules', pack: '21 capsules', tariffGbp: 0.98 },
  { id: '1084611000001103', name: 'Atorvastatin 20mg tablets', pack: '28 tablets', tariffGbp: 0.96 },
  { id: '1084711000001107', name: 'Atorvastatin 40mg tablets', pack: '28 tablets', tariffGbp: 1.05 },
  { id: '1049311000001106', name: 'Amlodipine 5mg tablets', pack: '28 tablets', tariffGbp: 0.79 },
  { id: '1092511000001103', name: 'Azithromycin 250mg tablets', pack: '4 tablets', tariffGbp: 1.38 },
  { id: '1076911000001105', name: 'Clarithromycin 500mg tablets', pack: '14 tablets', tariffGbp: 2.26 },
  { id: '1033811000001101', name: 'Doxycycline 100mg capsules', pack: '8 capsules', tariffGbp: 1.62 },
  { id: '1036911000001109', name: 'Flucloxacillin 500mg capsules', pack: '28 capsules', tariffGbp: 2.14 },
  { id: '1095011000001102', name: 'Nitrofurantoin 100mg modified-release capsules', pack: '14 capsules', tariffGbp: 8.97 },
  { id: '1061811000001106', name: 'Trimethoprim 200mg tablets', pack: '6 tablets', tariffGbp: 0.88 },
  { id: '1042311000001104', name: 'Phenoxymethylpenicillin 250mg tablets', pack: '28 tablets', tariffGbp: 1.47 },
  { id: '1067211000001109', name: 'Fluconazole 150mg capsules', pack: '1 capsule', tariffGbp: 0.92 },
  { id: '1015711000001103', name: 'Aciclovir 800mg tablets', pack: '35 tablets', tariffGbp: 3.21 },
  { id: '1023911000001108', name: 'Levonorgestrel 1.5mg tablets', pack: '1 tablet', tariffGbp: 3.74 },
  { id: '1110411000001102', name: 'Ulipristal 30mg tablets', pack: '1 tablet', tariffGbp: 14.05 },
  { id: '1058211000001100', name: 'Norethisterone 5mg tablets', pack: '30 tablets', tariffGbp: 2.83 },
  { id: '1071311000001107', name: 'Sildenafil 50mg tablets', pack: '4 tablets', tariffGbp: 0.99 },
  { id: '1071411000001101', name: 'Sildenafil 100mg tablets', pack: '4 tablets', tariffGbp: 1.16 },
  { id: '1072811000001104', name: 'Tadalafil 10mg tablets', pack: '4 tablets', tariffGbp: 1.74 },
  { id: '1072911000001108', name: 'Tadalafil 20mg tablets', pack: '4 tablets', tariffGbp: 1.93 },
  { id: '1063511000001104', name: 'Finasteride 1mg tablets', pack: '28 tablets', tariffGbp: 3.42 },
  { id: '1052611000001105', name: 'Omeprazole 20mg gastro-resistant capsules', pack: '28 capsules', tariffGbp: 0.89 },
  { id: '1052711000001101', name: 'Lansoprazole 30mg gastro-resistant capsules', pack: '28 capsules', tariffGbp: 1.08 },
  { id: '1012411000001107', name: 'Salbutamol 100micrograms/dose inhaler', pack: '200 doses', tariffGbp: 1.50 },
  { id: '1046911000001102', name: 'Beclometasone 100micrograms/dose inhaler', pack: '200 doses', tariffGbp: 7.42 },
  { id: '1029511000001109', name: 'Cetirizine 10mg tablets', pack: '30 tablets', tariffGbp: 0.72 },
  { id: '1043811000001104', name: 'Fexofenadine 120mg tablets', pack: '30 tablets', tariffGbp: 2.21 },
  { id: '1080611000001101', name: 'Prednisolone 5mg tablets', pack: '28 tablets', tariffGbp: 0.93 },
  { id: '1088911000001106', name: 'Metformin 500mg tablets', pack: '28 tablets', tariffGbp: 0.84 },
  { id: '1039611000001105', name: 'Naproxen 500mg tablets', pack: '28 tablets', tariffGbp: 1.31 },
  { id: '1091711000001100', name: 'Malarone 250mg/100mg tablets', pack: '12 tablets', tariffGbp: 25.94 },
  { id: '1091811000001108', name: 'Atovaquone and proguanil 250mg/100mg tablets', pack: '12 tablets', tariffGbp: 4.98 },
  { id: '1013211000001105', name: 'Chloroquine 250mg tablets', pack: '20 tablets', tariffGbp: 7.86 },
  { id: '1100511000001103', name: 'Hyoscine hydrobromide 300microgram tablets', pack: '12 tablets', tariffGbp: 2.19 },
  { id: '1102711000001104', name: 'Orlistat 120mg capsules', pack: '84 capsules', tariffGbp: 18.26 },
];
