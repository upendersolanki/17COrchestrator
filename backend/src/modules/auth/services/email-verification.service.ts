import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { AdminUser, AdminUserStatus } from '../../../entities/admin-user.entity';
import { AuditLogService } from './audit-log.service';
import { EmailService } from '../../email/email.service';

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  private readonly VERIFICATION_TOKEN_EXPIRY_HOURS: number;

  constructor(
    @InjectRepository(AdminUser)
    private readonly adminUserRepository: Repository<AdminUser>,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    this.VERIFICATION_TOKEN_EXPIRY_HOURS = this.configService.get<number>(
      'security.emailVerificationExpiryHours',
      48,
    );
  }

  /**
   * Generate and send email verification token
   * @param userId User ID
   * @returns Verification token (to be sent via email)
   */
  async sendVerificationEmail(userId: string): Promise<{
    token: string;
    email: string;
    expiresAt: Date;
  }> {
    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Check if already verified
    if (user.email_verified) {
      throw new BadRequestException('Email is already verified');
    }

    // Generate secure verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');

    // Set expiry time
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + this.VERIFICATION_TOKEN_EXPIRY_HOURS);

    // Store token in user record (no hashing needed as it's time-limited)
    user.email_verification_token = verificationToken;
    user.email_verification_expires = expiresAt;

    await this.adminUserRepository.save(user);

    // Log the action
    await this.auditLogService.log({
      userId: user.id,
      action: 'email.verification_sent',
      resource: 'admin_users',
      resourceId: user.id,
      metadata: { email: user.email },
    });

    this.logger.log(
      `Verification email sent to ${user.email}, expires at ${expiresAt.toISOString()}`,
    );

    // Send verification email
    await this.emailService.sendVerificationEmail(
      user.email,
      verificationToken,
      user.name,
    );

    return {
      token: verificationToken,
      email: user.email,
      expiresAt,
    };
  }

  /**
   * Resend verification email (with rate limiting check)
   * @param email User's email
   * @returns Verification token
   */
  async resendVerificationEmail(email: string): Promise<{
    token: string;
    email: string;
  }> {
    const user = await this.adminUserRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      // Don't reveal if email exists
      this.logger.warn(`Verification resend requested for non-existent email: ${email}`);
      throw new BadRequestException('If the email exists, a verification link will be sent');
    }

    // Check if already verified
    if (user.email_verified) {
      throw new BadRequestException('Email is already verified');
    }

    // Check if there's a recent token (prevent spam)
    if (
      user.email_verification_expires &&
      user.email_verification_expires > new Date()
    ) {
      const minutesRemaining = Math.ceil(
        (user.email_verification_expires.getTime() - Date.now()) / (1000 * 60),
      );

      // If token is still valid for more than 30 minutes, don't resend
      if (minutesRemaining > 30) {
        throw new BadRequestException(
          'A verification email was recently sent. Please check your inbox',
        );
      }
    }

    // Generate new token
    const result = await this.sendVerificationEmail(user.id);

    return {
      token: result.token,
      email: result.email,
    };
  }

  /**
   * Verify email using token
   * @param token Verification token
   * @param ipAddress Client IP
   * @param userAgent Client user agent
   * @returns The verified user
   */
  async verifyEmail(
    token: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AdminUser> {
    // Find user with matching token
    const user = await this.adminUserRepository.findOne({
      where: { email_verification_token: token },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    // Check if token has expired
    if (
      !user.email_verification_expires ||
      user.email_verification_expires < new Date()
    ) {
      throw new BadRequestException('Verification token has expired');
    }

    // Check if already verified
    if (user.email_verified) {
      throw new BadRequestException('Email is already verified');
    }

    // Mark email as verified
    user.email_verified = true;
    user.email_verification_token = null;
    user.email_verification_expires = null;

    // If user was in pending status, activate them
    if (user.status === AdminUserStatus.PENDING) {
      user.status = AdminUserStatus.ACTIVE;
    }

    await this.adminUserRepository.save(user);

    // Log the verification
    await this.auditLogService.log({
      userId: user.id,
      action: 'email.verified',
      resource: 'admin_users',
      resourceId: user.id,
      ipAddress,
      userAgent,
      metadata: { email: user.email },
    });

    this.logger.log(`Email verified for user: ${user.email}`);

    return user;
  }

  /**
   * Check if a user's email is verified
   * @param userId User ID
   * @returns true if verified
   */
  async isEmailVerified(userId: string): Promise<boolean> {
    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
      select: ['id', 'email_verified'],
    });

    return user?.email_verified || false;
  }

  /**
   * Clean up expired verification tokens (should be run periodically via cron)
   */
  async cleanupExpiredTokens(): Promise<void> {
    const result = await this.adminUserRepository
      .createQueryBuilder()
      .update(AdminUser)
      .set({
        email_verification_token: null,
        email_verification_expires: null,
      })
      .where('email_verification_expires < :now', { now: new Date() })
      .andWhere('email_verified = :verified', { verified: false })
      .execute();

    this.logger.log(
      `Cleaned up ${result.affected || 0} expired email verification tokens`,
    );
  }

  /**
   * Mark email as verified (for admin use)
   * @param userId User ID
   * @param adminId Admin performing the action
   */
  async adminVerifyEmail(userId: string, adminId: string): Promise<void> {
    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.email_verified) {
      throw new BadRequestException('Email is already verified');
    }

    user.email_verified = true;
    user.email_verification_token = null;
    user.email_verification_expires = null;

    // Activate if pending
    if (user.status === AdminUserStatus.PENDING) {
      user.status = AdminUserStatus.ACTIVE;
    }

    await this.adminUserRepository.save(user);

    // Log admin action
    await this.auditLogService.log({
      userId: adminId,
      action: 'email.verified',
      resource: 'admin_users',
      resourceId: userId,
      metadata: {
        email: user.email,
        verified_by: 'admin',
        admin_id: adminId,
      },
    });

    this.logger.log(`Email manually verified for user ${user.email} by admin ${adminId}`);
  }
}
