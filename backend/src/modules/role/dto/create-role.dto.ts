import { IsString, IsOptional, IsBoolean, IsInt } from 'class-validator';

export class CreateRoleDto {
  @IsString()
  role_key: string;

  @IsString()
  role_name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;
}
