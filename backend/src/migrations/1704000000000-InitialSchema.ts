import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1704000000000 implements MigrationInterface {
  name = 'InitialSchema1704000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create extension for UUID generation
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // Create ACs table
    await queryRunner.query(`
      CREATE TABLE "acs" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "ac_number" text NOT NULL UNIQUE,
        "ac_name" text NOT NULL,
        "district" text NOT NULL,
        "election_date" date NOT NULL,
        "election_start_time" time NOT NULL,
        "election_end_time" time NOT NULL,
        "grace_minutes" int NOT NULL DEFAULT 180,
        "cutoff_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Create Booths table
    await queryRunner.query(`
      CREATE TYPE "booth_status_enum" AS ENUM ('pending', 'submitted_unverified', 'verified', 'invalid')
    `);

    await queryRunner.query(`
      CREATE TABLE "booths" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "ac_id" uuid NOT NULL REFERENCES "acs"("id") ON DELETE CASCADE,
        "booth_number" int NOT NULL,
        "booth_uid" text NOT NULL UNIQUE,
        "booth_name" text NOT NULL,
        "status" "booth_status_enum" NOT NULL DEFAULT 'pending',
        "part1_object_key" text,
        "part1_url" text,
        "submitted_at" timestamptz,
        "verified_at" timestamptz,
        "remarks" text,
        "reminder_cycle" int NOT NULL DEFAULT 0,
        "last_cycle_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_booths_ac_id" ON "booths" ("ac_id")`);
    await queryRunner.query(`CREATE INDEX "idx_booths_status" ON "booths" ("status")`);
    await queryRunner.query(`CREATE INDEX "idx_booths_reminder_cycle" ON "booths" ("reminder_cycle")`);
    await queryRunner.query(`CREATE INDEX "idx_booths_ac_booth_number" ON "booths" ("ac_id", "booth_number")`);

    // Create Contacts table
    await queryRunner.query(`
      CREATE TYPE "contact_role_enum" AS ENUM ('worker', 'escalation_l1', 'escalation_l2')
    `);

    await queryRunner.query(`
      CREATE TABLE "contacts" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "booth_id" uuid NOT NULL REFERENCES "booths"("id") ON DELETE CASCADE,
        "role" "contact_role_enum" NOT NULL,
        "contact_name" text NOT NULL,
        "phone_e164" text NOT NULL,
        "priority" int NOT NULL DEFAULT 1,
        "language" text NOT NULL DEFAULT 'en',
        "active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_contacts_booth_role_active" ON "contacts" ("booth_id", "role", "active")`);

    // Create Uploads table
    await queryRunner.query(`
      CREATE TYPE "upload_processing_status_enum" AS ENUM ('ok', 'rejected', 'virus_suspect')
    `);

    await queryRunner.query(`
      CREATE TABLE "uploads" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "booth_id" uuid NOT NULL REFERENCES "booths"("id") ON DELETE CASCADE,
        "received_at" timestamptz NOT NULL,
        "source_ip" inet,
        "user_agent" text,
        "object_key" text NOT NULL,
        "url" text NOT NULL,
        "bytes" int NOT NULL,
        "checksum_sha256" text NOT NULL,
        "inferred_part" text NOT NULL DEFAULT 'Part I',
        "processing_status" "upload_processing_status_enum" NOT NULL DEFAULT 'ok',
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_uploads_booth_id" ON "uploads" ("booth_id")`);
    await queryRunner.query(`CREATE INDEX "idx_uploads_received_at" ON "uploads" ("received_at")`);

    // Create Outbound SMS table
    await queryRunner.query(`
      CREATE TYPE "sms_status_enum" AS ENUM ('pending', 'sent', 'delivered', 'failed', 'undelivered')
    `);

    await queryRunner.query(`
      CREATE TABLE "outbound_sms" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "sent_at" timestamptz NOT NULL,
        "booth_id" uuid NOT NULL REFERENCES "booths"("id") ON DELETE CASCADE,
        "phone_e164" text NOT NULL,
        "role" text,
        "template" text NOT NULL,
        "body" text NOT NULL,
        "provider_message_id" text,
        "status" "sms_status_enum" NOT NULL DEFAULT 'pending',
        "error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_outbound_sms_booth_id" ON "outbound_sms" ("booth_id")`);
    await queryRunner.query(`CREATE INDEX "idx_outbound_sms_sent_at" ON "outbound_sms" ("sent_at")`);
    await queryRunner.query(`CREATE INDEX "idx_outbound_sms_status" ON "outbound_sms" ("status")`);

    // Create Admin Users table
    await queryRunner.query(`
      CREATE TYPE "admin_role_enum" AS ENUM ('admin', 'verifier', 'viewer')
    `);

    await queryRunner.query(`
      CREATE TABLE "admin_users" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" text NOT NULL,
        "email" text NOT NULL UNIQUE,
        "password_hash" text NOT NULL,
        "role" "admin_role_enum" NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_admin_users_email" ON "admin_users" ("email")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop tables in reverse order
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_users" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "admin_role_enum"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "outbound_sms" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "sms_status_enum"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "uploads" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "upload_processing_status_enum"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "contacts" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "contact_role_enum"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "booths" CASCADE`);
    await queryRunner.query(`DROP TYPE IF EXISTS "booth_status_enum"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "acs" CASCADE`);

    await queryRunner.query(`DROP EXTENSION IF EXISTS "uuid-ossp"`);
  }
}
