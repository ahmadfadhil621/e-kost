import "@testing-library/jest-dom/vitest";
import "@/lib/i18n";
import { afterAll } from "vitest";

// better-auth removes its window listeners one second after the last session
// hook unmounts. If jsdom is already gone by then, the run fails with
// "target.removeEventListener is not a function". Clean up now instead.
// The symbol is only set in files where a real session hook was mounted.
afterAll(async () => {
  if (!(Symbol.for("better-auth:broadcast-channel") in globalThis)) {return;}
  const { cleanStores } = await import("nanostores");
  const { authClient } = await import("@/lib/auth-client");
  cleanStores(authClient.$store.atoms.session);
});
