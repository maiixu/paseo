import {
  BUILTIN_PROVIDER_ICON_NAMES,
  KNOWN_PROVIDER_ICON_NAMES,
} from "@getpaseo/protocol/provider-icon-names";

export type ProviderIconName =
  | { kind: "builtin"; id: string }
  | { kind: "catalog"; id: string }
  | { kind: "svg"; svg: string }
  | { kind: "bot" };

const BUILTIN_PROVIDER_IDS = new Set(BUILTIN_PROVIDER_ICON_NAMES);
const KNOWN_PROVIDER_IDS = new Set(KNOWN_PROVIDER_ICON_NAMES);
export function resolveProviderIconName(provider: string, iconSvg?: string): ProviderIconName {
  if (provider !== "antigravity" && BUILTIN_PROVIDER_IDS.has(provider)) {
    return { kind: "builtin", id: provider };
  }
  if (iconSvg) {
    return { kind: "svg", svg: iconSvg };
  }
  if (provider === "antigravity" || provider === "gemini") {
    return { kind: "builtin", id: "gemini" };
  }
  if (provider === "claude-bedrock") {
    return { kind: "builtin", id: "aws" };
  }
  if (provider === "aws-bedrock") {
    return { kind: "builtin", id: "opencode" };
  }
  if (KNOWN_PROVIDER_IDS.has(provider)) {
    return { kind: "catalog", id: provider };
  }
  return { kind: "bot" };
}
