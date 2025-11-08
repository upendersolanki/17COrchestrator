import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import { Readable } from 'stream';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

const mkdir = promisify(fs.mkdir);
const writeFile = promisify(fs.writeFile);
const readFile = promisify(fs.readFile);
const unlink = promisify(fs.unlink);
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucket: string;
  private readonly useLocalStorage: boolean;
  private readonly localStoragePath: string;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>('storage.endpoint');
    const region = this.configService.get<string>('storage.region') || 'us-east-1';
    const accessKey = this.configService.get<string>('storage.accessKey');
    const secretKey = this.configService.get<string>('storage.secretKey');
    const forcePathStyle = this.configService.get<boolean>('storage.forcePathStyle');

    this.bucket = this.configService.get<string>('storage.bucket') || 'form17c-images';

    // Determine storage mode: use local filesystem if STORAGE_MODE=local or in development without S3 config
    const storageMode = this.configService.get<string>('storage.mode');
    const nodeEnv = this.configService.get<string>('node_env') || 'development';

    this.useLocalStorage = storageMode === 'local' || (nodeEnv === 'development' && !endpoint && !accessKey);
    this.localStoragePath = this.configService.get<string>('storage.localPath') || path.join(process.cwd(), 'uploads');

    if (this.useLocalStorage) {
      this.logger.log(`Using LOCAL FILESYSTEM storage: ${this.localStoragePath}`);
      // Ensure uploads directory exists
      this.ensureLocalStorageDir();
    } else {
      // Build S3Client configuration
      const s3Config: any = {
        region,
      };

      // Only set endpoint if provided (for MinIO/local)
      if (endpoint) {
        s3Config.endpoint = endpoint;
        this.logger.log(`Using custom S3 endpoint: ${endpoint}`);
      }

      // Only set credentials if both accessKey and secretKey are provided
      // Otherwise, AWS SDK will use EC2 instance role or environment variables
      if (accessKey && secretKey) {
        s3Config.credentials = {
          accessKeyId: accessKey,
          secretAccessKey: secretKey,
        };
        this.logger.log('Using explicit S3 credentials');
      } else {
        this.logger.log('Using default AWS credentials (instance role or environment)');
      }

      // Set forcePathStyle only if explicitly configured
      // AWS S3 uses virtual-hosted-style (false), MinIO uses path-style (true)
      if (forcePathStyle !== undefined) {
        s3Config.forcePathStyle = forcePathStyle;
      }

      this.s3Client = new S3Client(s3Config);

      this.logger.log(`Storage initialized: mode=S3, bucket=${this.bucket}, region=${region}`);
    }
  }

  /**
   * Ensure local storage directory exists
   */
  private async ensureLocalStorageDir() {
    try {
      await mkdir(this.localStoragePath, { recursive: true });
    } catch (error) {
      this.logger.error(`Failed to create local storage directory: ${this.localStoragePath}`, error);
    }
  }

  /**
   * Upload a file to storage (S3 or local filesystem)
   */
  async uploadFile(
    buffer: Buffer,
    key: string,
    contentType: string = 'image/jpeg',
  ): Promise<{ key: string; url: string }> {
    try {
      if (this.useLocalStorage) {
        // Local filesystem storage
        const filePath = path.join(this.localStoragePath, key);
        const fileDir = path.dirname(filePath);

        // Ensure directory exists
        await mkdir(fileDir, { recursive: true });

        // Write file
        await writeFile(filePath, buffer);

        // Generate URL (for local development, use /api/uploads prefix to match controller route)
        const url = `/api/uploads/${key}`;

        this.logger.log(`File uploaded to local storage: ${key}`);

        return { key, url };
      } else {
        // S3 storage
        const command = new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          CacheControl: 'private, max-age=31536000',
        });

        await this.s3Client.send(command);

        // Generate signed URL (valid for 7 days)
        const url = await this.getSignedUrl(key, 7 * 24 * 60 * 60);

        this.logger.log(`File uploaded to S3: ${key}`);

        return { key, url };
      }
    } catch (error) {
      this.logger.error(`Failed to upload file: ${key}`, error);
      throw error;
    }
  }

  /**
   * Generate a signed URL for downloading
   */
  async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    try {
      if (this.useLocalStorage) {
        // For local storage, return a simple URL path
        return `/uploads/${key}`;
      } else {
        const command = new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        });

        return await getSignedUrl(this.s3Client, command, { expiresIn });
      }
    } catch (error) {
      this.logger.error(`Failed to generate signed URL: ${key}`, error);
      throw error;
    }
  }

  /**
   * Generate unique object key for upload
   */
  generateObjectKey(ac_number: string, booth_uid: string): string {
    const filename = `${uuidv4()}.jpg`;
    return `${ac_number}/${booth_uid}/part1/${filename}`;
  }

  /**
   * Check if storage is accessible
   */
  async checkConnection(): Promise<void> {
    if (this.useLocalStorage) {
      // For local storage, just check if directory exists
      await this.ensureLocalStorageDir();
    } else {
      const command = new HeadBucketCommand({
        Bucket: this.bucket,
      });

      await this.s3Client.send(command);
    }
  }

  /**
   * List all objects with a given prefix
   */
  async listObjects(prefix: string): Promise<string[]> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
      });

      const response = await this.s3Client.send(command);
      return response.Contents?.map((obj) => obj.Key).filter((key): key is string => key !== undefined) || [];
    } catch (error) {
      this.logger.error(`Failed to list objects: ${prefix}`, error);
      throw error;
    }
  }

  /**
   * Download a file from S3 as a stream
   */
  async downloadFileStream(key: string): Promise<Readable> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.s3Client.send(command);

      if (!response.Body) {
        throw new Error(`No body returned for key: ${key}`);
      }

      // AWS SDK v3 returns Body as a Readable stream
      return response.Body as Readable;
    } catch (error) {
      this.logger.error(`Failed to download file: ${key}`, error);
      throw error;
    }
  }

  /**
   * Delete an object from S3
   */
  async deleteObject(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      await this.s3Client.send(command);
      this.logger.log(`File deleted: ${key}`);
    } catch (error) {
      this.logger.error(`Failed to delete file: ${key}`, error);
      throw error;
    }
  }
}

