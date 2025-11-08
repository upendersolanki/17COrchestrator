import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { AdminUser, AdminUserStatus, AdminRole } from '../../../entities/admin-user.entity';
import { AuditLogService } from './audit-log.service';
import { EmailService } from '../../email/email.service';

@Injectable()
export class InvitationService {
  private readonly logger = new Logger(InvitationService.name);
  private readonly INVITATION_TOKEN_EXPIRY_DAYS: number;

  constructor(
    @InjectRepository(AdminUser)
    private readonly adminUserRepository: Repository<AdminUser>,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    this.INVITATION_TOKEN_EXPIRY_DAYS = this.configService.get<number>(
      'security.invitationExpiryDays',
      7,
    );
  }

  /**
   * Invite a new user - creates a pending user and sends invitation email
   * @param email User's email address
   * @param name User's name
   * @param role User's role
   * @param invitedBy ID of the admin who is inviting
   * @param ipAddress Client IP for security logging
   * @param userAgent Client user agent
   * @returns Invitation token and user details
   */
  async inviteUser(
    email: string,
    name: string,
    role: AdminRole,
    invitedBy: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{
    token: string;
    user: {
      id: string;
      email: string;
      name: string;
      role: AdminRole;
    };
  }> {
    // Check if user already exists
    const existingUser = await this.adminUserRepository.findOne({
      where: { email: email.toLowerCase() },
    });

    if (existingUser && !existingUser.deleted_at) {
      throw new BadRequestException('User with this email already exists');
    }

    // Get inviter details for email
    const inviter = await this.adminUserRepository.findOne({
      where: { id: invitedBy },
    });

    if (!inviter) {
      throw new BadRequestException('Inviter not found');
    }

    // Generate secure invitation token
    const invitationToken = crypto.randomBytes(32).toString('hex');

    // Set expiry time
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.INVITATION_TOKEN_EXPIRY_DAYS);

    // Create user with pending status and temporary password
    const tempPassword = crypto.randomBytes(16).toString('hex');
    const password_hash = await bcrypt.hash(tempPassword, 10);

    const user = this.adminUserRepository.create({
      name,
      email: email.toLowerCase(),
      password_hash, // Temporary password, will be changed on invitation acceptance
      role,
      status: AdminUserStatus.PENDING,
      invitation_token: invitationToken,
      invitation_expires: expiresAt,
      invited_by: invitedBy,
      email_verified: false, // Will be set to true on invitation acceptance
    });

    await this.adminUserRepository.save(user);

    // Log the invitation
    await this.auditLogService.log({
      userId: invitedBy,
      action: 'user.invited',
      resource: 'admin_users',
      resourceId: user.id,
      metadata: {
        invitedEmail: email,
        invitedName: name,
        role,
      },
      ipAddress,
      userAgent,
    });

    this.logger.log(
      `User ${email} invited by ${inviter.email}, invitation expires at ${expiresAt.toISOString()}`,
    );

    // Send invitation email
    await this.emailService.sendInvitationEmail(
      email,
      invitationToken,
      inviter.name,
      role,
    );

    return {
      token: invitationToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  /**
   * Validate an invitation token
   * @param token Invitation token
   * @returns User details if valid
   */
  async validateInvitationToken(token: string): Promise<AdminUser> {
    const user = await this.adminUserRepository.findOne({
      where: { invitation_token: token },
    });

    if (!user) {
      throw new BadRequestException('Invalid invitation token');
    }

    // Check if token has expired
    if (!user.invitation_expires || user.invitation_expires < new Date()) {
      throw new BadRequestException('Invitation token has expired');
    }

    // Check if already accepted
    if (user.status === AdminUserStatus.ACTIVE && user.email_verified) {
      throw new BadRequestException('Invitation has already been accepted');
    }

    return user;
  }

  /**
   * Accept an invitation - set password and activate account
   * @param token Invitation token
   * @param password New password
   * @param ipAddress Client IP for security logging
   * @param userAgent Client user agent
   * @returns The activated user
   */
  async acceptInvitation(
    token: string,
    password: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AdminUser> {
    // Validate token
    const user = await this.validateInvitationToken(token);

    // Hash the new password
    const password_hash = await bcrypt.hash(password, 10);

    // Update user - set password, activate, verify email, clear token
    user.password_hash = password_hash;
    user.status = AdminUserStatus.ACTIVE;
    user.email_verified = true;
    user.invitation_token = null;
    user.invitation_expires = null;

    await this.adminUserRepository.save(user);

    // Log the acceptance
    await this.auditLogService.log({
      userId: user.id,
      action: 'user.invitation_accepted',
      resource: 'admin_users',
      resourceId: user.id,
      metadata: { email: user.email },
      ipAddress,
      userAgent,
    });

    this.logger.log(`User ${user.email} accepted invitation and activated account`);

    return user;
  }

  /**
   * Resend an invitation email
   * @param userId User ID
   * @param resendBy ID of admin resending the invitation
   * @returns New invitation token
   */
  async resendInvitation(
    userId: string,
    resendBy: string,
  ): Promise<{ token: string; email: string }> {
    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.status === AdminUserStatus.ACTIVE && user.email_verified) {
      throw new BadRequestException('User has already accepted the invitation');
    }

    // Get admin who is resending
    const admin = await this.adminUserRepository.findOne({
      where: { id: resendBy },
    });

    if (!admin) {
      throw new BadRequestException('Admin not found');
    }

    // Generate new invitation token
    const invitationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.INVITATION_TOKEN_EXPIRY_DAYS);

    user.invitation_token = invitationToken;
    user.invitation_expires = expiresAt;

    await this.adminUserRepository.save(user);

    // Log the resend
    await this.auditLogService.log({
      userId: resendBy,
      action: 'user.invitation_resent',
      resource: 'admin_users',
      resourceId: user.id,
      metadata: { email: user.email },
    });

    this.logger.log(`Invitation resent for ${user.email} by ${admin.email}`);

    // Send invitation email
    await this.emailService.sendInvitationEmail(
      user.email,
      invitationToken,
      admin.name,
      user.role,
    );

    return {
      token: invitationToken,
      email: user.email,
    };
  }

  /**
   * Cancel/revoke an invitation
   * @param userId User ID
   * @param cancelledBy ID of admin cancelling the invitation
   * @returns void
   */
  async cancelInvitation(userId: string, cancelledBy: string): Promise<void> {
    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.status === AdminUserStatus.ACTIVE && user.email_verified) {
      throw new BadRequestException('Cannot cancel an accepted invitation');
    }

    // Soft delete the user (or you could hard delete if preferred)
    user.deleted_at = new Date();
    user.invitation_token = null;
    user.invitation_expires = null;

    await this.adminUserRepository.save(user);

    // Log the cancellation
    await this.auditLogService.log({
      userId: cancelledBy,
      action: 'user.invitation_cancelled',
      resource: 'admin_users',
      resourceId: user.id,
      metadata: { email: user.email },
    });

    this.logger.log(`Invitation cancelled for ${user.email}`);
  }

