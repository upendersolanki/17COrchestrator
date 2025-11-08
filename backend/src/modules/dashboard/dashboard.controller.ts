import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get comprehensive dashboard statistics with optional filters' })
  async getStats(
    @Query('state') state?: string,
    @Query('election_date') electionDate?: string,
  ) {
    return this.dashboardService.getStats(state, electionDate);
  }

  @Get('timeline')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get submission/verification timeline (last 24 hours)' })
  async getTimeline() {
    return this.dashboardService.getTimeline();
  }
}
