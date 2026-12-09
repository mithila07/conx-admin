/** An Astryx field status from an error message: nothing when there's no error. */
export const errorStatus = (message?: string | null | false) => (message ? { type: 'error' as const, message } : undefined);
