import type { Override, Rotation } from './schedule';

/** Everything a screen needs, read once and cached until a save clears it. */
export type ShiftyData = {
    rotation: Rotation;
    overrides: Record<string, Override>;
    now: number;
    today: string;
};
