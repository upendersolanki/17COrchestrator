import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { AdminUser } from '../../../entities/admin-user.entity';
import { AuditLogService } from './audit-log.service';
import { EmailService } from '../../email/email.service';

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly RESET_TOKEN_EXPIRY_HOURS: number;

  constructor(
    @InjectRepository(AdminUser)
    private readonly adminUserRepository: Repository<AdminUser>,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    this.RESET_TOKEN_EXPIRY_HOURS = this.configService.get<number>(
      'security.passwordResetExpiryHours',
      24,
    );
  }

  /**
   * Request a password reset - generates token and sends email
   * @param email User's email address
   * @param ipAddress Client IP for security logging
   * @param userAgent Client user agent
   * @returns Reset token (to be sent via email)
   */
  async requestPasswordReset(
    email: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ token: string; email: string }> {
    // Find user by email
    const user = await this.adminUserRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    // Always return success to prevent email enumeration
    if (!user) {
      this.logger.warn(`Password reset requested for non-existent email: ${email}`);
      await this.auditLogService.logPasswordResetRequested(email, ipAddress, userAgent);

      // Return fake token to prevent timing attacks
      return {
        token: crypto.randomBytes(32).toString('hex'),
        email,
      };
    }

    // Check if account is not deleted
    if (user.deleted_at) {
      this.logger.warn(`Password reset requested for deleted account: ${email}`);
      await this.auditLogService.logPasswordResetRequested(email, ipAddress, userAgent);

      return {
        token: crypto.randomBytes(32).toString('hex'),
        email,
      };
    }

    // Generate secure reset token
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Hash token for storage (prevent token theft if DB is compromised)
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Set expiry time
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + this.RESET_TOKEN_EXPIRY_HOURS);

    // Store hashed token in user record
    user.password_reset_token = hashedToken;
    user.password_reset_expires = expiresAt;

    await this.adminUserRepository.save(user);

    // Log the request
    await this.auditLogService.logPasswordResetRequested(email, ipAddress, userAgent);

    this.logger.log(
      `Password reset token generated for ${email}, expires at ${expiresAt.toISOString()}`,
    );

    // Send password reset email
    await this.emailService.sendPasswordResetEmail(
      user.email,
      resetToken,
      user.name,
    );

    // Return plaintext token (to be sent via email)
    return {
      token: resetToken,
      email: user.email,
    };
  }

  /**
   * Validate a password reset token
   * @param token The reset token
   * @returns The user if token is valid
   */
  async validateResetToken(token: string): Promise<AdminUser> {
    // Hash the provided token
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Find user with matching token
    const user = await this.adminUserRepository.findOne({
      where: { password_reset_token: hashedToken },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    // Check if token has expired
    if (!user.password_reset_expires || user.password_reset_expires < new Date()) {
      // Clear expired token
      user.password_reset_token = null;
      user.password_reset_expires = null;
      await this.adminUserRepository.save(user);

      throw new BadRequestException('Reset token has expired');
    }

    // Check if account is active
    if (user.deleted_at) {
      throw new BadRequestException('Account is no longer active');
    }

    return user;
  }

  /**
   * Reset password using valid token
   * @param token Reset token
   * @param newPassword New password
   * @param ipAddress Client IP for logging
   * @param userAgent Client user agent
   */
  async resetPassword(
    token: string,
    newPassword: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    // Validate token and get user
    const user = await this.validateResetToken(token);

    // Hash new password
    const password_hash = await bcrypt.hash(newPassword, 10);

    // Update password and clear reset token
    user.password_hash = password_hash;
    user.password_reset_token = null;
    user.password_reset_expires = null;

    // Reset failed login attempts (in case account was locked)
    user.failed_login_attempts = 0;
    user.locked_until = null;

    await this.adminUserRepository.save(user);

    // Log password change
    await this.auditLogService.log({
      userId: user.id,
      action: 'password.reset_completed',
      resource: 'admin_users',
      resourceId: user.id,
      ipAddress,
      userAgent,
      metadata: { email: user.email, method: 'reset_token' },
    });

    this.logger.log(`Password successfully reset for user: ${user.email}`);
  }

  /**
   * Change password for authenticated user
   * @param userId User ID
   * @param currentPassword Current password (for verification)
   * @param newPassword New password
   * @param ipAddress Client IP
   * @param userAgent Client user agent
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    // Get user
    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);

    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    // Hash new password
    const password_hash = await bcrypt.hash(newPassword, 10);

    // Update password
    user.password_hash = password_hash;
    await this.adminUserRepository.save(user);

    // Log password change
    await this.auditLogService.logPasswordChanged(
      userId,
      userId,
      ipAddress,
      userAgent,
    );

    this.logger.log(`Password changed for user: ${user.email}`);
  }

  /**
   * Clear expired reset tokens (should be run periodically via cron)
   */
  async cleanupExpiredTokens(): Promise<void> {
    const result = await this.adminUserRepository
      .createQueryBuilder()
      .update(AdminUser)
      .set({
        password_reset_token: null,
        password_reset_expires: null,
      })
      .where('password_reset_expires < :now', { now: new Date() })
      .execute();

    this.logger.log(`Cleaned up ${result.affected || 0} expired password reset tokens`);
  }
}
