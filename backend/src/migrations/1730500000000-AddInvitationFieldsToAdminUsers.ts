import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvitationFieldsToAdminUsers1730500000000 implements MigrationInterface {
  name = 'AddInvitationFieldsToAdminUsers1730500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add invitation fields to admin_users table
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      ADD COLUMN IF NOT EXISTS "invitation_token" TEXT,
      ADD COLUMN IF NOT EXISTS "invitation_expires" TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS "invited_by" UUID
    `);

    // Create index for invitation_token for faster lookups
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_admin_users_invitation_token"
      ON "admin_users" ("invitation_token")
    `);

    // Create index for invited_by for tracking who invited whom
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_admin_users_invited_by"
      ON "admin_users" ("invited_by")
    `);

    // Add foreign key constraint for invited_by
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      ADD CONSTRAINT "FK_admin_users_invited_by"
      FOREIGN KEY ("invited_by")
      REFERENCES "admin_users"("id")
      ON DELETE SET NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign key constraint
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      DROP CONSTRAINT IF EXISTS "FK_admin_users_invited_by"
    `);

    // Drop indexes
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_admin_users_invited_by"
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_admin_users_invitation_token"
    `);

    // Remove invitation fields from admin_users table
    await queryRunner.query(`
      ALTER TABLE "admin_users"
      DROP COLUMN IF EXISTS "invitation_token",
      DROP COLUMN IF EXISTS "invitation_expires",
      DROP COLUMN IF EXISTS "invited_by"
    `);
  }
}
