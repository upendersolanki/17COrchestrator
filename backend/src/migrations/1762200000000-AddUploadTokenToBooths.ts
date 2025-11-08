import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUploadTokenToBooths1762200000000 implements MigrationInterface {
  name = 'AddUploadTokenToBooths1762200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add upload_token column
    await queryRunner.query(
      `ALTER TABLE "booths" ADD COLUMN IF NOT EXISTS "upload_token" text NULL`,
    );

    // Add token_expires_at column
    await queryRunner.query(
      `ALTER TABLE "booths" ADD COLUMN IF NOT EXISTS "token_expires_at" TIMESTAMP WITH TIME ZONE NULL`,
    );

    // Add unique constraint on upload_token
    const hasConstraint = await queryRunner.query(
      `SELECT constraint_name FROM information_schema.table_constraints
       WHERE table_name = 'booths' AND constraint_name = 'booths_upload_token_key'`,
    );

    if (!hasConstraint || hasConstraint.length === 0) {
      await queryRunner.query(
        `ALTER TABLE "booths" ADD CONSTRAINT "booths_upload_token_key" UNIQUE ("upload_token")`,
      );
    }

    // Add index on upload_token
    const hasIndex = await queryRunner.query(
      `SELECT indexname FROM pg_indexes
       WHERE tablename = 'booths' AND indexname = 'idx_booths_upload_token'`,
    );

    if (!hasIndex || hasIndex.length === 0) {
      await queryRunner.query(
        `CREATE INDEX "idx_booths_upload_token" ON "booths" ("upload_token")`,
      );
    }

    console.log('✓ Added upload_token and token_expires_at columns to booths');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop index
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_booths_upload_token"`);

    // Drop unique constraint
    await queryRunner.query(
      `ALTER TABLE "booths" DROP CONSTRAINT IF EXISTS "booths_upload_token_key"`,
    );

    // Drop columns
    await queryRunner.query(`ALTER TABLE "booths" DROP COLUMN IF EXISTS "token_expires_at"`);
    await queryRunner.query(`ALTER TABLE "booths" DROP COLUMN IF EXISTS "upload_token"`);

    console.log('✓ Removed upload_token and token_expires_at columns from booths');
  }
}
