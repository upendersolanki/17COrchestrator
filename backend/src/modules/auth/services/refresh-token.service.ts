import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { RefreshToken } from '../../../entities/refresh-token.entity';
import { AdminUser } from '../../../entities/admin-user.entity';

@Injectable()
export class RefreshTokenService {
  private readonly logger = new Logger(RefreshTokenService.name);

  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Generate a new refresh token for a user
   * @param user The admin user
   * @param deviceInfo Device information (user agent)
   * @param ipAddress Client IP address
   * @returns The generated refresh token (plaintext)
   */
  async generateRefreshToken(
    user: AdminUser,
    deviceInfo?: string,
    ipAddress?: string,
  ): Promise<string> {
    // Generate a secure random token
    const token = crypto.randomBytes(32).toString('base64url');

    // Hash the token for storage (never store plaintext tokens)
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    // Get expiry from config (default 7 days)
    const expiryDays = this.configService.get<number>('security.refreshTokenExpiryDays', 7);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiryDays);

    // Create and save the refresh token
    const refreshToken = this.refreshTokenRepository.create({
      user_id: user.id,
      token_hash: tokenHash,
      device_info: deviceInfo || null,
      ip_address: ipAddress || null,
      expires_at: expiresAt,
      last_used_at: new Date(),
    });

    await this.refreshTokenRepository.save(refreshToken);

    this.logger.log(`Generated refresh token for user ${user.email} from IP ${ipAddress}`);

    return token; // Return plaintext token to be sent to client
  }

  /**
   * Validate a refresh token and return the associated user
   * @param token The plaintext refresh token
   * @returns The refresh token entity with user relation
   */
  async validateRefreshToken(token: string): Promise<RefreshToken> {
    // Hash the provided token to compare with stored hash
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    // Find the token with user relation
    const refreshToken = await this.refreshTokenRepository.findOne({
      where: { token_hash: tokenHash },
      relations: ['user'],
    });

    if (!refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Check if token has expired
    if (refreshToken.expires_at < new Date()) {
      await this.refreshTokenRepository.remove(refreshToken);
      throw new UnauthorizedException('Refresh token has expired');
    }

    // Check if user account is active
    if (refreshToken.user.status !== 'active') {
      throw new UnauthorizedException('User account is not active');
    }

    // Update last used timestamp
    refreshToken.last_used_at = new Date();
    await this.refreshTokenRepository.save(refreshToken);

    this.logger.log(`Validated refresh token for user ${refreshToken.user.email}`);

    return refreshToken;
  }

  /**
   * Rotate refresh token (revoke old one and issue new one)
   * @param oldToken The old refresh token
   * @param deviceInfo Device information
   * @param ipAddress Client IP address
   * @returns New refresh token
   */
  async rotateRefreshToken(
    oldToken: string,
    deviceInfo?: string,
    ipAddress?: string,
  ): Promise<string> {
    // Validate the old token
    const refreshToken = await this.validateRefreshToken(oldToken);

    // Revoke the old token
    await this.revokeRefreshToken(oldToken);

    // Generate a new token
    const newToken = await this.generateRefreshToken(
      refreshToken.user,
      deviceInfo,
      ipAddress,
    );

    this.logger.log(`Rotated refresh token for user ${refreshToken.user.email}`);

    return newToken;
  }

  /**
   * Revoke a specific refresh token
   * @param token The plaintext refresh token
   */
  async revokeRefreshToken(token: string): Promise<void> {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const refreshToken = await this.refreshTokenRepository.findOne({
      where: { token_hash: tokenHash },
    });

    if (refreshToken) {
      await this.refreshTokenRepository.remove(refreshToken);
      this.logger.log(`Revoked refresh token`);
    }
  }

  /**
   * Revoke all refresh tokens for a user (logout from all devices)
   * @param userId The user ID
   */
  async revokeAllUserTokens(userId: string): Promise<void> {
    const result = await this.refreshTokenRepository.delete({ user_id: userId });

    this.logger.log(`Revoked ${result.affected || 0} refresh tokens for user ${userId}`);
  }

  /**
   * Clean up expired refresh tokens (should be run periodically)
   */
  async cleanupExpiredTokens(): Promise<void> {
    const result = await this.refreshTokenRepository.delete({
      expires_at: LessThan(new Date()),
    });

    this.logger.log(`Cleaned up ${result.affected || 0} expired refresh tokens`);
  }

  /**
   * Get all active sessions for a user
   * @param userId The user ID
   * @returns List of active refresh tokens
   */
  async getUserSessions(userId: string): Promise<RefreshToken[]> {
    return this.refreshTokenRepository.find({
      where: { user_id: userId },
      order: { last_used_at: 'DESC' },
    });
  }

  /**
   * Revoke a specific session by ID
   * @param userId The user ID (for authorization)
   * @param sessionId The refresh token ID
   */
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const result = await this.refreshTokenRepository.delete({
      id: sessionId,
      user_id: userId,
    });

    if (result.affected === 0) {
      throw new UnauthorizedException('Session not found or unauthorized');
    }

    this.logger.log(`User ${userId} revoked session ${sessionId}`);
  }
}