  /**
   * Get all pending invitations
   * @returns List of pending invitations
   */
  async getPendingInvitations(): Promise<
    Array<{
      id: string;
      email: string;
      name: string;
      role: AdminRole;
      invitedBy: string | null;
      invitationExpires: Date | null;
      createdAt: Date;
    }>
  > {
    const pendingUsers = await this.adminUserRepository.find({
      where: {
        status: AdminUserStatus.PENDING,
        email_verified: false,
      },
      order: {
        created_at: 'DESC',
      },
    });

    return pendingUsers
      .filter((user) => user.invitation_token) // Only include users with invitation tokens
      .map((user) => ({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        invitedBy: user.invited_by,
        invitationExpires: user.invitation_expires,
        createdAt: user.created_at,
      }));
  }

  /**
   * Clean up expired invitations
   */
  async cleanupExpiredInvitations(): Promise<number> {
    const expiredUsers = await this.adminUserRepository.find({
      where: {
        status: AdminUserStatus.PENDING,
        email_verified: false,
      },
    });

    const now = new Date();
    const toDelete = expiredUsers.filter(
      (user) =>
        user.invitation_expires &&
        user.invitation_expires < now &&
        user.invitation_token,
    );

    if (toDelete.length > 0) {
      // Soft delete expired invitations
      await this.adminUserRepository.softRemove(toDelete);
      this.logger.log(`Cleaned up ${toDelete.length} expired invitations`);
    }

    return toDelete.length;
  }

  /**
   * Get all users with their details
   */
  async getAllUsers(): Promise<
    Array<{
      id: string;
      email: string;
      name: string;
      role: AdminRole;
      status: AdminUserStatus;
      emailVerified: boolean;
      createdAt: Date;
      lastLogin: Date | null;
      invitedBy: string | null;
      invitationExpires: Date | null;
    }>
  > {
    const users = await this.adminUserRepository.find({
      select: [
        'id',
        'email',
        'name',
        'role',
        'status',
        'email_verified',
        'created_at',
        'last_login_at',
        'invited_by',
        'invitation_expires',
      ],
      order: {
        created_at: 'DESC',
      },
    });

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      emailVerified: user.email_verified,
      createdAt: user.created_at,
      lastLogin: user.last_login_at,
      invitedBy: user.invited_by,
      invitationExpires: user.invitation_expires,
    }));
  }

  /**
   * Delete a user
   */
  async deleteUser(userId: string, requestingUserId: string): Promise<void> {
    // Prevent users from deleting themselves
    if (userId === requestingUserId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const user = await this.adminUserRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Delete the user
    await this.adminUserRepository.remove(user);

    this.logger.log(`User ${user.email} deleted by user ${requestingUserId}`);
  }
}
