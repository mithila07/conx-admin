import type { FreeSlots } from '../types/contract';

/** "Worth about": free slots × average income per booked slot, to the nearest £10. Never "lost". */
export function freeSlotsValue(f: FreeSlots) {
  const free = f.days.reduce((s, d) => s + d.free, 0);
  return { free, about: Math.round((free * f.avgPerSlotGbp) / 10) * 10 };
}


/** The invite sheet's query for the quietest times: the best-fitting service, one patient a slot. Null when nobody is due. */
export const fillInvite = (f: FreeSlots) =>
  f.fill && f.quietest ? { service: f.fill.serviceId, count: f.quietest.free, times: `${f.quietest.dates.join(',')}:${f.quietest.window}` } : null;
