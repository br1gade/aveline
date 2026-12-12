import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

interface Subject {
  userId?: string | null;
  guestId?: string | undefined;
}

/** A late async append cannot cross account closure/guest anonymization with old identifying data. */
@Injectable()
export class ObservabilityPrivacy {
  constructor(private readonly prisma: PrismaService) {}

  async run(subject: Subject, write: (isErased: boolean) => Promise<void>): Promise<void> {
    if (!subject.userId && !subject.guestId) return write(true);
    await this.prisma.$transaction(
      async (tx) => {
        let isErased = true;
        if (subject.userId) {
          await tx.$queryRaw`SELECT id FROM users WHERE id = ${subject.userId} FOR SHARE`;
          const user = await tx.user.findUnique({
            where: { id: subject.userId },
            select: { deletedAt: true },
          });
          isErased = !user || user.deletedAt !== null;
        } else if (subject.guestId) {
          await tx.$queryRaw`SELECT id FROM guests WHERE id = ${subject.guestId} FOR SHARE`;
          const guest = await tx.guest.findUnique({
            where: { id: subject.guestId },
            select: { anonymizedAt: true },
          });
          isErased = !guest || guest.anonymizedAt !== null;
        }
        await write(isErased);
      },
      { maxWait: 500, timeout: 4000 },
    );
  }
}
