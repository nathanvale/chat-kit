export const devices = {
  phone: { width: 390, height: 844, density: 2 },
  "tablet-upright": { width: 820, height: 1180, density: 2 },
  "tablet-sideways": { width: 1180, height: 820, density: 2 },
  desktop: { width: 1280, height: 800, density: 1 },
} as const;

export type DeviceName = keyof typeof devices;

export const deviceNames = [
  "phone",
  "tablet-upright",
  "tablet-sideways",
  "desktop",
] as const satisfies readonly DeviceName[];

export const themes = ["light", "dark"] as const;
export type Theme = (typeof themes)[number];

export const textSizes = ["standard", "larger", "largest"] as const;
export type TextSizeName = (typeof textSizes)[number];
