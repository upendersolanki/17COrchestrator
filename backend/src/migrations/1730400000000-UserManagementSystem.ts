import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserManagementSystem1730400000000 implements MigrationInterface {
  name = 'UserManagementSystem1730400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create AdminUserStatus enum type
    await queryRunner.query(`
      CREATE TYPE "admin_user_status_enum" AS ENUM ('active', 'inactive', 'suspended', 'pending')
    `);

    // Create InvitationStatus enum type
    await queryRunner.query(`
      CREATE TYPE "invitation_status_enum" AS ENUM ('pending', 'accepted', 'expired', 'revoked')
    `);

    // Update admin_users table with new fields
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      ADD COLUMN "status" "admin_user_status_enum" DEFAULT 'pending',
      ADD COLUMN "email_verified" BOOLEAN DEFAULT FALSE,
      ADD COLUMN "email_verification_token" TEXT,
      ADD COLUMN "email_verification_expires" TIMESTAMPTZ,
      ADD COLUMN "password_reset_token" TEXT,
      ADD COLUMN "password_reset_expires" TIMESTAMPTZ,
      ADD COLUMN "failed_login_attempts" INTEGER DEFAULT 0,
      ADD COLUMN "locked_until" TIMESTAMPTZ,
      ADD COLUMN "last_login_at" TIMESTAMPTZ,
      ADD COLUMN "two_factor_secret" TEXT,
      ADD COLUMN "two_factor_enabled" BOOLEAN DEFAULT FALSE,
      ADD COLUMN "phone" TEXT,
      ADD COLUMN "avatar_url" TEXT,
      ADD COLUMN "deleted_at" TIMESTAMPTZ
    `);

    // Update role column to have default value
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      ALTER COLUMN "role" SET DEFAULT 'viewer'
    `);

    // Create invitations table
    await queryRunner.query(`
      CREATE TABLE "invitations" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" TEXT NOT NULL,
        "token" TEXT UNIQUE NOT NULL,
        "assigned_role" "admin_role_enum" DEFAULT 'viewer',
        "invited_by_id" UUID,
        "status" "invitation_status_enum" DEFAULT 'pending',
        "sent_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "accepted_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_invitations_invited_by" FOREIGN KEY ("invited_by_id")
          REFERENCES "admin_users"("id") ON DELETE SET NULL
      )
    `);

    // Create refresh_tokens table
    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID NOT NULL,
        "token_hash" TEXT UNIQUE NOT NULL,
        "device_info" TEXT,
        "ip_address" VARCHAR(45),
        "expires_at" TIMESTAMPTZ NOT NULL,
        "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        "last_used_at" TIMESTAMPTZ,
        CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("user_id")
          REFERENCES "admin_users"("id") ON DELETE CASCADE
      )
    `);

    // Create audit_logs table
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" UUID,
        "action" VARCHAR(100) NOT NULL,
        "resource" VARCHAR(50),
        "resource_id" UUID,
        "ip_address" VARCHAR(45),
        "user_agent" TEXT,
        "metadata" JSONB,
        "created_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_audit_logs_user" FOREIGN KEY ("user_id")
          REFERENCES "admin_users"("id") ON DELETE SET NULL
      )
    `);

    // Create indexes for invitations
    await queryRunner.query(`CREATE INDEX "IDX_invitations_email" ON "invitations" ("email")`);
    await queryRunner.query(`CREATE INDEX "IDX_invitations_token" ON "invitations" ("token")`);
    await queryRunner.query(`CREATE INDEX "IDX_invitations_status" ON "invitations" ("status")`);

    // Create indexes for refresh_tokens
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_user_id" ON "refresh_tokens" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_token_hash" ON "refresh_tokens" ("token_hash")`);

    // Create indexes for audit_logs
    await queryRunner.query(`CREATE INDEX "IDX_audit_logs_user_id" ON "audit_logs" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_logs_action" ON "audit_logs" ("action")`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_logs_resource" ON "audit_logs" ("resource")`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_logs_created_at" ON "audit_logs" ("created_at")`);

    // Create indexes for admin_users new fields
    await queryRunner.query(`CREATE INDEX "IDX_admin_users_status" ON "admin_users" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_admin_users_email_verified" ON "admin_users" ("email_verified")`);
    await queryRunner.query(`CREATE INDEX "IDX_admin_users_deleted_at" ON "admin_users" ("deleted_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`DROP INDEX "IDX_admin_users_deleted_at"`);
    await queryRunner.query(`DROP INDEX "IDX_admin_users_email_verified"`);
    await queryRunner.query(`DROP INDEX "IDX_admin_users_status"`);
    await queryRunner.query(`DROP INDEX "IDX_audit_logs_created_at"`);
    await queryRunner.query(`DROP INDEX "IDX_audit_logs_resource"`);
    await queryRunner.query(`DROP INDEX "IDX_audit_logs_action"`);
    await queryRunner.query(`DROP INDEX "IDX_audit_logs_user_id"`);
    await queryRunner.query(`DROP INDEX "IDX_refresh_tokens_token_hash"`);
    await queryRunner.query(`DROP INDEX "IDX_refresh_tokens_user_id"`);
    await queryRunner.query(`DROP INDEX "IDX_invitations_status"`);
    await queryRunner.query(`DROP INDEX "IDX_invitations_token"`);
    await queryRunner.query(`DROP INDEX "IDX_invitations_email"`);

    // Drop tables
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(`DROP TABLE "invitations"`);

    // Remove columns from admin_users
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      DROP COLUMN "status",
      DROP COLUMN "email_verified",
      DROP COLUMN "email_verification_token",
      DROP COLUMN "email_verification_expires",
      DROP COLUMN "password_reset_token",
      DROP COLUMN "password_reset_expires",
      DROP COLUMN "failed_login_attempts",
      DROP COLUMN "locked_until",
      DROP COLUMN "last_login_at",
      DROP COLUMN "two_factor_secret",
      DROP COLUMN "two_factor_enabled",
      DROP COLUMN "phone",
      DROP COLUMN "avatar_url",
      DROP COLUMN "deleted_at"
    `);

    // Reset role column default
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      ALTER COLUMN "role" DROP DEFAULT
    `);

    // Drop enum types
    await queryRunner.query(`DROP TYPE "invitation_status_enum"`);
    await queryRunner.query(`DROP TYPE "admin_user_status_enum"`);
  }
}
