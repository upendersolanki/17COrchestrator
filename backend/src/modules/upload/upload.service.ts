import { Injectable, Logger, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import sharp from 'sharp';
import * as crypto from 'crypto';
import { Booth, BoothStatus } from '../../entities/booth.entity';
import { Upload, UploadProcessingStatus } from '../../entities/upload.entity';
import { AC } from '../../entities/ac.entity';
import { StorageService } from '../storage/storage.service';
import { ImageValidationService } from './image-validation.service';
import { AppSettingsService, SETTING_KEYS } from '../app-settings/app-settings.service';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(
    @InjectRepository(Booth)
    private readonly boothRepository: Repository<Booth>,
    @InjectRepository(Upload)
    private readonly uploadRepository: Repository<Upload>,
    @InjectRepository(AC)
    private readonly acRepository: Repository<AC>,
    private readonly storageService: StorageService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly imageValidationService: ImageValidationService,
    private readonly appSettingsService: AppSettingsService,
  ) {}

  /**
   * Verify upload token (short token) and return booth info
   */
  async verifyUploadToken(token: string): Promise<{ booth_uid: string }> {
    try {
      // Find booth by upload_token
      const booth = await this.boothRepository.findOne({
        where: { upload_token: token },
      });

      if (!booth) {
        throw new UnauthorizedException('Invalid upload token');
      }

      // Check if token is expired
      if (booth.token_expires_at && new Date() > booth.token_expires_at) {
        throw new UnauthorizedException('Upload token has expired');
      }

      return { booth_uid: booth.booth_uid };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.error('Token verification failed', error);
      throw new UnauthorizedException('Invalid or expired upload link');
    }
  }

  /**
   * Process and upload image
   */
  async processUpload(
    token: string,
    imageBase64: string,
    sourceIp?: string,
    userAgent?: string,
  ) {
    // Verify token
    const { booth_uid } = await this.verifyUploadToken(token);

    // Find booth
    const booth = await this.boothRepository.findOne({
      where: { booth_uid },
      relations: ['ac'],
    });

    if (!booth) {
      throw new BadRequestException('Booth not found');
    }

    // Check if parent AC is active
    if (!booth.ac.is_active) {
      throw new BadRequestException('This booth is currently inactive. Please contact your administrator.');
    }

    // Decode base64 image
    const imageBuffer = await this.decodeBase64Image(imageBase64);

    // Validate image size
    const maxSizeMB = this.configService.get<number>('images.maxSizeMB') || 10;
    if (imageBuffer.length > maxSizeMB * 1024 * 1024) {
      throw new BadRequestException(`Image size exceeds ${maxSizeMB}MB limit`);
    }

    // Process image (compress, resize, strip metadata)
    const processedBuffer = await this.processImage(imageBuffer);

    // Calculate checksum
    const checksum = crypto.createHash('sha256').update(processedBuffer).digest('hex');

    // Generate object key
    const objectKey = this.storageService.generateObjectKey(
      booth.ac.ac_number,
      booth_uid,
    );

    // Upload to S3
    const { url } = await this.storageService.uploadFile(
      processedBuffer,
      objectKey,
      'image/jpeg',
    );

    // Save upload record
    const upload = this.uploadRepository.create({
      booth_id: booth.id,
      received_at: new Date(),
      source_ip: sourceIp,
      user_agent: userAgent,
      object_key: objectKey,
      url,
      bytes: processedBuffer.length,
      checksum_sha256: checksum,
      inferred_part: 'Part I',
      processing_status: UploadProcessingStatus.OK,
    });

    await this.uploadRepository.save(upload);

    // Update booth
    await this.boothRepository.update(booth.id, {
      part1_object_key: objectKey,
      part1_url: url,
      status: BoothStatus.SUBMITTED_UNVERIFIED,
      submitted_at: new Date(),
    });

    this.logger.log(`Image uploaded for booth ${booth_uid}: ${objectKey}`);

    // Run AI validation asynchronously (don't wait for it)
    this.validateUploadAsync(upload.id, imageBase64).catch(error => {
      this.logger.error(`Async validation failed for upload ${upload.id}:`, error);
    });

    return {
      ok: true,
      booth_uid,
      submitted_at: new Date().toISOString(),
    };
  }

  /**
   * Process and upload image by booth_uid (without JWT token)
   */
  async processUploadByBoothUid(
    booth_uid: string,
    imageBase64: string,
    sourceIp?: string,
    userAgent?: string,
  ) {
    // Find booth by booth_uid
    const booth = await this.boothRepository.findOne({
      where: { booth_uid },
      relations: ['ac'],
    });

    if (!booth) {
      throw new BadRequestException('Booth not found');
    }

    // Decode base64 image
    const imageBuffer = await this.decodeBase64Image(imageBase64);

    // Validate image size
    const maxSizeMB = this.configService.get<number>('images.maxSizeMB') || 10;
    if (imageBuffer.length > maxSizeMB * 1024 * 1024) {
      throw new BadRequestException(`Image size exceeds ${maxSizeMB}MB limit`);
    }

    // Process image (compress, resize, strip metadata)
    const processedBuffer = await this.processImage(imageBuffer);

    // Calculate checksum
    const checksum = crypto.createHash('sha256').update(processedBuffer).digest('hex');

    // Generate object key
    const objectKey = this.storageService.generateObjectKey(
      booth.ac.ac_number,
      booth_uid,
    );

    // Upload to S3
    const { url } = await this.storageService.uploadFile(
      processedBuffer,
      objectKey,
      'image/jpeg',
    );

    // Save upload record
    const upload = this.uploadRepository.create({
      booth_id: booth.id,
      received_at: new Date(),
      source_ip: sourceIp,
      user_agent: userAgent,
      object_key: objectKey,
      url,
      bytes: processedBuffer.length,
      checksum_sha256: checksum,
      inferred_part: 'Part I',
      processing_status: UploadProcessingStatus.OK,
    });

    await this.uploadRepository.save(upload);

    // Update booth
    await this.boothRepository.update(booth.id, {
      part1_object_key: objectKey,
      part1_url: url,
      status: BoothStatus.SUBMITTED_UNVERIFIED,
      submitted_at: new Date(),
    });

    this.logger.log(`Image uploaded for booth ${booth_uid}: ${objectKey}`);

    // Run AI validation asynchronously (don't wait for it)
    this.validateUploadAsync(upload.id, imageBase64).catch(error => {
      this.logger.error(`Async validation failed for upload ${upload.id}:`, error);
    });

    return {
      ok: true,
      booth_uid,
      submitted_at: new Date().toISOString(),
    };
  }

  /**
   * Manually verify or invalidate multiple uploads (batch operation)
   */
  async manuallyVerifyUploads(
    uploadIds: string[],
    isValid: boolean,
    remarks?: string,
  ): Promise<{ success: boolean; updated: number; message: string }> {
    try {
      // Update all uploads with manual verification
      const result = await this.uploadRepository.update(
        uploadIds,
        {
          manual_verified: true,
          manual_is_valid: isValid,
          manual_verified_at: new Date(),
          manual_remarks: remarks || null,
        },
      );

      // Get booth IDs for these uploads to update booth status
      const uploads = await this.uploadRepository.find({
        where: uploadIds.map(id => ({ id })),
        select: ['id', 'booth_id'],
      });

      // Update booth statuses based on ALL uploads for each booth
      const boothIds = [...new Set(uploads.map(u => u.booth_id))];

      for (const boothId of boothIds) {
        // Get ALL uploads for this booth (not just the ones being updated)
        const allBoothUploads = await this.uploadRepository.find({
          where: { booth_id: boothId },
          select: ['id', 'manual_verified', 'manual_is_valid', 'ai_is_valid'],
        });

        // Check if any upload is invalid (manual or AI)
        const hasInvalidUpload = allBoothUploads.some(upload => {
          // If manually verified, use manual status
          if (upload.manual_verified) {
            return upload.manual_is_valid === false;
          }
          // Otherwise, use AI status if available
          if (upload.ai_is_valid !== null) {
            return upload.ai_is_valid === false;
          }
          // If not verified yet, don't count as invalid
          return false;
        });

        // Check if all uploads are MANUALLY verified and valid
        // AI validation is NOT sufficient - manual verification is required
        const allUploadsValid = allBoothUploads.length > 0 && allBoothUploads.every(upload => {
          // Must be manually verified as valid
          return upload.manual_verified === true && upload.manual_is_valid === true;
        });

        // Update booth status
        if (hasInvalidUpload) {
          // If ANY upload is invalid, mark booth as invalid
          await this.boothRepository.update(boothId, {
            status: BoothStatus.INVALID,
          });
          this.logger.log(`Booth ${boothId} marked as INVALID (has invalid uploads)`);
        } else if (allUploadsValid) {
          // If ALL uploads are valid, mark booth as verified
          await this.boothRepository.update(boothId, {
            status: BoothStatus.VERIFIED,
            verified_at: new Date(),
          });
          this.logger.log(`Booth ${boothId} marked as VERIFIED (all uploads valid)`);
        } else {
          // Some uploads not yet verified, keep as submitted_unverified
          await this.boothRepository.update(boothId, {
            status: BoothStatus.SUBMITTED_UNVERIFIED,
          });
          this.logger.log(`Booth ${boothId} kept as SUBMITTED_UNVERIFIED (pending verification)`);
        }
      }

      this.logger.log(
        `Manually ${isValid ? 'verified' : 'invalidated'} ${uploadIds.length} uploads affecting ${boothIds.length} booths`,
      );

      return {
        success: true,
        updated: uploadIds.length,
        message: `Successfully ${isValid ? 'verified' : 'invalidated'} ${uploadIds.length} upload(s)`,
      };
    } catch (error) {
      this.logger.error('Failed to manually verify uploads:', error);
      throw new BadRequestException('Failed to verify uploads');
    }
  }

  /**
   * Delete selected uploads
   */
  async deleteUploads(uploadIds: string[]): Promise<{ success: boolean; deleted: number; message: string }> {
    try {
      if (!uploadIds || uploadIds.length === 0) {
        throw new BadRequestException('No upload IDs provided');
      }

      // Get uploads to delete (need booth_id and object_key for cleanup)
      const uploads = await this.uploadRepository.find({
        where: uploadIds.map(id => ({ id })),
        select: ['id', 'booth_id', 'object_key'],
      });

      if (uploads.length === 0) {
        throw new BadRequestException('No uploads found to delete');
      }

      // Get unique booth IDs
      const boothIds = [...new Set(uploads.map(u => u.booth_id))];

      // Delete files from storage
      for (const upload of uploads) {
        try {
          if (upload.object_key) {
            await this.storageService.deleteObject(upload.object_key);
            this.logger.log(`Deleted file from storage: ${upload.object_key}`);
          }
        } catch (error) {
          this.logger.warn(`Failed to delete file from storage: ${upload.object_key}`, error);
          // Continue even if file deletion fails
        }
      }

      // Delete upload records from database
      await this.uploadRepository.delete(uploadIds);

      // Update booth statuses
      for (const boothId of boothIds) {
        // Check if booth still has uploads
        const remainingUploads = await this.uploadRepository.count({
          where: { booth_id: boothId },
        });

        if (remainingUploads === 0) {
          // No uploads left, mark booth as pending
          await this.boothRepository.update(boothId, {
            status: BoothStatus.PENDING,
            submitted_at: null,
            verified_at: null,
          });
          this.logger.log(`Booth ${boothId} marked as PENDING (all uploads deleted)`);
        } else {
          // Still has uploads, recalculate status
          const allBoothUploads = await this.uploadRepository.find({
            where: { booth_id: boothId },
            select: ['id', 'manual_verified', 'manual_is_valid', 'ai_is_valid'],
          });

          // Check if any uploads are invalid
          const hasInvalidUpload = allBoothUploads.some(upload => {
            if (upload.manual_verified) {
              return upload.manual_is_valid === false;
            }
            if (upload.ai_is_valid !== null) {
              return upload.ai_is_valid === false;
            }
            return false;
          });

          // Check if all uploads are verified and valid
          const allUploadsValid = allBoothUploads.length > 0 && allBoothUploads.every(upload => {
            if (upload.manual_verified) {
              return upload.manual_is_valid === true;
            }
            if (upload.ai_is_valid !== null) {
              return upload.ai_is_valid === true;
            }
            return false;
          });

          // Update booth status
          if (hasInvalidUpload) {
            await this.boothRepository.update(boothId, {
              status: BoothStatus.INVALID,
            });
            this.logger.log(`Booth ${boothId} status updated to INVALID`);
          } else if (allUploadsValid) {
            await this.boothRepository.update(boothId, {
              status: BoothStatus.VERIFIED,
              verified_at: new Date(),
            });
            this.logger.log(`Booth ${boothId} status updated to VERIFIED`);
          } else {
            await this.boothRepository.update(boothId, {
              status: BoothStatus.SUBMITTED_UNVERIFIED,
            });
            this.logger.log(`Booth ${boothId} status updated to SUBMITTED_UNVERIFIED`);
          }
        }
      }

      this.logger.log(`Deleted ${uploadIds.length} uploads affecting ${boothIds.length} booths`);

      return {
        success: true,
        deleted: uploadIds.length,
        message: `Successfully deleted ${uploadIds.length} upload(s)`,
      };
    } catch (error) {
      this.logger.error('Failed to delete uploads:', error);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Failed to delete uploads');
    }
  }

  /**
   * Validate upload asynchronously using AI
   */
  private async validateUploadAsync(uploadId: string, imageBase64: string): Promise<void> {
    try {
      const validationResult = await this.imageValidationService.validateForm17CImage(imageBase64);

      // Update upload with validation results
      await this.uploadRepository.update(uploadId, {
        ai_validated: true,
        ai_is_valid: validationResult.isValid,
        ai_is_form17c: validationResult.isForm17C,
        ai_quality_score: validationResult.qualityScore,
        ai_is_complete: validationResult.isComplete,
        ai_is_readable: validationResult.isReadable,
        ai_is_filled: validationResult.isFilled,
        ai_issues: validationResult.issues,
        ai_confidence: validationResult.confidence,
        ai_validated_at: new Date(),
      });

      // Get the upload to access booth_id
      const upload = await this.uploadRepository.findOne({ where: { id: uploadId } });

      if (upload && upload.booth_id) {
        // Get ALL uploads for this booth to determine final status
        const allBoothUploads = await this.uploadRepository.find({
          where: { booth_id: upload.booth_id },
          select: ['id', 'manual_verified', 'manual_is_valid', 'ai_is_valid'],
        });

        // Check if any upload is invalid (manual or AI)
        const hasInvalidUpload = allBoothUploads.some(u => {
          // If manually verified, use manual status
          if (u.manual_verified) {
            return u.manual_is_valid === false;
          }
          // Otherwise, use AI status if available
          if (u.ai_is_valid !== null) {
            return u.ai_is_valid === false;
          }
          return false;
        });

        // Check if all uploads are verified and valid
        const allUploadsValid = allBoothUploads.length > 0 && allBoothUploads.every(u => {
          // Must be either manually verified as valid OR AI verified as valid
          if (u.manual_verified) {
            return u.manual_is_valid === true;
          }
          if (u.ai_is_valid !== null) {
            return u.ai_is_valid === true;
          }
          return false;
        });

        // Update booth status based on ALL uploads
        if (hasInvalidUpload) {
          await this.boothRepository.update(upload.booth_id, {
            status: BoothStatus.INVALID,
          });
          this.logger.warn(`Booth ${upload.booth_id} marked as INVALID (has invalid uploads)`);
        } else if (allUploadsValid) {
          await this.boothRepository.update(upload.booth_id, {
            status: BoothStatus.VERIFIED,
            verified_at: new Date(),
          });
          this.logger.log(`Booth ${upload.booth_id} marked as VERIFIED (all uploads valid)`);
        } else {
          await this.boothRepository.update(upload.booth_id, {
            status: BoothStatus.SUBMITTED_UNVERIFIED,
          });
          this.logger.log(`Booth ${upload.booth_id} kept as SUBMITTED_UNVERIFIED (pending verification)`);
        }
      }

      this.logger.log(
        `Upload ${uploadId} validated: ${validationResult.isValid ? 'VALID' : 'INVALID'} (score: ${validationResult.qualityScore}, confidence: ${validationResult.confidence})`,
      );
    } catch (error) {
      this.logger.error(`Failed to validate upload ${uploadId}:`, error);
      // Mark as validation attempted but failed
      await this.uploadRepository.update(uploadId, {
        ai_validated: true,
        ai_is_valid: false,
        ai_issues: ['Validation error: ' + error.message],
        ai_validated_at: new Date(),
      });

      // Don't update booth status on validation error - keep it as submitted_unverified
      // Admin can manually review
    }
  }

  /**
   * Decode base64 image string
   */
  private async decodeBase64Image(base64String: string): Promise<Buffer> {
    try {
      // Remove data URI prefix if present
      const base64Data = base64String.replace(/^data:image\/\w+;base64,/, '');
      return Buffer.from(base64Data, 'base64');
    } catch (error) {
      this.logger.error('Failed to decode base64 image', error);
      throw new BadRequestException('Invalid image format');
    }
  }

  /**
   * Process image: resize, compress, strip metadata
   */
  private async processImage(buffer: Buffer): Promise<Buffer> {
    try {
      const maxDimension = this.configService.get<number>('images.maxDimension') || 1600;
      const quality = Math.round((this.configService.get<number>('images.quality') || 0.8) * 100);

      return await sharp(buffer)
        .resize(maxDimension, maxDimension, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality, progressive: true })
        .rotate() // Auto-rotate based on EXIF
        .withMetadata({}) // Strip all EXIF metadata
        .toBuffer();
    } catch (error) {
      this.logger.error('Failed to process image', error);
      throw new BadRequestException('Invalid image file');
    }
  }

  /**
   * Generate upload link for a booth (creates/updates short token)
   */
  async generateUploadLink(booth_uid: string): Promise<string> {
    const pwaUrl = this.configService.get<string>('pwa_url') || 'http://localhost:3002';

    // Find booth
    const booth = await this.boothRepository.findOne({
      where: { booth_uid },
    });

    if (!booth) {
      throw new BadRequestException('Booth not found');
    }

    // Check if valid token already exists
    const now = new Date();
    const hasValidToken = booth.upload_token &&
                          booth.token_expires_at &&
                          booth.token_expires_at > now;

    // If valid token exists, return it without regenerating
    if (hasValidToken) {
      this.logger.log(`Using existing valid upload token for booth ${booth_uid}`);
      return `${pwaUrl}/u/${booth.upload_token}`;
    }

    // Generate new short token only if needed (expired or missing)
    const token = crypto.randomBytes(12).toString('base64url'); // 16 characters

    // Get token validity from settings
    const validityDays = parseInt(
      await this.appSettingsService.getValue(SETTING_KEYS.UPLOAD_TOKEN_VALIDITY_DAYS)
    ) || 7;

    // Calculate expiration date
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + validityDays);

    // Update booth with token and expiry
    await this.boothRepository.update(booth.id, {
      upload_token: token,
      token_expires_at: expiresAt,
    });

    this.logger.log(`Generated NEW upload token for booth ${booth_uid}: ${token} (expires in ${validityDays} days)`);

    return `${pwaUrl}/u/${token}`;
  }

  /**
   * Generate upload links for multiple booths
   */
  async generateBulkUploadLinks(boothIds: string[]): Promise<Map<string, string>> {
    const booths = await this.boothRepository.findByIds(boothIds);
    const links = new Map<string, string>();

    for (const booth of booths) {
      const link = await this.generateUploadLink(booth.booth_uid);
      links.set(booth.booth_uid, link);
    }

    return links;
  }
}
