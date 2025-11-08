import { Injectable, UnauthorizedException, Logger, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { AdminUser, AdminUserStatus } from '../../entities/admin-user.entity';
import { RefreshTokenService } from './services/refresh-token.service';
import { AuditLogService } from './services/audit-log.service';
import { EmailVerificationService } from './services/email-verification.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly MAX_LOGIN_ATTEMPTS: number;
  private readonly LOCKOUT_DURATION_MINUTES: number;

  constructor(
    @InjectRepository(AdminUser)
    private readonly adminUserRepository: Repository<AdminUser>,
    private readonly jwtService: JwtService,
    private readonly refreshTokenService: RefreshTokenService,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService,
    private readonly emailVerificationService: EmailVerificationService,
  ) {
    this.MAX_LOGIN_ATTEMPTS = this.configService.get<number>('security.maxLoginAttempts', 5);
    this.LOCKOUT_DURATION_MINUTES = this.configService.get<number>('security.lockoutDurationMinutes', 30);
  }

  /**
   * Check if account is currently locked
   * @param user The admin user
   * @returns true if locked, false otherwise
   */
  private isAccountLocked(user: AdminUser): boolean {
    if (!user.locked_until) {
      return false;
    }

    // Check if lockout period has expired
    if (user.locked_until < new Date()) {
      return false;
    }

    return true;
  }

  /**
   * Handle failed login attempt - increment counter and potentially lock account
   * @param user The admin user
   * @param ipAddress Client IP address
   * @param userAgent Client user agent
   */
  private async handleFailedLoginAttempt(
    user: AdminUser,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    user.failed_login_attempts += 1;

    // Lock account if max attempts reached
    if (user.failed_login_attempts >= this.MAX_LOGIN_ATTEMPTS) {
      const lockedUntil = new Date();
      lockedUntil.setMinutes(lockedUntil.getMinutes() + this.LOCKOUT_DURATION_MINUTES);
      user.locked_until = lockedUntil;

      await this.adminUserRepository.save(user);

      // Log account locked event
      await this.auditLogService.logAccountLocked(
        user.id,
        user.failed_login_attempts,
        lockedUntil,
        ipAddress,
        userAgent,
      );

      this.logger.warn(
        `Account locked for user ${user.email} due to ${user.failed_login_attempts} failed attempts. Locked until ${lockedUntil.toISOString()}`,
      );
    } else {
      await this.adminUserRepository.save(user);
      this.logger.warn(
        `Failed login attempt ${user.failed_login_attempts}/${this.MAX_LOGIN_ATTEMPTS} for user ${user.email}`,
      );
    }
  }

  /**
   * Reset failed login attempts on successful login
   * @param user The admin user
   */
  private async resetFailedLoginAttempts(user: AdminUser): Promise<void> {
    if (user.failed_login_attempts > 0 || user.locked_until) {
      user.failed_login_attempts = 0;
      user.locked_until = null;
      await this.adminUserRepository.save(user);
    }
  }

  async validateUser(email: string, password: string): Promise<AdminUser | null> {
    console.log(`Attempting to validate user: ${email}`);
    const user = await this.adminUserRepository.findOne({ where: { email } });

    if (!user) {
      console.log(`User not found: ${email}`);
      return null;
    }

    console.log(`User found, checking password. Hash: ${user.password_hash.substring(0, 20)}...`);
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    console.log(`Password valid: ${isPasswordValid}`);

    if (!isPasswordValid) {
      return null;
    }

    return user;
  }

  async login(
    email: string,
    password: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{
    access_token: string;
    refresh_token: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
      status: string;
    };
  }> {
    // Find user by email
    const user = await this.adminUserRepository.findOne({ where: { email } });

    if (!user) {
      // Log failed login attempt
      await this.auditLogService.logLoginFailed(
        email,
        'User not found',
        ipAddress,
        userAgent,
      );
      throw new UnauthorizedException('Invalid email or password');
    }

    // Check if account is locked
    if (this.isAccountLocked(user)) {
      const remainingMinutes = Math.ceil(
        (user.locked_until!.getTime() - Date.now()) / (1000 * 60),
      );
      await this.auditLogService.logLoginFailed(
        email,
        'Account locked',
        ipAddress,
        userAgent,
      );
      throw new UnauthorizedException(
        `Account is locked due to multiple failed login attempts. Try again in ${remainingMinutes} minutes.`,
      );
    }

    // Check if account is active
    if (user.status !== AdminUserStatus.ACTIVE) {
      await this.auditLogService.logLoginFailed(
        email,
        `Account status: ${user.status}`,
        ipAddress,
        userAgent,
      );
      throw new UnauthorizedException(
        `Account is ${user.status}. Please contact an administrator.`,
      );
    }

    // Validate password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      await this.handleFailedLoginAttempt(user, ipAddress, userAgent);
      await this.auditLogService.logLoginFailed(
        email,
        'Invalid password',
        ipAddress,
        userAgent,
      );
      throw new UnauthorizedException('Invalid email or password');
    }

    // Reset failed login attempts
    await this.resetFailedLoginAttempts(user);

    // Update last login timestamp
    user.last_login_at = new Date();
    await this.adminUserRepository.save(user);

    // Generate access token
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const access_token = this.jwtService.sign(payload);

    // Generate refresh token
    const refresh_token = await this.refreshTokenService.generateRefreshToken(
      user,
      userAgent,
      ipAddress,
    );

    // Log successful login
    await this.auditLogService.logLoginSuccess(user.id, user.email, ipAddress, userAgent);

    this.logger.log(`User logged in: ${user.email} from IP ${ipAddress}`);

    return {
      access_token,
      refresh_token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    };
  }

  /**
   * Refresh access token using refresh token
   * @param refreshToken The refresh token
   * @param ipAddress Client IP address
   * @param userAgent Client user agent
   * @returns New access token and refresh token
   */
  async refreshAccessToken(
    refreshToken: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ access_token: string; refresh_token: string }> {
    // Validate and rotate refresh token
    const newRefreshToken = await this.refreshTokenService.rotateRefreshToken(
      refreshToken,
      userAgent,
      ipAddress,
    );

    // Get the user from the validated token
    const tokenData = await this.refreshTokenService.validateRefreshToken(newRefreshToken);

    // Generate new access token
    const payload = {
      sub: tokenData.user.id,
      email: tokenData.user.email,
      role: tokenData.user.role,
    };
    const access_token = this.jwtService.sign(payload);

    this.logger.log(`Access token refreshed for user: ${tokenData.user.email}`);

    return {
      access_token,
      refresh_token: newRefreshToken,
    };
  }

  /**
   * Logout - revoke refresh token
   * @param refreshToken The refresh token to revoke
   * @param userId User ID for audit logging
   * @param ipAddress Client IP address
   * @param userAgent Client user agent
   */
  async logout(
    refreshToken: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.refreshTokenService.revokeRefreshToken(refreshToken);
    await this.auditLogService.logLogout(userId, ipAddress, userAgent);
    this.logger.log(`User ${userId} logged out from IP ${ipAddress}`);
  }

  /**
   * Logout from all devices - revoke all refresh tokens
   * @param userId User ID
   * @param ipAddress Client IP address
   * @param userAgent Client user agent
   */
  async logoutAll(
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    const sessions = await this.refreshTokenService.getUserSessions(userId);
    const sessionCount = sessions.length;

    await this.refreshTokenService.revokeAllUserTokens(userId);
    await this.auditLogService.logLogoutAll(userId, sessionCount, ipAddress, userAgent);

    this.logger.log(`User ${userId} logged out from all devices (${sessionCount} sessions)`);
  }

  async createUser(name: string, email: string, password: string, role: string) {
    const existingUser = await this.adminUserRepository.findOne({ where: { email } });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    const password_hash = await bcrypt.hash(password, 10);

    const user = this.adminUserRepository.create({
      name,
      email,
      password_hash,
      role: role as any,
      status: AdminUserStatus.PENDING, // User starts as pending until email is verified
    });

    await this.adminUserRepository.save(user);

    this.logger.log(`User created: ${email}`);

    // Send email verification
    try {
      await this.emailVerificationService.sendVerificationEmail(user.id);
      this.logger.log(`Verification email sent to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send verification email to ${email}: ${error.message}`);
      // Don't fail user creation if email sending fails
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    };
  }

  async updatePassword(userId: string, newPassword: string) {
    const password_hash = await bcrypt.hash(newPassword, 10);

    await this.adminUserRepository.update(userId, { password_hash });

    this.logger.log(`Password updated for user: ${userId}`);
  }

  async findUserById(id: string): Promise<AdminUser | null> {
    return this.adminUserRepository.findOne({ where: { id } });
  }
}
