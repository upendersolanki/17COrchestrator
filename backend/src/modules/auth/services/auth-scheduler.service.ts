import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InvitationService } from './invitation.service';
import { PasswordResetService } from './password-reset.service';
import { EmailVerificationService } from './email-verification.service';
import { RefreshTokenService } from './refresh-token.service';

@Injectable()
export class AuthSchedulerService {
  private readonly logger = new Logger(AuthSchedulerService.name);

  constructor(
    private readonly invitationService: InvitationService,
    private readonly passwordResetService: PasswordResetService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  /**
   * Cleanup expired invitations
   * Runs daily at 2:00 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleCleanupExpiredInvitations() {
    this.logger.log('Running scheduled cleanup of expired invitations...');
    try {
      const count = await this.invitationService.cleanupExpiredInvitations();
      this.logger.log(`Cleaned up ${count} expired invitations`);
    } catch (error) {
      this.logger.error(
        `Error cleaning up expired invitations: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Cleanup expired password reset tokens
   * Runs daily at 2:30 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleCleanupExpiredPasswordResets() {
    this.logger.log('Running scheduled cleanup of expired password reset tokens...');
    try {
      const count = await this.passwordResetService.cleanupExpiredTokens();
      this.logger.log(`Cleaned up ${count} expired password reset tokens`);
    } catch (error) {
      this.logger.error(
        `Error cleaning up expired password reset tokens: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Cleanup expired email verification tokens
   * Runs daily at 3:00 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleCleanupExpiredEmailVerifications() {
    this.logger.log('Running scheduled cleanup of expired email verification tokens...');
    try {
      const count = await this.emailVerificationService.cleanupExpiredTokens();
      this.logger.log(`Cleaned up ${count} expired email verification tokens`);
    } catch (error) {
      this.logger.error(
        `Error cleaning up expired email verification tokens: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Cleanup expired refresh tokens
   * Runs daily at 3:30 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleCleanupExpiredRefreshTokens() {
    this.logger.log('Running scheduled cleanup of expired refresh tokens...');
    try {
      const count = await this.refreshTokenService.cleanupExpiredTokens();
      this.logger.log(`Cleaned up ${count} expired refresh tokens`);
    } catch (error) {
      this.logger.error(
        `Error cleaning up expired refresh tokens: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Weekly security audit summary
   * Runs every Sunday at 1:00 AM
   */
  @Cron('0 1 * * 0') // Every Sunday at 1:00 AM
  async handleWeeklySecurityAudit() {
    this.logger.log('Running weekly security audit summary...');
    try {
      // This could be expanded to generate reports, send emails, etc.
      this.logger.log('Weekly security audit completed');
    } catch (error) {
      this.logger.error(
        `Error running weekly security audit: ${error.message}`,
        error.stack,
      );
    }
  }
}
