import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnhanceSmsRulesForBoothTargeting1761700000000
  implements MigrationInterface
{
  name = 'EnhanceSmsRulesForBoothTargeting1761700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add new trigger type for booth-based rules
    await queryRunner.query(`
      ALTER TYPE "sms_rules_trigger_type_enum"
      ADD VALUE IF NOT EXISTS 'booth_based'
    `);

    // Add booth_targeting_enabled flag to identify rules that use booth contacts
    await queryRunner.query(`
      ALTER TABLE "sms_rules"
      ADD COLUMN IF NOT EXISTS "booth_targeting_enabled" boolean DEFAULT false
    `);

    // Add scheduling_mode to differentiate between fixed_time and ac_election_time
    await queryRunner.query(`
      ALTER TABLE "sms_rules"
      ADD COLUMN IF NOT EXISTS "scheduling_mode" text DEFAULT 'fixed_time'
    `);

    // Add index on booth_targeting_enabled for faster filtering
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_sms_rules_booth_targeting"
      ON "sms_rules" ("booth_targeting_enabled")
    `);

    // Add index on scheduling_mode for faster filtering
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_sms_rules_scheduling_mode"
      ON "sms_rules" ("scheduling_mode")
    `);

    // Add index on next_execution_at for efficient cron job queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_sms_rules_next_execution"
      ON "sms_rules" ("next_execution_at")
      WHERE "next_execution_at" IS NOT NULL AND "status" = 'active'
    `);

    // Create a table to track SMS rule executions per AC (for AC-based scheduling)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sms_rule_ac_executions" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "rule_id" uuid NOT NULL REFERENCES "sms_rules"("id") ON DELETE CASCADE,
        "ac_id" uuid NOT NULL REFERENCES "acs"("id") ON DELETE CASCADE,
        "execution_time" timestamptz NOT NULL,
        "executed_at" timestamptz,
        "status" text NOT NULL DEFAULT 'pending',
        "total_sent" integer DEFAULT 0,
        "total_failed" integer DEFAULT 0,
        "error_message" text,
        "created_at" timestamptz DEFAULT NOW(),
        "updated_at" timestamptz DEFAULT NOW(),
        UNIQUE("rule_id", "ac_id", "execution_time")
      )
    `);

    // Add indexes for efficient querying
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_rule_ac_exec_rule_id"
      ON "sms_rule_ac_executions" ("rule_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_rule_ac_exec_ac_id"
      ON "sms_rule_ac_executions" ("ac_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_rule_ac_exec_status"
      ON "sms_rule_ac_executions" ("status")
      WHERE "status" = 'pending'
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_rule_ac_exec_execution_time"
      ON "sms_rule_ac_executions" ("execution_time")
      WHERE "status" = 'pending'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_rule_ac_exec_execution_time"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_rule_ac_exec_status"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_rule_ac_exec_ac_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_rule_ac_exec_rule_id"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_sms_rules_next_execution"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_sms_rules_scheduling_mode"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_sms_rules_booth_targeting"`,
    );

    // Drop table
    await queryRunner.query(`DROP TABLE IF EXISTS "sms_rule_ac_executions"`);

    // Remove columns
    await queryRunner.query(
      `ALTER TABLE "sms_rules" DROP COLUMN IF EXISTS "scheduling_mode"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sms_rules" DROP COLUMN IF EXISTS "booth_targeting_enabled"`,
    );

    // Note: Cannot remove enum value in PostgreSQL, would require recreating the enum
  }
}
