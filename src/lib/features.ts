/**
 * Features that are switched off for now to keep the app simple. The code and
 * the data stay; turning a flag back on brings the screen and its links back.
 */
export const FEATURES = {
  /** "Who did what" activity screen. Activity is still recorded. */
  activity: false,
  /** Separate profit report screen. Its key numbers live on Home. */
  reports: false,
  /** Several shops per owner (shop switcher, "Add another shop"). */
  multiShop: false,
  /** Expiry dates on items and expiry alerts. */
  expiry: false,
  /** Item categories (form field and filters). Every item uses "General". */
  categories: false,
} as const;

export type Feature = keyof typeof FEATURES;

export const isOn = (f: Feature) => FEATURES[f];
