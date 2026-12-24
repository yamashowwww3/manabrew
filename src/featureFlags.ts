/**
 * Single source of truth for compile-time feature flags. Add a boolean here
 * (default `false` to ship a feature dark) and read it via `isFeatureEnabled`.
 * Do not scatter feature gates anywhere else. A deployment can also turn a
 * flag on at runtime via `window.__MANABREW_RUNTIME__.featureFlags` (config.js,
 * written by the web image entrypoint) — runtime can only enable, not disable.
 */
export const featureFlags = {
  // Ironsmith trusted engine/runtime. The WASM ships as the `ironsmith-wasm` npm
  // dependency, so it is always bundled (`IRONSMITH_WASM_AVAILABLE` is a static
  // `true`) and this flag stays on. The engine is still OFF until the user opts
  // in via Settings (`ironsmithRuntimeEnabled`) — the experimental engine ships
  // dark in prod by default.
  ironsmithRuntime: true,
  // Fork (れっつごーPT東京): Community decks and Hub accounts stay hidden; deck
  // sync uses the relay nickname + PIN account instead. A deployment can still
  // re-enable these at runtime (DECK_HUB / ACCOUNTS env in the web entrypoint).
  deckHub: false,
  // Hub accounts (OAuth + email sign-in, deck ownership). Desktop never uses the
  // `WEB_APP_URL` redirect: an OAuth start with `client: "desktop"` ends on the
  // hub's own code page and the app exchanges the pasted code at
  // `/api/auth/exchange`, and the login email carries a code alongside its link.
  accounts: false,
  // Email sign-in inside the accounts dialog. Code entry, so desktop-safe.
  emailSignIn: false,
  // Fork: the host browser runs the Forge engine; there is no self-hosted
  // node pool in this deployment, so browser hosting must be on by default
  // (otherwise table creation falls back to node rooms that do not exist
  // and BO3 is disabled).
  forgeWasm: true,
  cardFoil: true,
  // Fork: preset (starter) deck shelves stay hidden on Play home / My Decks.
  // Presets remain available as AI opponents in deck selection.
  presetDecks: false,
} as const;

export function isCollectionRecognitionAvailable(): boolean {
  return (
    import.meta.env.VITE_COLLECTION_SCANNER_PACK !== "disabled" &&
    window.isSecureContext &&
    (location.protocol === "https:" || location.protocol === "http:") &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof createImageBitmap === "function" &&
    typeof DecompressionStream !== "undefined" &&
    typeof TextDecoderStream !== "undefined"
  );
}

export type FeatureFlag = keyof typeof featureFlags;

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  if (featureFlags[flag]) return true;
  const browserDevelopment =
    import.meta.env.DEV &&
    import.meta.env.MODE !== "test" &&
    typeof window !== "undefined" &&
    !("__TAURI_INTERNALS__" in window);
  if (browserDevelopment && flag === "forgeWasm") {
    return true;
  }
  return (
    typeof window !== "undefined" && window.__MANABREW_RUNTIME__?.featureFlags?.[flag] === true
  );
}
