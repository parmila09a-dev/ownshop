/** Phone number as stored: digits and a leading + only. */
export const normalisePhone = (p: string) => p.replace(/[^0-9+]/g, "");
