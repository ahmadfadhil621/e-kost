import type { InviteToken } from "@/domain/schemas/invite";

export interface IInviteRepository {
  create(data: {
    token: string;
    email: string;
    role: string;
    expiresAt: Date;
    createdBy: string;
  }): Promise<InviteToken>;
  findByToken(token: string): Promise<InviteToken | null>;
  findByCreator(createdBy: string): Promise<InviteToken[]>;
  /** Marks an unused, unexpired invite as used. Returns false if it no longer is one. */
  markAsUsed(id: string): Promise<boolean>;
  markAsUnused(id: string): Promise<void>;
  delete(id: string): Promise<void>;
}
