import { authClient } from "@/lib/auth-client";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  timezone?: string | null;
};

export function useAuth() {
  const { data: session, isPending } = authClient.useSession();

  return {
    user: (session?.user ?? null) as AuthUser | null,
    loading: isPending,
    signIn: async (email: string, password: string) => {
      const { error } = await authClient.signIn.email({ email, password });
      if (error) {throw error;}
    },
    signUp: async (email: string, password: string, name: string, inviteToken?: string) => {
      // Not a user field: the server reads it to check the invite (invite-sign-up-gate.ts).
      const input = { email, password, name, inviteToken };
      const { data, error } = await authClient.signUp.email(input);
      if (error) {throw error;}
      return data?.user ?? null;
    },
    signOut: async () => {
      const { error } = await authClient.signOut();
      if (error) {throw error;}
    },
  };
}
