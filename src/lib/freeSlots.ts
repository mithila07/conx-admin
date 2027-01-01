import type { FreeSlots, FreeSlotDay, ServiceSetting } from '../types/contract';

/** The shortest appointment among the services switched on, from Settings › Services. Null while none is set. */
export function shortestLength(services: ServiceSetting[] | null | undefined): number | null {
  const lengths = (services ?? []).filter((s) => s.offered).flatMap((s) => s.types.map((t) => t.lengthMins)).filter((n) => n > 0);
  return lengths.length ? Math.min(...lengths) : null;
}
/** The same, as the calendar's time scale: 15 minutes until a service is switched on. */
export const shortestSlot = (services: ServiceSetting[] | null | undefined) => shortestLength(services) ?? 15;

/** Whole appointments that fit: each clinician's minutes on their own, because one can't finish another's. */
export const fits = (mins: number[], slot: number) => mins.reduce((n, m) => n + Math.floor(m / slot), 0);

export type SlotDay = FreeSlotDay & { free: number };
export type Available = Omit<FreeSlots, 'days' | 'quietest'> & {
  slotMins: number;
  days: SlotDay[];
  free48h: number;
  quietest: (NonNullable<FreeSlots['quietest']> & { free: number }) | null;
};

/** Free rota time as appointments. Where several services share the time, the shortest active one sets the length. */
export function availableFrom(f: FreeSlots, services: ServiceSetting[] | null | undefined): Available | undefined {
  const slotMins = shortestLength(services);
  if (!slotMins) return undefined;
  return {
    ...f,
    slotMins,
    days: f.days.map((d) => ({ ...d, free: fits(d.freeMins, slotMins) })),
    free48h: fits(f.free48hMins, slotMins),
    quietest: f.quietest && { ...f.quietest, free: fits(f.quietest.freeMins, slotMins) },
  };
}

/** "Worth about": available appointments × average income per booked one, to the nearest £10. Never "lost". */
export function freeSlotsValue(f: Available) {
  const free = f.days.reduce((s, d) => s + d.free, 0);
  return { free, about: Math.round((free * f.avgPerSlotGbp) / 10) * 10 };
}

export const freeSlotsBasis = (f: Available) =>
  `About: free rota time ÷ your shortest appointment (${f.slotMins} min), times what a booked appointment earned you on average over the last 4 weeks (£${f.avgPerSlotGbp.toFixed(2)}). Not every appointment will fill.`;

/** New campaign's query for the quietest times: the best-fitting service, one patient an appointment. Null when nobody is eligible. */
export const fillInvite = (f: Available) =>
  f.fill && f.quietest ? { service: f.fill.serviceId, count: f.quietest.free, times: `${f.quietest.dates.join(',')}:${f.quietest.window}` } : null;
