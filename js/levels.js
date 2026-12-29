/**
 * Five-level configuration definitions for Magma Rheostat.
 * Each level defines a distinct magma theme, target thermal zone,
 * and layout of interactive valves and coolant vents.
 */
export const LEVELS = [
  {
    id: 1,
    name: "Basalt Training Chamber",
    accent: "#ff7b3d",
    lavaBright: "#ffcf40",
    waveSpeed: 1.0,
    waveAmplitude: 8,
    targetMin: 38,
    targetMax: 64,
    ambientHeat: 24,
    baseResistance: 22,
    shadowDelay: 1.4,
    ventCyclePeriod: 9.0,
    ventActiveDuration: 0.9,
    ingotCount: 1,
    isTraining: true,
    valves: [
      { id: "v1", x: 250, y: 205, power: 14, open: true },
      { id: "v2", x: 540, y: 205, power: 12, open: false },
    ],
    vents: [
      { id: "c1", x: 395, y: 310 },
    ],
  },
  {
    id: 2,
    name: "Dual Conveyor Foundry",
    accent: "#ffa02e",
    lavaBright: "#ffe66d",
    waveSpeed: 1.7,
    waveAmplitude: 13,
    targetMin: 48,
    targetMax: 66,
    ambientHeat: 32,
    baseResistance: 36,
    shadowDelay: 1.1,
    ventCyclePeriod: 5.5,
    ventActiveDuration: 1.1,
    isDualLane: true,
    valves: [
      { id: "v1", x: 220, y: 205, power: 16, open: true },
      { id: "v2", x: 400, y: 205, power: 18, open: false },
      { id: "v3", x: 575, y: 205, power: 14, open: true },
    ],
    vents: [
      { id: "c1", x: 310, y: 310 },
      { id: "c2", x: 490, y: 310 },
    ],
  },
  {
    id: 3,
    name: "Molten Passage",
    accent: "#ff5c24",
    lavaBright: "#ffb703",
    waveSpeed: 2.2,
    waveAmplitude: 16,
    targetMin: 58,
    targetMax: 72,
    ambientHeat: 38,
    baseResistance: 42,
    shadowDelay: 3.0,
    ventCyclePeriod: 5.0,
    ventActiveDuration: 1.2,
    isShadowPassage: true,
    valves: [
      { id: "v1", x: 240, y: 205, power: 20, open: false },
      { id: "v2", x: 395, y: 205, power: 18, open: true },
      { id: "v3", x: 550, y: 205, power: 16, open: false },
    ],
    vents: [
      { id: "c1", x: 320, y: 310 },
      { id: "c2", x: 470, y: 310 },
    ],
  },
  {
    id: 4,
    name: "Caldera Coil",
    accent: "#ff3e29",
    lavaBright: "#ff9f1c",
    waveSpeed: 2.8,
    waveAmplitude: 18,
    targetMin: 68,
    targetMax: 80,
    ambientHeat: 45,
    valves: [
      { id: "v1", x: 215, y: 205, power: 20, open: true },
      { id: "v2", x: 340, y: 205, power: 16, open: false },
      { id: "v3", x: 460, y: 205, power: 18, open: true },
      { id: "v4", x: 580, y: 205, power: 14, open: false },
    ],
    vents: [
      { id: "c1", x: 280, y: 310 },
      { id: "c2", x: 400, y: 310 },
      { id: "c3", x: 520, y: 310 },
    ],
  },
  {
    id: 5,
    name: "Core Rheostat",
    accent: "#ff2442",
    lavaBright: "#ffbe0b",
    waveSpeed: 3.4,
    waveAmplitude: 20,
    targetMin: 74,
    targetMax: 84,
    ambientHeat: 52,
    valves: [
      { id: "v1", x: 215, y: 205, power: 24, open: false },
      { id: "v2", x: 335, y: 205, power: 20, open: true },
      { id: "v3", x: 465, y: 205, power: 20, open: false },
      { id: "v4", x: 585, y: 205, power: 22, open: true },
    ],
    vents: [
      { id: "c1", x: 275, y: 310 },
      { id: "c2", x: 400, y: 310 },
      { id: "c3", x: 525, y: 310 },
    ],
  },
];

export function getLevel(levelNumber) {
  return LEVELS.find((lvl) => lvl.id === levelNumber) || LEVELS[0];
}
