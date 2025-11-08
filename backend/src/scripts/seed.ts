import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';

/**
 * Database Seeding Script
 * Creates sample data for testing and development
 *
 * Usage:
 *   npm run seed
 *   npm run seed:prod  (for production - creates only admin user)
 */

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const dataSource = app.get(DataSource);

  const isProduction = process.env.NODE_ENV === 'production';

  console.log('========================================');
  console.log('Form 17C Database Seeding');
  console.log('========================================');
  console.log(`Environment: ${isProduction ? 'PRODUCTION' : 'DEVELOPMENT'}`);
  console.log('');

  try {
    // 1. Create Admin User
    console.log('1. Creating admin user...');
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    const existingAdmin = await dataSource.query(
      'SELECT * FROM admin_users WHERE email = $1',
      [adminEmail]
    );

    if (existingAdmin.length > 0) {
      console.log(`  ⚠ Admin user ${adminEmail} already exists, skipping...`);
    } else {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      await dataSource.query(
        `INSERT INTO admin_users (id, email, password_hash, role, created_at)
         VALUES (gen_random_uuid(), $1, $2, 'admin', NOW())`,
        [adminEmail, passwordHash]
      );
      console.log(`  ✓ Admin user created: ${adminEmail}`);
      if (!isProduction) {
        console.log(`    Password: ${adminPassword}`);
      }
    }

    if (isProduction) {
      console.log('');
      console.log('✓ Production seeding complete.');
      console.log('  Only admin user created for security.');
      await app.close();
      return;
    }

    // Development-only seeding below
    console.log('');
    console.log('2. Creating Assembly Constituencies...');

    // Set election date to today, start time 7 AM, end time 6 PM
    // Cutoff will be 2 hours after election end (8 PM)
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const cutoffTime = new Date(now.getTime() + (2 * 60 * 60 * 1000)); // 2 hours from now

    const acs = [
      { ac_number: '001', ac_name: 'Khairatabad', district: 'Hyderabad', election_date: today, election_start_time: '07:00:00', election_end_time: '18:00:00', grace_minutes: 120, cutoff_at: cutoffTime },
      { ac_number: '002', ac_name: 'Jubilee Hills', district: 'Hyderabad', election_date: today, election_start_time: '07:00:00', election_end_time: '18:00:00', grace_minutes: 120, cutoff_at: cutoffTime },
      { ac_number: '003', ac_name: 'Secunderabad', district: 'Hyderabad', election_date: today, election_start_time: '07:00:00', election_end_time: '18:00:00', grace_minutes: 120, cutoff_at: cutoffTime },
    ];

    const acIds: { [key: string]: string } = {};

    for (const ac of acs) {
      const existing = await dataSource.query(
        'SELECT id FROM acs WHERE ac_number = $1',
        [ac.ac_number]
      );

      if (existing.length > 0) {
        console.log(`  ⚠ AC ${ac.ac_number} already exists, skipping...`);
        acIds[ac.ac_number] = existing[0].id;
      } else {
        const result = await dataSource.query(
          `INSERT INTO acs (id, ac_number, ac_name, district, election_date, election_start_time, election_end_time, grace_minutes, cutoff_at, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, NOW())
           RETURNING id`,
          [ac.ac_number, ac.ac_name, ac.district, ac.election_date, ac.election_start_time, ac.election_end_time, ac.grace_minutes, ac.cutoff_at]
        );
        acIds[ac.ac_number] = result[0].id;
        console.log(`  ✓ Created AC: ${ac.ac_name} (${ac.ac_number})`);
      }
    }

    console.log('');
    console.log('3. Creating Booths...');

    const booths = [
      // AC 001 - Khairatabad
      { booth_uid: 'AC001-B001', ac_number: '001', l1_name: 'Rajesh Kumar', l1_phone: '+919876543210', l2_name: 'Sita Devi', l2_phone: '+919876543211' },
      { booth_uid: 'AC001-B002', ac_number: '001', l1_name: 'Rajesh Kumar', l1_phone: '+919876543210', l2_name: 'Sita Devi', l2_phone: '+919876543211' },
      { booth_uid: 'AC001-B003', ac_number: '001', l1_name: 'Rajesh Kumar', l1_phone: '+919876543210', l2_name: 'Sita Devi', l2_phone: '+919876543211' },
      { booth_uid: 'AC001-B004', ac_number: '001', l1_name: 'Rajesh Kumar', l1_phone: '+919876543210', l2_name: 'Sita Devi', l2_phone: '+919876543211' },
      { booth_uid: 'AC001-B005', ac_number: '001', l1_name: 'Rajesh Kumar', l1_phone: '+919876543210', l2_name: 'Sita Devi', l2_phone: '+919876543211' },

      // AC 002 - Jubilee Hills
      { booth_uid: 'AC002-B001', ac_number: '002', l1_name: 'Amit Sharma', l1_phone: '+919876543212', l2_name: 'Priya Singh', l2_phone: '+919876543213' },
      { booth_uid: 'AC002-B002', ac_number: '002', l1_name: 'Amit Sharma', l1_phone: '+919876543212', l2_name: 'Priya Singh', l2_phone: '+919876543213' },
      { booth_uid: 'AC002-B003', ac_number: '002', l1_name: 'Amit Sharma', l1_phone: '+919876543212', l2_name: 'Priya Singh', l2_phone: '+919876543213' },

      // AC 003 - Secunderabad
      { booth_uid: 'AC003-B001', ac_number: '003', l1_name: 'Vijay Reddy', l1_phone: '+919876543214', l2_name: 'Lakshmi Rao', l2_phone: '+919876543215' },
      { booth_uid: 'AC003-B002', ac_number: '003', l1_name: 'Vijay Reddy', l1_phone: '+919876543214', l2_name: 'Lakshmi Rao', l2_phone: '+919876543215' },
    ];

    const boothIds: { [key: string]: string } = {};

    for (const booth of booths) {
      const existing = await dataSource.query(
        'SELECT id FROM booths WHERE booth_uid = $1',
        [booth.booth_uid]
      );

      if (existing.length > 0) {
        console.log(`  ⚠ Booth ${booth.booth_uid} already exists, skipping...`);
        boothIds[booth.booth_uid] = existing[0].id;
      } else {
        const cutoffAt = new Date();
        cutoffAt.setHours(cutoffAt.getHours() + 2); // 2 hours from now

        const result = await dataSource.query(
          `INSERT INTO booths (
            id, booth_uid, ac_id, status,
            l1_contact_name, l1_contact_phone,
            l2_contact_name, l2_contact_phone,
            cutoff_at, reminder_cycle, created_at
          )
          VALUES (gen_random_uuid(), $1, $2, 'pending', $3, $4, $5, $6, $7, 0, NOW())
          RETURNING id`,
          [
            booth.booth_uid,
            acIds[booth.ac_number],
            booth.l1_name,
            booth.l1_phone,
            booth.l2_name,
            booth.l2_phone,
            cutoffAt,
          ]
        );
        boothIds[booth.booth_uid] = result[0].id;
        console.log(`  ✓ Created booth: ${booth.booth_uid}`);
      }
    }

    console.log('');
    console.log('4. Creating Contacts...');

    const contacts = [
      // Booth workers
      { booth_uid: 'AC001-B001', role: 'worker', name: 'Ram Mohan', phone: '+919111111111' },
      { booth_uid: 'AC001-B001', role: 'worker', name: 'Shyam Das', phone: '+919111111112' },
      { booth_uid: 'AC001-B002', role: 'worker', name: 'Hari Prasad', phone: '+919111111113' },
      { booth_uid: 'AC001-B003', role: 'worker', name: 'Krishna Kumar', phone: '+919111111114' },
      { booth_uid: 'AC002-B001', role: 'worker', name: 'Arun Patel', phone: '+919111111115' },
      { booth_uid: 'AC002-B002', role: 'worker', name: 'Suresh Verma', phone: '+919111111116' },
      { booth_uid: 'AC003-B001', role: 'worker', name: 'Mahesh Gupta', phone: '+919111111117' },

      // L1 Supervisors
      { booth_uid: 'AC001-B001', role: 'l1_supervisor', name: 'Rajesh Kumar', phone: '+919876543210' },
      { booth_uid: 'AC002-B001', role: 'l1_supervisor', name: 'Amit Sharma', phone: '+919876543212' },
      { booth_uid: 'AC003-B001', role: 'l1_supervisor', name: 'Vijay Reddy', phone: '+919876543214' },

      // L2 Managers
      { booth_uid: 'AC001-B001', role: 'l2_manager', name: 'Sita Devi', phone: '+919876543211' },
      { booth_uid: 'AC002-B001', role: 'l2_manager', name: 'Priya Singh', phone: '+919876543213' },
      { booth_uid: 'AC003-B001', role: 'l2_manager', name: 'Lakshmi Rao', phone: '+919876543215' },
    ];

    for (const contact of contacts) {
      if (!boothIds[contact.booth_uid]) {
        console.log(`  ⚠ Booth ${contact.booth_uid} not found, skipping contact...`);
        continue;
      }

      const existing = await dataSource.query(
        'SELECT id FROM contacts WHERE booth_id = $1 AND phone_e164 = $2',
        [boothIds[contact.booth_uid], contact.phone]
      );

      if (existing.length > 0) {
        console.log(`  ⚠ Contact ${contact.name} for ${contact.booth_uid} already exists, skipping...`);
      } else {
        await dataSource.query(
          `INSERT INTO contacts (id, booth_id, role, contact_name, phone_e164, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())`,
          [boothIds[contact.booth_uid], contact.role, contact.name, contact.phone]
        );
        console.log(`  ✓ Created contact: ${contact.name} (${contact.role}) for ${contact.booth_uid}`);
      }
    }

    console.log('');
    console.log('========================================');
    console.log('Seeding Complete!');
    console.log('========================================');
    console.log('');
    console.log('Summary:');
    console.log(`  - Admin user: ${adminEmail}`);
    console.log(`  - Assembly Constituencies: ${acs.length}`);
    console.log(`  - Booths: ${booths.length}`);
    console.log(`  - Contacts: ${contacts.length}`);
    console.log('');
    console.log('You can now:');
    console.log('  1. Login to admin app: http://localhost:3002');
    console.log(`     Email: ${adminEmail}`);
    console.log(`     Password: ${adminPassword}`);
    console.log('  2. View seeded data in dashboard');
    console.log('  3. Generate upload links for booths');
    console.log('  4. Test the complete workflow');
    console.log('');

  } catch (error) {
    console.error('');
    console.error('❌ Seeding failed:');
    console.error(error);
    await app.close();
    process.exit(1);
  }

  await app.close();
}

seed();
