import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAIValidationToUploads1730321000000 implements MigrationInterface {
  name = 'AddAIValidationToUploads1730321000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "uploads"
      ADD COLUMN IF NOT EXISTS "ai_validated" BOOLEAN,
      ADD COLUMN IF NOT EXISTS "ai_is_valid" BOOLEAN,
      ADD COLUMN IF NOT EXISTS "ai_is_form17c" BOOLEAN,
      ADD COLUMN IF NOT EXISTS "ai_quality_score" INTEGER,
      ADD COLUMN IF NOT EXISTS "ai_is_complete" BOOLEAN,
      ADD COLUMN IF NOT EXISTS "ai_is_readable" BOOLEAN,
      ADD COLUMN IF NOT EXISTS "ai_is_filled" BOOLEAN,
      ADD COLUMN IF NOT EXISTS "ai_issues" JSONB,
      ADD COLUMN IF NOT EXISTS "ai_confidence" INTEGER,
      ADD COLUMN IF NOT EXISTS "ai_validated_at" TIMESTAMPTZ
    `);

    // Create index on ai_is_valid for filtering
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_uploads_ai_is_valid" ON "uploads" ("ai_is_valid")
    `);

    // Create index on ai_validated for filtering
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_uploads_ai_validated" ON "uploads" ("ai_validated")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_uploads_ai_validated"`);
    await queryRunner.query(`DROP INDEX "IDX_uploads_ai_is_valid"`);

    await queryRunner.query(`
      ALTER TABLE "uploads"
      DROP COLUMN "ai_validated",
      DROP COLUMN "ai_is_valid",
      DROP COLUMN "ai_is_form17c",
      DROP COLUMN "ai_quality_score",
      DROP COLUMN "ai_is_complete",
      DROP COLUMN "ai_is_readable",
      DROP COLUMN "ai_is_filled",
      DROP COLUMN "ai_issues",
      DROP COLUMN "ai_confidence",
      DROP COLUMN "ai_validated_at"
    `);
  }
}
