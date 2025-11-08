import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStateToACs1761800000000 implements MigrationInterface {
  name = 'AddStateToACs1761800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add state column to acs table
    await queryRunner.query(`
      ALTER TABLE "acs"
      ADD COLUMN IF NOT EXISTS "state" text NOT NULL DEFAULT 'Bihar'
    `);

    // Update all existing records to have state as 'Bihar'
    await queryRunner.query(`
      UPDATE "acs" SET "state" = 'Bihar' WHERE "state" IS NULL OR "state" = ''
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Remove state column
    await queryRunner.query(`
      ALTER TABLE "acs" DROP COLUMN IF EXISTS "state"
    `);
  }
}
