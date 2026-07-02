export interface BoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  /** aura glow behind the board */
  aura: string;
}

export const THEMES: BoardTheme[] = [
  { id: "royal", name: "Royal Court", light: "#e9dcb8", dark: "#2c3e6e", aura: "rgba(233,192,95,0.18)" },
  { id: "obsidian", name: "Obsidian Court", light: "#eae0c9", dark: "#43385e", aura: "rgba(201,169,106,0.16)" },
  { id: "walnut", name: "Royal Walnut", light: "#ecd9b0", dark: "#7a5230", aura: "rgba(222,170,90,0.15)" },
  { id: "emerald", name: "Emerald Velvet", light: "#e8e6d5", dark: "#2f5d4a", aura: "rgba(127,176,138,0.16)" },
  { id: "rose", name: "Rose Marble", light: "#f0dfd7", dark: "#6e3a4d", aura: "rgba(215,139,160,0.15)" },
];

export function getThemeById(id: string | null): BoardTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function loadTheme(): BoardTheme {
  if (typeof window === "undefined") return THEMES[0];
  try {
    return getThemeById(localStorage.getItem("cp:theme"));
  } catch {
    return THEMES[0];
  }
}

export function saveTheme(id: string): void {
  try {
    localStorage.setItem("cp:theme", id);
  } catch {
    // storage unavailable
  }
}
