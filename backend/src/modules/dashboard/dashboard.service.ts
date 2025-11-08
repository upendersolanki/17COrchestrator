import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { AC } from '../../entities/ac.entity';
import { Booth, BoothStatus } from '../../entities/booth.entity';
import { OutboundSMS, SMSStatus } from '../../entities/outbound-sms.entity';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(OutboundSMS)
    private readonly outboundSMSRepository: Repository<OutboundSMS>,
  ) {}

  async getStats(state?: string, electionDate?: string) {
    this.logger.log(`Generating dashboard statistics - State: "${state || 'all'}", Election Date: "${electionDate || 'all'}"`);

    // Get filtered AC IDs if filters are applied
    let acIds: string[] | undefined;
    if (state || electionDate) {
      let query = this.acRepository.createQueryBuilder('ac');

      // Always filter by active ACs only
      query = query.where('ac.is_active = :isActive', { isActive: true });

      if (state) {
        // Case-insensitive search using LOWER()
        query = query.andWhere('LOWER(ac.state) = LOWER(:state)', { state });
      }

      if (electionDate) {
        // Cast both sides to date for proper comparison
        query = query.andWhere('ac.election_date::date = :electionDate::date', { electionDate });
      }

      const filteredAcs = await query.select(['ac.id', 'ac.ac_number', 'ac.ac_name', 'ac.election_date']).getMany();
      acIds = filteredAcs.map(ac => ac.id);

      this.logger.log(`Filter results: Found ${acIds.length} ACs matching criteria (State: "${state || 'all'}", Date: "${electionDate || 'all'}")`);
      if (filteredAcs.length > 0 && filteredAcs.length <= 5) {
        this.logger.log('Matched ACs:', filteredAcs.map(ac => ({
          ac_number: ac.ac_number,
          ac_name: ac.ac_name,
          election_date: ac.election_date
        })));
      }

      // If no ACs match the filter, return empty stats
      if (acIds.length === 0) {
        return this.getEmptyStats();
      }
    }

    // Get total ACs count (optimized, with optional filtering)
    const total_acs = acIds
      ? acIds.length
      : await this.acRepository.count();

    // Get total booths count (optimized, with optional filtering)
    const total_booths = acIds
      ? await this.boothRepository.count({ where: { ac_id: In(acIds) } })
      : await this.boothRepository.count();

    // Overall statistics using SQL COUNT queries (much faster)
    // Apply AC filter if provided
    const submitted_booths = acIds
      ? await this.boothRepository.count({
          where: [
            { ac_id: In(acIds), status: BoothStatus.SUBMITTED_UNVERIFIED },
            { ac_id: In(acIds), status: BoothStatus.VERIFIED },
            { ac_id: In(acIds), status: BoothStatus.INVALID }
          ]
        })
      : await this.boothRepository.count({
          where: [
            { status: BoothStatus.SUBMITTED_UNVERIFIED },
            { status: BoothStatus.VERIFIED },
            { status: BoothStatus.INVALID }
          ]
        });

    const verified_booths = acIds
      ? await this.boothRepository.count({ where: { ac_id: In(acIds), status: BoothStatus.VERIFIED } })
      : await this.boothRepository.count({ where: { status: BoothStatus.VERIFIED } });

    const pending_booths = acIds
      ? await this.boothRepository.count({ where: { ac_id: In(acIds), status: BoothStatus.PENDING } })
      : await this.boothRepository.count({ where: { status: BoothStatus.PENDING } });

    const invalid_booths = acIds
      ? await this.boothRepository.count({ where: { ac_id: In(acIds), status: BoothStatus.INVALID } })
      : await this.boothRepository.count({ where: { status: BoothStatus.INVALID } });

    const submission_percentage =
      total_booths > 0 ? (submitted_booths / total_booths) * 100 : 0;

    const verification_percentage =
      total_booths > 0 ? (verified_booths / total_booths) * 100 : 0;

    // AC-wise statistics using optimized query builder
    // IMPORTANT: Query from AC table to include ACs with 0 booths
    let acStatsQuery = this.acRepository
      .createQueryBuilder('ac')
      .leftJoin('ac.booths', 'booth')
      .select('ac.id', 'ac_id')
      .addSelect('ac.ac_number', 'ac_number')
      .addSelect('ac.ac_name', 'ac_name')
      .addSelect('ac.district', 'district')
      .addSelect('COUNT(booth.id)', 'total_booths')
      .addSelect(
        `COUNT(CASE WHEN booth.status IN ('${BoothStatus.SUBMITTED_UNVERIFIED}', '${BoothStatus.VERIFIED}', '${BoothStatus.INVALID}') THEN 1 END)`,
        'submitted_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.VERIFIED}' THEN 1 END)`,
        'verified_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.PENDING}' THEN 1 END)`,
        'pending_booths'
      )
      .addSelect(
        `COUNT(CASE WHEN booth.status = '${BoothStatus.INVALID}' THEN 1 END)`,
        'invalid_booths'
      );

    // Apply AC filter if provided
    if (acIds) {
      acStatsQuery = acStatsQuery.where('ac.id IN (:...acIds)', { acIds });
    }

    const ac_stats = await acStatsQuery
      .groupBy('ac.id')
      .addGroupBy('ac.ac_number')
      .addGroupBy('ac.ac_name')
      .addGroupBy('ac.district')
      .orderBy('CAST(ac.ac_number AS INTEGER)', 'ASC')
      .getRawMany();

    // Calculate percentages for AC stats
    const ac_stats_with_percentages = ac_stats.map((ac) => {
      const total = parseInt(ac.total_booths);
      const submitted = parseInt(ac.submitted_booths);
      const verified = parseInt(ac.verified_booths);
      return {
        ac_id: ac.ac_id,
        ac_number: parseInt(ac.ac_number),
        ac_name: ac.ac_name,
        district: ac.district,
        total_booths: total,
        submitted_booths: submitted,
        verified_booths: verified,
        pending_booths: parseInt(ac.pending_booths),
        invalid_booths: parseInt(ac.invalid_booths),
        submission_percentage: total > 0 ? Math.round((submitted / total) * 10000) / 100 : 0,
        verification_percentage: total > 0 ? Math.round((verified / total) * 10000) / 100 : 0,
      };
    });

    // SMS statistics based on OutboundSMS status field
    // Count SMS by their status value, applying AC filter if provided
    let smsStatsQuery = this.outboundSMSRepository
      .createQueryBuilder('sms')
      .select('sms.status', 'status')
      .addSelect('COUNT(*)', 'count');

    // Apply AC filter if provided - join through booth
    if (acIds) {
      smsStatsQuery = smsStatsQuery
        .leftJoin('sms.booth', 'booth')
        .where('booth.ac_id IN (:...acIds)', { acIds });
    }

    const smsStatsRaw = await smsStatsQuery
      .groupBy('sms.status')
      .getRawMany();

    const sms_stats = {
      sent: 0,      // SMS sent successfully
      delivered: 0, // SMS delivered to recipient
      failed: 0,    // SMS failed to send
    };

    // Count SMS by status field
    smsStatsRaw.forEach((s) => {
      const status = s.status;
      const count = parseInt(s.count);

      // Categorize based on SMS status
      if (status === SMSStatus.SENT) {
        sms_stats.sent += count;
      } else if (status === SMSStatus.DELIVERED) {
        sms_stats.delivered += count;
      } else if (status === SMSStatus.FAILED || status === SMSStatus.UNDELIVERED) {
        sms_stats.failed += count;
      }
    });

    // Status distribution
    const status_stats = {
      pending: pending_booths,
      submitted_unverified: acIds
        ? await this.boothRepository.count({ where: { ac_id: In(acIds), status: BoothStatus.SUBMITTED_UNVERIFIED } })
        : await this.boothRepository.count({ where: { status: BoothStatus.SUBMITTED_UNVERIFIED } }),
      verified: verified_booths,
      invalid: invalid_booths,
    };

    // Recent submissions (last 24 hours) - optimized
    const twentyFourHoursAgo = new Date();
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

    let recentSubmissionsQuery = this.boothRepository
      .createQueryBuilder('booth')
      .where('booth.submitted_at >= :since', { since: twentyFourHoursAgo });

    if (acIds) {
      recentSubmissionsQuery = recentSubmissionsQuery.andWhere('booth.ac_id IN (:...acIds)', { acIds });
    }

    const recent_submissions = await recentSubmissionsQuery.getCount();

    let recentVerificationsQuery = this.boothRepository
      .createQueryBuilder('booth')
      .where('booth.verified_at >= :since', { since: twentyFourHoursAgo });

    if (acIds) {
      recentVerificationsQuery = recentVerificationsQuery.andWhere('booth.ac_id IN (:...acIds)', { acIds });
    }

    const recent_verifications = await recentVerificationsQuery.getCount();

    // Booths requiring immediate attention - optimized
    const now = new Date();
    let urgentBoothsQuery = this.boothRepository
      .createQueryBuilder('booth')
      .leftJoin('booth.ac', 'ac')
      .where('booth.status = :status', { status: BoothStatus.PENDING })
      .andWhere('ac.cutoff_at <= :now', { now })
      .andWhere('booth.reminder_cycle >= :cycle', { cycle: 2 });

    if (acIds) {
      urgentBoothsQuery = urgentBoothsQuery.andWhere('booth.ac_id IN (:...acIds)', { acIds });
    }

    const urgent_booths = await urgentBoothsQuery.getCount();

    // Calculate percentage changes from recent activity (last 24 hours)
    const previous_submitted = Math.max(0, submitted_booths - recent_submissions);
    const previous_verified = Math.max(0, verified_booths - recent_verifications);

    const submission_change = previous_submitted > 0
      ? Math.round(((recent_submissions / previous_submitted) * 100) * 100) / 100
      : null; // No meaningful percentage when baseline is zero

    const verification_change = previous_verified > 0
      ? Math.round(((recent_verifications / previous_verified) * 100) * 100) / 100
      : null; // No meaningful percentage when baseline is zero

    const stats = {
      // Overall KPIs
      total_acs,
      total_booths,
      submitted_booths,
      verified_booths,
      pending_booths,
      invalid_booths,
      submission_percentage: Math.round(submission_percentage * 100) / 100,
      verification_percentage: Math.round(verification_percentage * 100) / 100,

      // Recent activity
      recent_submissions,
      recent_verifications,
      urgent_booths,

      // Change percentages (last 24 hours)
      submission_change,
      verification_change,

      // Status distribution
      status_stats,

      // SMS statistics
      sms_stats,

      // AC-wise breakdown
      ac_stats: ac_stats_with_percentages,

      // Timestamp
      generated_at: new Date().toISOString(),
    };

    this.logger.log('Dashboard statistics generated');

    return stats;
  }

  /**
   * Get timeline data for charts (submissions over time) - Optimized
   */
  async getTimeline() {
    const now = new Date();
    const twentyFourHoursAgo = new Date(now);
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

    // Get submissions grouped by hour using SQL
    const submissions_raw = await this.boothRepository
      .createQueryBuilder('booth')
      .select(`DATE_TRUNC('hour', booth.submitted_at)`, 'hour')
      .addSelect('COUNT(*)', 'count')
      .where('booth.submitted_at >= :since', { since: twentyFourHoursAgo })
      .andWhere('booth.submitted_at IS NOT NULL')
      .groupBy(`DATE_TRUNC('hour', booth.submitted_at)`)
      .getRawMany();

    // Get verifications grouped by hour using SQL
    const verifications_raw = await this.boothRepository
      .createQueryBuilder('booth')
      .select(`DATE_TRUNC('hour', booth.verified_at)`, 'hour')
      .addSelect('COUNT(*)', 'count')
      .where('booth.verified_at >= :since', { since: twentyFourHoursAgo })
      .andWhere('booth.verified_at IS NOT NULL')
      .groupBy(`DATE_TRUNC('hour', booth.verified_at)`)
      .getRawMany();

    // Create lookup maps
    const submissionsMap = new Map();
    submissions_raw.forEach((s) => {
      submissionsMap.set(new Date(s.hour).toISOString(), parseInt(s.count));
    });

    const verificationsMap = new Map();
    verifications_raw.forEach((v) => {
      verificationsMap.set(new Date(v.hour).toISOString(), parseInt(v.count));
    });

    // Build timeline array
    const timeline = [];
    for (let i = 23; i >= 0; i--) {
      const hourStart = new Date(now);
      hourStart.setHours(hourStart.getHours() - i);
      hourStart.setMinutes(0, 0, 0);

      const hourKey = hourStart.toISOString();

      timeline.push({
        hour: hourKey,
        submissions: submissionsMap.get(hourKey) || 0,
        verifications: verificationsMap.get(hourKey) || 0,
      });
    }

    return timeline;
  }

  /**
   * Returns empty statistics when no ACs match the filter
   */
  private getEmptyStats() {
    return {
      // Overall KPIs
      total_acs: 0,
      total_booths: 0,
      submitted_booths: 0,
      verified_booths: 0,
      pending_booths: 0,
      invalid_booths: 0,
      submission_percentage: 0,
      verification_percentage: 0,

      // Recent activity
      recent_submissions: 0,
      recent_verifications: 0,
      urgent_booths: 0,

      // Change percentages (last 24 hours)
      submission_change: null,
      verification_change: null,

      // Status distribution
      status_stats: {
        pending: 0,
        submitted_unverified: 0,
        verified: 0,
        invalid: 0,
      },

      // SMS statistics
      sms_stats: {
        sent: 0,
        delivered: 0,
        failed: 0,
      },

      // AC-wise breakdown
      ac_stats: [],

      // Timestamp
      generated_at: new Date().toISOString(),
    };
  }
}
