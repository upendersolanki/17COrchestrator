import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIsActiveToACs1730988000000 implements MigrationInterface {
  name = 'AddIsActiveToACs1730988000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add is_active column to acs table, default to true
    await queryRunner.query(
      `ALTER TABLE "acs" ADD "is_active" boolean NOT NULL DEFAULT true`,
    );

    // Create index for better query performance
    await queryRunner.query(
      `CREATE INDEX "IDX_acs_is_active" ON "acs" ("is_active")`,
    );

    // Create index for state filter
    await queryRunner.query(
      `CREATE INDEX "IDX_acs_state" ON "acs" ("state")`,
    );

    // Create index for election_date filter
    await queryRunner.query(
      `CREATE INDEX "IDX_acs_election_date" ON "acs" ("election_date")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_acs_election_date"`);
    await queryRunner.query(`DROP INDEX "IDX_acs_state"`);
    await queryRunner.query(`DROP INDEX "IDX_acs_is_active"`);
    await queryRunner.query(`ALTER TABLE "acs" DROP COLUMN "is_active"`);
  }
}
