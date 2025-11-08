import { Controller, Get, Param, Res, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { Public } from '../auth/decorators/public.decorator';

@Public()
@Controller('uploads')
export class UploadsStaticController {
  private readonly useLocalStorage: boolean;
  private readonly uploadsPath: string;

  constructor(private readonly configService: ConfigService) {
    const storageMode = this.configService.get<string>('storage.mode');
    this.useLocalStorage = storageMode === 'local';
    this.uploadsPath = this.configService.get<string>('storage.localPath') || path.join(process.cwd(), 'uploads');
  }

  @Get('*')
  async serveFile(@Param('0') filePath: string, @Res() res: Response) {
    // Only serve files if local storage is enabled
    if (!this.useLocalStorage) {
      throw new NotFoundException('File not found');
    }

    const fullPath = path.join(this.uploadsPath, filePath);

    // Security check: ensure the path is within the uploads directory
    const normalizedPath = path.normalize(fullPath);
    if (!normalizedPath.startsWith(this.uploadsPath)) {
      throw new NotFoundException('File not found');
    }

    // Check if file exists
    if (!fs.existsSync(normalizedPath)) {
      throw new NotFoundException('File not found');
    }

    // Serve the file
    res.sendFile(normalizedPath);
  }
}
