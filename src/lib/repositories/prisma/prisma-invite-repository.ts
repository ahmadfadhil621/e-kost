import type { IInviteRepository } from "@/domain/interfaces/invite-repository";
import type { InviteToken } from "@/domain/schemas/invite";
import { prisma } from "@/lib/prisma";

function toInviteToken(row: {
  id: string;
  token: string;
  email: string;
  role: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdBy: string;
  createdAt: Date;
}): InviteToken {
  return {
    id: row.id,
    token: row.token,
    email: row.email,
    role: "owner",
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
  };
}

export class PrismaInviteRepository implements IInviteRepository {
  async create(data: {
    token: string;
    email: string;
    role: string;
    expiresAt: Date;
    createdBy: string;
  }): Promise<InviteToken> {
    const created = await prisma.inviteToken.create({
      data: {
        token: data.token,
        email: data.email,
        role: "owner",
        expiresAt: data.expiresAt,
        createdBy: data.createdBy,
      },
    });
    return toInviteToken(created);
  }

  async findByToken(token: string): Promise<InviteToken | null> {
    const row = await prisma.inviteToken.findUnique({ where: { token } });
    return row ? toInviteToken(row) : null;
  }

  async findByCreator(createdBy: string): Promise<InviteToken[]> {
    const rows = await prisma.inviteToken.findMany({
      where: { createdBy },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toInviteToken);
  }

  async markAsUsed(id: string): Promise<boolean> {
    const now = new Date();
    const { count } = await prisma.inviteToken.updateMany({
      where: { id, usedAt: null, expiresAt: { gte: now } },
      data: { usedAt: now },
    });
    return count === 1;
  }

  async markAsUnused(id: string): Promise<void> {
    await prisma.inviteToken.updateMany({
      where: { id },
      data: { usedAt: null },
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.inviteToken.delete({ where: { id } });
  }
}
