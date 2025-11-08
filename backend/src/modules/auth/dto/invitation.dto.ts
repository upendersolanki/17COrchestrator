import { IsNotEmpty, IsEmail, IsString, IsEnum, MinLength, Matches } from 'class-validator';
import { AdminRole } from '../../../entities/admin-user.entity';

export class InviteUserDto {
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEnum(AdminRole, { message: 'Role must be one of: admin, verifier, viewer' })
  role: AdminRole;
}

export class AcceptInvitationDto {
  @IsNotEmpty()
  @IsString()
  token: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password: string;
}

export class ValidateInvitationDto {
  @IsNotEmpty()
  @IsString()
  token: string;
}

export class ResendInvitationDto {
  @IsNotEmpty()
  @IsString()
  userId: string;
}

export class CancelInvitationDto {
  @IsNotEmpty()
  @IsString()
  userId: string;
}
