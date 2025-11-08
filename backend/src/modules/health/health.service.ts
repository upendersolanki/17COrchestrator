import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { DataSource } from 'typeorm';
import { Queue } from 'bullmq';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectQueue('reminders')
    private readonly reminderQueue: Queue,
    private readonly storageService: StorageService,
  ) {}

  async check() {
    const [db, redis, storage] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkStorage(),
    ]);

    const healthy = db.healthy && redis.healthy && storage.healthy;

    return {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      checks: {
        database: db,
        redis: redis,
        storage: storage,
      },
    };
  }

  async checkDatabase() {
    try {
      await this.dataSource.query('SELECT 1');
      return {
        healthy: true,
        message: 'Database connection is healthy',
      };
    } catch (error) {
      this.logger.error('Database health check failed', error);
      return {
        healthy: false,
        message: 'Database connection failed',
        error: error.message,
      };
    }
  }

  async checkRedis() {
    try {
      await (await this.reminderQueue.client).ping();
      return {
        healthy: true,
        message: 'Redis connection is healthy',
      };
    } catch (error) {
      this.logger.error('Redis health check failed', error);
      return {
        healthy: false,
        message: 'Redis connection failed',
        error: error.message,
      };
    }
  }

  async checkStorage() {
    try {
      await this.storageService.checkConnection();
      return {
        healthy: true,
        message: 'Storage connection is healthy',
      };
    } catch (error) {
      this.logger.error('Storage health check failed', error);
      return {
        healthy: false,
        message: 'Storage connection failed',
        error: error.message,
      };
    }
  }
}
