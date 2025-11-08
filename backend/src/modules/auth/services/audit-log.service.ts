import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../../../entities/audit-log.entity';

export enum AuditAction {
  // Authentication events
  LOGIN_SUCCESS = 'login.success',
  LOGIN_FAILED = 'login.failed',
  LOGOUT = 'logout',
  LOGOUT_ALL = 'logout.all',
  REFRESH_TOKEN = 'token.refresh',
  TOKEN_REVOKED = 'token.revoked',

  // Account events
  USER_CREATED = 'user.created',
  USER_UPDATED = 'user.updated',
  USER_DELETED = 'user.deleted',
  USER_SUSPENDED = 'user.suspended',
  USER_ACTIVATED = 'user.activated',

  // Password events
  PASSWORD_CHANGED = 'password.changed',
  PASSWORD_RESET_REQUESTED = 'password.reset_requested',
  PASSWORD_RESET_COMPLETED = 'password.reset_completed',

  // Email events
  EMAIL_VERIFICATION_SENT = 'email.verification_sent',
  EMAIL_VERIFIED = 'email.verified',

  // Role and permission events
  ROLE_CHANGED = 'role.changed',
  PERMISSIONS_CHANGED = 'permissions.changed',

  // Invitation events
  INVITATION_SENT = 'invitation.sent',
  INVITATION_ACCEPTED = 'invitation.accepted',
  INVITATION_REVOKED = 'invitation.revoked',

  // Security events
  ACCOUNT_LOCKED = 'account.locked',
  ACCOUNT_UNLOCKED = 'account.unlocked',
  FAILED_LOGIN_ATTEMPTS_RESET = 'failed_attempts.reset',
  TWO_FACTOR_ENABLED = '2fa.enabled',
  TWO_FACTOR_DISABLED = '2fa.disabled',
}

export interface AuditLogOptions {
  userId?: string;
  action: AuditAction | string;
  resource?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  /**
   * Create an audit log entry
   * @param options Audit log options
   */
  async log(options: AuditLogOptions): Promise<void> {
    try {
      const auditLog = this.auditLogRepository.create({
        user_id: options.userId || null,
        action: options.action,
        resource: options.resource || null,
        resource_id: options.resourceId || null,
        ip_address: options.ipAddress || null,
        user_agent: options.userAgent || null,
        metadata: options.metadata || null,
      });

      await this.auditLogRepository.save(auditLog);

      this.logger.debug(
        `Audit log created: ${options.action} by ${options.userId || 'system'}`,
      );
    } catch (error) {
      // Don't throw errors from audit logging - log them instead
      this.logger.error(`Failed to create audit log: ${error.message}`);
    }
  }

  /**
   * Log successful login
   */
  async logLoginSuccess(
    userId: string,
    email: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId,
      action: AuditAction.LOGIN_SUCCESS,
      resource: 'admin_users',
      resourceId: userId,
      ipAddress,
      userAgent,
      metadata: { email },
    });
  }

  /**
   * Log failed login attempt
   */
  async logLoginFailed(
    email: string,
    reason: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      action: AuditAction.LOGIN_FAILED,
      resource: 'admin_users',
      ipAddress,
      userAgent,
      metadata: { email, reason },
    });
  }

  /**
   * Log logout event
   */
  async logLogout(
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId,
      action: AuditAction.LOGOUT,
      ipAddress,
      userAgent,
    });
  }

  /**
   * Log logout from all devices
   */
  async logLogoutAll(
    userId: string,
    sessionCount: number,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId,
      action: AuditAction.LOGOUT_ALL,
      ipAddress,
      userAgent,
      metadata: { sessions_revoked: sessionCount },
    });
  }

  /**
   * Log password change
   */
  async logPasswordChanged(
    userId: string,
    initiatedBy: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId: initiatedBy,
      action: AuditAction.PASSWORD_CHANGED,
      resource: 'admin_users',
      resourceId: userId,
      ipAddress,
      userAgent,
      metadata: { target_user: userId, self_initiated: userId === initiatedBy },
    });
  }

  /**
   * Log password reset request
   */
  async logPasswordResetRequested(
    email: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      action: AuditAction.PASSWORD_RESET_REQUESTED,
      resource: 'admin_users',
      ipAddress,
      userAgent,
      metadata: { email },
    });
  }

  /**
   * Log account locked due to failed attempts
   */
  async logAccountLocked(
    userId: string,
    failedAttempts: number,
    lockedUntil: Date,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId,
      action: AuditAction.ACCOUNT_LOCKED,
      resource: 'admin_users',
      resourceId: userId,
      ipAddress,
      userAgent,
      metadata: {
        failed_attempts: failedAttempts,
        locked_until: lockedUntil.toISOString(),
      },
    });
  }

  /**
   * Log role change
   */
  async logRoleChanged(
    userId: string,
    oldRole: string,
    newRole: string,
    changedBy: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId: changedBy,
      action: AuditAction.ROLE_CHANGED,
      resource: 'admin_users',
      resourceId: userId,
      ipAddress,
      userAgent,
      metadata: {
        target_user: userId,
        old_role: oldRole,
        new_role: newRole,
      },
    });
  }

  /**
   * Log user status change
   */
  async logUserStatusChanged(
    userId: string,
    oldStatus: string,
    newStatus: string,
    changedBy: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    const action = newStatus === 'suspended'
      ? AuditAction.USER_SUSPENDED
      : newStatus === 'active'
      ? AuditAction.USER_ACTIVATED
      : AuditAction.USER_UPDATED;

    await this.log({
      userId: changedBy,
      action,
      resource: 'admin_users',
      resourceId: userId,
      ipAddress,
      userAgent,
      metadata: {
        target_user: userId,
        old_status: oldStatus,
        new_status: newStatus,
      },
    });
  }

  /**
   * Log invitation sent
   */
  async logInvitationSent(
    email: string,
    role: string,
    invitedBy: string,
    invitationId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      userId: invitedBy,
      action: AuditAction.INVITATION_SENT,
      resource: 'invitations',
      resourceId: invitationId,
      ipAddress,
      userAgent,
      metadata: { email, role },
    });
  }

  /**
   * Get audit logs for a specific user
   */
  async getUserAuditLogs(
    userId: string,
    limit: number = 100,
    offset: number = 0,
  ): Promise<{ logs: AuditLog[]; total: number }> {
    const [logs, total] = await this.auditLogRepository.findAndCount({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
      take: limit,
      skip: offset,
    });

    return { logs, total };
  }

  /**
   * Get recent audit logs with filters
   */
  async getAuditLogs(options: {
    action?: string;
    resource?: string;
    userId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    const queryBuilder = this.auditLogRepository.createQueryBuilder('audit_log');

    if (options.action) {
      queryBuilder.andWhere('audit_log.action = :action', { action: options.action });
    }

    if (options.resource) {
      queryBuilder.andWhere('audit_log.resource = :resource', { resource: options.resource });
    }

    if (options.userId) {
      queryBuilder.andWhere('audit_log.user_id = :userId', { userId: options.userId });
    }

    queryBuilder
      .orderBy('audit_log.created_at', 'DESC')
      .take(options.limit || 100)
      .skip(options.offset || 0);

    const [logs, total] = await queryBuilder.getManyAndCount();

    return { logs, total };
  }
}
