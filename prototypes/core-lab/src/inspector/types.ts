import type { ReactNode } from "react";
import type { Mode, Theme, Tokens } from "../editor";

export type InspectorTab = "foundations" | "components";

export type FoundationSection =
  | "colors"
  | "scale"
  | "typography"
  | "materials"
  | "focus";

export type ComponentFamily =
  | "buttons"
  | "inputs"
  | "cards"
  | "menus"
  | "segmented"
  | "switches";

export type StudioThemePref = "light" | "dark" | "match";

export type InspectMatch = {
  family: ComponentFamily;
  label: string;
  size?: "xs" | "sm" | "default" | "lg";
  inputKind?: "Input" | "Select";
};

export type InspectorHelpers = {
  actual: Tokens;
  base: Theme;
  source: Theme;
  edits: Theme;
  mode: Mode;
  pixels: Record<string, number>;
  activeToken: string;
  indicate: (token: string) => void;
  edit: (key: string, value: string) => void;
  write: (changes: Record<string, string>) => void;
  reset: (key: string) => ReactNode;
  targetMode: (key: string) => Mode;
};
