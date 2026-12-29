/**
 * Five-level configuration definitions for Magma Rheostat.
 * Expand each level object with obstacles, targets, and thermal rules as needed.
 */
export const LEVELS = [
  {
    id: 1,
    name: "Basalt Vent",
    accent: "#ff7b3d",
    waveSpeed: 1.2,
    waveAmplitude: 14,
  },
  {
    id: 2,
    name: "Sulfur Conduit",
    accent: "#ffa02e",
    waveSpeed: 1.7,
    waveAmplitude: 18,
  },
  {
    id: 3,
    name: "Obsidian Valve",
    accent: "#ff5c24",
    waveSpeed: 2.2,
    waveAmplitude: 22,
  },
  {
    id: 4,
    name: "Caldera Coil",
    accent: "#ff3e29",
    waveSpeed: 2.8,
    waveAmplitude: 26,
  },
  {
    id: 5,
    name: "Core Rheostat",
    accent: "#ff2442",
    waveSpeed: 3.5,
    waveAmplitude: 30,
  },
];

export function getLevel(levelNumber) {
  return LEVELS.find((lvl) => lvl.id === levelNumber) || LEVELS[0];
}
