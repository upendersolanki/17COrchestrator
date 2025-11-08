import { MigrationInterface, QueryRunner } from 'typeorm';
import * as bcrypt from 'bcryptjs';

export class SeedAdminUser1704000000001 implements MigrationInterface {
  name = 'SeedAdminUser1704000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const email = process.env.ADMIN_EMAIL || 'admin@example.org';
    const password = process.env.ADMIN_DEFAULT_PASSWORD || 'ChangeMe2024!';
    const passwordHash = await bcrypt.hash(password, 10);

    await queryRunner.query(
      `
      INSERT INTO "admin_users" ("name", "email", "password_hash", "role")
      VALUES ($1, $2, $3, $4)
      ON CONFLICT ("email") DO NOTHING
    `,
      ['System Administrator', email, passwordHash, 'admin'],
    );

    console.log(`\n✅ Default admin user created:`);
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log(`   ⚠️  IMPORTANT: Change the password after first login!\n`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const email = process.env.ADMIN_EMAIL || 'admin@example.org';
    await queryRunner.query(`DELETE FROM "admin_users" WHERE "email" = $1`, [email]);
  }
}
