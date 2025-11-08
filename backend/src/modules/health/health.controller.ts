import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Check overall health' })
  async check() {
    return this.healthService.check();
  }

  @Get('db')
  @ApiOperation({ summary: 'Check database health' })
  async checkDatabase() {
    return this.healthService.checkDatabase();
  }

  @Get('redis')
  @ApiOperation({ summary: 'Check Redis health' })
  async checkRedis() {
    return this.healthService.checkRedis();
  }

  @Get('storage')
  @ApiOperation({ summary: 'Check storage health' })
  async checkStorage() {
    return this.healthService.checkStorage();
  }
}
