import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  UseGuards,
  Delete,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto, LogoutDto } from './dto/refresh-token.dto';
import {
  RequestPasswordResetDto,
  ResetPasswordDto,
  ChangePasswordDto,
} from './dto/password-reset.dto';
import {
  VerifyEmailDto,
  ResendVerificationDto,
} from './dto/email-verification.dto';
import {
  InviteUserDto,
  AcceptInvitationDto,
  ValidateInvitationDto,
  ResendInvitationDto,
  CancelInvitationDto,
} from './dto/invitation.dto';
import { PasswordResetService } from './services/password-reset.service';
import { EmailVerificationService } from './services/email-verification.service';
import { InvitationService } from './services/invitation.service';
import { Public } from './decorators/public.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { Roles } from './decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

interface RequestWithUser extends Request {
  user: {
    userId: string;
    email: string;
    role: string;
  };
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordResetService: PasswordResetService,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly invitationService: InvitationService,
  ) {
    console.log('AuthController initialized');
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login' })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    schema: {
      properties: {
        access_token: { type: 'string' },
        refresh_token: { type: 'string' },
        user: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string' },
            role: { type: 'string' },
            status: { type: 'string' },
          },
        },
      },
    },
  })
  async login(@Body() loginDto: LoginDto, @Req() req: Request) {
    console.log('Login attempt:', loginDto.email);
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    return this.authService.login(
      loginDto.email,
      loginDto.password,
      ipAddress,
      userAgent,
    );
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed successfully',
    schema: {
      properties: {
        access_token: { type: 'string' },
        refresh_token: { type: 'string' },
      },
    },
  })
  async refresh(@Body() refreshTokenDto: RefreshTokenDto, @Req() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    return this.authService.refreshAccessToken(
      refreshTokenDto.refresh_token,
      ipAddress,
      userAgent,
    );
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout - revoke refresh token' })
  @ApiResponse({
    status: 200,
    description: 'Logged out successfully',
  })
  async logout(
    @Body() logoutDto: LogoutDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    await this.authService.logout(
      logoutDto.refresh_token,
      req.user.userId,
      ipAddress,
      userAgent,
    );

    return { message: 'Logged out successfully' };
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout from all devices' })
  @ApiResponse({
    status: 200,
    description: 'Logged out from all devices successfully',
  })
  async logoutAll(@Req() req: RequestWithUser) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    await this.authService.logoutAll(
      req.user.userId,
      ipAddress,
      userAgent,
    );

    return { message: 'Logged out from all devices successfully' };
  }

  // Password Reset Endpoints

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({
    status: 200,
    description: 'Password reset email sent (if account exists)',
  })
  async forgotPassword(
    @Body() dto: RequestPasswordResetDto,
    @Req() req: Request,
  ) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    // Note: We don't return the token here - it should be sent via email
    // For now, we'll return it in the response (TODO: integrate email service)
    const result = await this.passwordResetService.requestPasswordReset(
      dto.email,
      ipAddress,
      userAgent,
    );

    // TODO: Send email with reset link
    console.log(`Password reset token for ${dto.email}:`, result.token);

    return {
      message: 'If the email exists, a password reset link will be sent',
      // TODO: Remove this in production - only for development
      _dev_token: result.token,
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using token' })
  @ApiResponse({
    status: 200,
    description: 'Password reset successful',
  })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    await this.passwordResetService.resetPassword(
      dto.token,
      dto.newPassword,
      ipAddress,
      userAgent,
    );

    return { message: 'Password has been reset successfully' };
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password (authenticated)' })
  @ApiResponse({
    status: 200,
    description: 'Password changed successfully',
  })
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    await this.passwordResetService.changePassword(
      req.user.userId,
      dto.currentPassword,
      dto.newPassword,
      ipAddress,
      userAgent,
    );

    return { message: 'Password changed successfully' };
  }

  // Email Verification Endpoints

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email using token' })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
  })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    const user = await this.emailVerificationService.verifyEmail(
      dto.token,
      ipAddress,
      userAgent,
    );

    return {
      message: 'Email verified successfully',
      user: {
        id: user.id,
        email: user.email,
        email_verified: user.email_verified,
        status: user.status,
      },
    };
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend email verification' })
  @ApiResponse({
    status: 200,
    description: 'Verification email sent',
  })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    const result = await this.emailVerificationService.resendVerificationEmail(
      dto.email,
    );

    // TODO: Send email with verification link
    console.log(`Verification token for ${dto.email}:`, result.token);

    return {
      message: 'If the email exists and is not verified, a verification link will be sent',
      // TODO: Remove this in production - only for development
      _dev_token: result.token,
    };
  }

  // Invitation Endpoints

  @Post('invite')
  @UseGuards(JwtAuthGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Invite a new user (Admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Invitation sent successfully',
  })
  async inviteUser(@Body() dto: InviteUserDto, @Req() req: RequestWithUser) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    const result = await this.invitationService.inviteUser(
      dto.email,
      dto.name,
      dto.role,
      req.user.userId,
      ipAddress,
      userAgent,
    );

    return {
      message: 'Invitation sent successfully',
      user: result.user,
      // TODO: Remove this in production - only for development
      _dev_token: result.token,
    };
  }

  @Public()
  @Post('validate-invitation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate an invitation token' })
  @ApiResponse({
    status: 200,
    description: 'Invitation is valid',
  })
  async validateInvitation(@Body() dto: ValidateInvitationDto) {
    const user = await this.invitationService.validateInvitationToken(dto.token);

    return {
      message: 'Invitation is valid',
      user: {
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  @Public()
  @Post('accept-invitation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an invitation and set password' })
  @ApiResponse({
    status: 200,
    description: 'Invitation accepted successfully',
  })
  async acceptInvitation(@Body() dto: AcceptInvitationDto, @Req() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('user-agent');

    const user = await this.invitationService.acceptInvitation(
      dto.token,
      dto.password,
      ipAddress,
      userAgent,
    );

    return {
      message: 'Invitation accepted successfully. You can now log in.',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
      },
    };
  }

  @Post('invitations/resend')
  @UseGuards(JwtAuthGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend an invitation (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Invitation resent successfully',
  })
  async resendInvitation(
    @Body() dto: ResendInvitationDto,
    @Req() req: RequestWithUser,
  ) {
    const result = await this.invitationService.resendInvitation(
      dto.userId,
      req.user.userId,
    );

    return {
      message: 'Invitation resent successfully',
      email: result.email,
      // TODO: Remove this in production - only for development
      _dev_token: result.token,
    };
  }

  @Post('invitations/cancel')
  @UseGuards(JwtAuthGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an invitation (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Invitation cancelled successfully',
  })
  async cancelInvitation(
    @Body() dto: CancelInvitationDto,
    @Req() req: RequestWithUser,
  ) {
    await this.invitationService.cancelInvitation(dto.userId, req.user.userId);

    return {
      message: 'Invitation cancelled successfully',
    };
  }

  @Post('invitations/pending')
  @UseGuards(JwtAuthGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get all pending invitations (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'List of pending invitations',
  })
  async getPendingInvitations() {
    const invitations = await this.invitationService.getPendingInvitations();

    return {
      invitations,
      count: invitations.length,
    };
  }

  @Post('users/all')
  @UseGuards(JwtAuthGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'List of all users',
  })
  async getAllUsers() {
    const users = await this.invitationService.getAllUsers();

    return {
      users,
      count: users.length,
    };
  }

  /**
   * Delete a user
   */
  @Delete('users/:id')
  @UseGuards(JwtAuthGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a user (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'User deleted successfully',
  })
  async deleteUser(@Param('id') userId: string, @Req() req: any) {
    await this.invitationService.deleteUser(userId, req.user.sub);

    return {
      message: 'User deleted successfully',
    };
  }
}
