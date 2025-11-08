import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { LanguageService } from './language.service';
import { CreateLanguageDto } from './dto/create-language.dto';
import { UpdateLanguageDto } from './dto/update-language.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AdminRole } from '../../entities/admin-user.entity';

@ApiTags('languages')
@ApiBearerAuth()
@Controller('languages')
@UseGuards(JwtAuthGuard)
export class LanguageController {
  constructor(private readonly languageService: LanguageService) {}

  @Post()
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new language' })
  @ApiResponse({ status: 201, description: 'Language created successfully' })
  create(@Body() createLanguageDto: CreateLanguageDto) {
    return this.languageService.create(createLanguageDto);
  }

  @Get()
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get all languages' })
  @ApiResponse({ status: 200, description: 'List of all languages' })
  findAll() {
    return this.languageService.findAll();
  }

  @Get('active')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get all active languages' })
  @ApiResponse({ status: 200, description: 'List of active languages' })
  findAllActive() {
    return this.languageService.findAllActive();
  }

  @Get(':id')
  @Roles(AdminRole.ADMIN, AdminRole.VERIFIER, AdminRole.VIEWER)
  @ApiOperation({ summary: 'Get a language by ID' })
  @ApiResponse({ status: 200, description: 'Language found' })
  findOne(@Param('id') id: string) {
    return this.languageService.findOne(id);
  }

  @Patch(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update a language' })
  @ApiResponse({ status: 200, description: 'Language updated successfully' })
  update(@Param('id') id: string, @Body() updateLanguageDto: UpdateLanguageDto) {
    return this.languageService.update(id, updateLanguageDto);
  }

  @Delete(':id')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Delete a language' })
  @ApiResponse({ status: 200, description: 'Language deleted successfully' })
  remove(@Param('id') id: string) {
    return this.languageService.remove(id);
  }

  @Post('seed')
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Seed default languages' })
  @ApiResponse({ status: 201, description: 'Languages seeded successfully' })
  seed() {
    return this.languageService.seed();
  }
}
