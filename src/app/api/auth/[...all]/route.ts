import { auth, inviteSignUpGate } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

const handlers = toNextJsHandler(auth);

export const { GET } = handlers;

export function POST(request: Request) {
  return inviteSignUpGate.releaseInviteOnFailure(() => handlers.POST(request));
}
