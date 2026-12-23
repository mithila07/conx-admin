import cleanWeeks from '../../assets/badges/clean-weeks.png';
import consultationCompleted from '../../assets/badges/consultation-completed.png';
import consultationStarted from '../../assets/badges/consultation-started.png';
import first500 from '../../assets/badges/first-500.png';
import onlineBooking from '../../assets/badges/online-booking.png';
import patientBooked from '../../assets/badges/patient-booked.png';
import patientCreated from '../../assets/badges/patient-created.png';
import preAssessmentReviewed from '../../assets/badges/pre-assessment-reviewed.png';
import preAssessmentSent from '../../assets/badges/pre-assessment-sent.png';
import servicesPriced from '../../assets/badges/services-priced.png';

/** Badge art made for ConX (Higgsfield): one hexagon medallion, one white symbol each. Decorative only. */
export const BADGES: Record<string, string> = {
  'patient-created': patientCreated,
  'patient-booked': patientBooked,
  'pre-assessment-sent': preAssessmentSent,
  'pre-assessment-reviewed': preAssessmentReviewed,
  'consultation-started': consultationStarted,
  'consultation-completed': consultationCompleted,
  'online-booking': onlineBooking,
  'services-priced': servicesPriced,
  'first-500': first500,
  'clean-weeks': cleanWeeks,
};
