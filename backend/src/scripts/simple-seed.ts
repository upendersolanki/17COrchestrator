import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const dataSource = app.get(DataSource);

  console.log('========================================');
  console.log('Form 17C Simple Database Seeding');
  console.log('========================================');

  try {
    // Admin user already created by migration
    console.log('Admin user: admin@example.com / admin123');
    
    // Today's date with 2 hours cutoff from now
    const today = new Date().toISOString().split('T')[0];
    const cutoffTime = new Date(Date.now() + 2 * 60 * 60 * 1000);

    // Create ACs
    console.log('\n1. Creating ACs...');
    const ac1 = await dataSource.query(
      `INSERT INTO acs (ac_number, ac_name, district, election_date, election_start_time, election_end_time, grace_minutes, cutoff_at)
       VALUES ('001', 'Khairatabad', 'Hyderabad', $1, '07:00:00', '18:00:00', 120, $2)
       ON CONFLICT (ac_number) DO NOTHING RETURNING id`,
      [today, cutoffTime]
    );
    console.log('  ✓ Khairatabad');

    const ac2 = await dataSource.query(
      `INSERT INTO acs (ac_number, ac_name, district, election_date, election_start_time, election_end_time, grace_minutes, cutoff_at)
       VALUES ('002', 'Jubilee Hills', 'Hyderabad', $1, '07:00:00', '18:00:00', 120, $2)
       ON CONFLICT (ac_number) DO NOTHING RETURNING id`,
      [today, cutoffTime]
    );
    console.log('  ✓ Jubilee Hills');

    // Get AC IDs
    const acs = await dataSource.query('SELECT id, ac_number FROM acs ORDER BY ac_number');
    const acMap = new Map(acs.map((ac: any) => [ac.ac_number, ac.id]));

    // Create Booths
    console.log('\n2. Creating Booths...');
    for (let i = 1; i <= 5; i++) {
      await dataSource.query(
        `INSERT INTO booths (booth_uid, booth_number, booth_name, ac_id, status, reminder_cycle)
         VALUES ($1, $2, $3, $4, 'pending', 0)
         ON CONFLICT (booth_uid) DO NOTHING`,
        [`AC001-B00${i}`, i, `Polling Station ${i}`, acMap.get('001')]
      );
    }
    console.log('  ✓ Created 5 booths for Khairatabad');

    for (let i = 1; i <= 5; i++) {
      await dataSource.query(
        `INSERT INTO booths (booth_uid, booth_number, booth_name, ac_id, status, reminder_cycle)
         VALUES ($1, $2, $3, $4, 'pending', 0)
         ON CONFLICT (booth_uid) DO NOTHING`,
        [`AC002-B00${i}`, i, `Polling Station ${i}`, acMap.get('002')]
      );
    }
    console.log('  ✓ Created 5 booths for Jubilee Hills');

    console.log('\n✓ Seeding completed successfully!');
    console.log('\nLogin with: admin@example.com / admin123');
    
  } catch (error) {
    console.error('\n❌ Seeding failed:', error);
  } finally {
    await app.close();
  }
}

seed();
