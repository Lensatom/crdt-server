import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

// Used by the host (and load balancers) to decide if this instance can take traffic.
// 200 when the app and database are reachable, 503 otherwise.
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) { }

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is unreachable');
    }
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  }
}
