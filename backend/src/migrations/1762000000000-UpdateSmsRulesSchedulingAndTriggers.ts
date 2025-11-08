import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateSmsRulesSchedulingAndTriggers1762000000000
  implements MigrationInterface
{
  name = 'UpdateSmsRulesSchedulingAndTriggers1762000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create new scheduling_mode enum type
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sms_rules_scheduling_mode_enum') THEN
          CREATE TYPE "sms_rules_scheduling_mode_enum" AS ENUM (
            'fixed_date_time',
            'ac_election_start_time',
            'ac_election_end_time'
          );
        END IF;
      END$$;
    `);

    // Update existing scheduling_mode column from text to enum
    // First, update any existing 'ac_election_time' values to 'ac_election_start_time'
    await queryRunner.query(`
      UPDATE "sms_rules"
      SET "scheduling_mode" = 'ac_election_start_time'
      WHERE "scheduling_mode" = 'ac_election_time'
    `);

    // Convert 'fixed_time' values to 'fixed_date_time'
    await queryRunner.query(`
      UPDATE "sms_rules"
      SET "scheduling_mode" = 'fixed_date_time'
      WHERE "scheduling_mode" = 'fixed_time'
    `);

    // Drop the default value BEFORE changing column type (required for type conversion)
    await queryRunner.query(`
      ALTER TABLE "sms_rules"
      ALTER COLUMN "scheduling_mode" DROP DEFAULT
    `);

    // Alter the column type to use the enum
    await queryRunner.query(`
      ALTER TABLE "sms_rules"
      ALTER COLUMN "scheduling_mode"
      TYPE "sms_rules_scheduling_mode_enum"
      USING CASE
        WHEN "scheduling_mode" = 'fixed_date_time' THEN 'fixed_date_time'::"sms_rules_scheduling_mode_enum"
        WHEN "scheduling_mode" = 'ac_election_start_time' THEN 'ac_election_start_time'::"sms_rules_scheduling_mode_enum"
        WHEN "scheduling_mode" = 'ac_election_end_time' THEN 'ac_election_end_time'::"sms_rules_scheduling_mode_enum"
        ELSE NULL
      END
    `);

    // Note: We cannot easily remove 'event_based' and 'data_based' from the existing enum
    // in PostgreSQL without recreating it. Instead, these values will be prevented at the
    // application level through the updated enum definition in the entity.
    // The database will still allow these values, but the application won't use them.
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Convert scheduling_mode back to text
    await queryRunner.query(`
      ALTER TABLE "sms_rules"
      ALTER COLUMN "scheduling_mode"
      TYPE text
      USING CASE
        WHEN "scheduling_mode"::text = 'fixed_date_time' THEN 'fixed_time'
        WHEN "scheduling_mode"::text = 'ac_election_start_time' THEN 'ac_election_time'
        WHEN "scheduling_mode"::text = 'ac_election_end_time' THEN 'ac_election_time'
        ELSE 'fixed_time'
      END
    `);

    // Restore default value
    await queryRunner.query(`
      ALTER TABLE "sms_rules"
      ALTER COLUMN "scheduling_mode" SET DEFAULT 'fixed_time'
    `);

    // Drop the scheduling_mode enum type
    await queryRunner.query(`
      DROP TYPE IF EXISTS "sms_rules_scheduling_mode_enum"
    `);
  }
}
