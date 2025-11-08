import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCampaignAndRuleToOutboundSms1762141110590 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add campaign_id column
        await queryRunner.query(`
            ALTER TABLE outbound_sms
            ADD COLUMN campaign_id UUID NULL
        `);

        // Add rule_id column
        await queryRunner.query(`
            ALTER TABLE outbound_sms
            ADD COLUMN rule_id UUID NULL
        `);

        // Add delivered_at column
        await queryRunner.query(`
            ALTER TABLE outbound_sms
            ADD COLUMN delivered_at TIMESTAMPTZ NULL
        `);

        // Add foreign key constraints
        await queryRunner.query(`
            ALTER TABLE outbound_sms
            ADD CONSTRAINT fk_outbound_sms_campaign
            FOREIGN KEY (campaign_id)
            REFERENCES sms_campaigns(id)
            ON DELETE SET NULL
        `);

        await queryRunner.query(`
            ALTER TABLE outbound_sms
            ADD CONSTRAINT fk_outbound_sms_rule
            FOREIGN KEY (rule_id)
            REFERENCES sms_rules(id)
            ON DELETE SET NULL
        `);

        // Add indexes for better query performance
        await queryRunner.query(`
            CREATE INDEX idx_outbound_sms_campaign_id ON outbound_sms(campaign_id)
        `);

        await queryRunner.query(`
            CREATE INDEX idx_outbound_sms_rule_id ON outbound_sms(rule_id)
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_outbound_sms_rule_id
        `);

        await queryRunner.query(`
            DROP INDEX IF EXISTS idx_outbound_sms_campaign_id
        `);

        // Drop foreign key constraints
        await queryRunner.query(`
            ALTER TABLE outbound_sms
            DROP CONSTRAINT IF EXISTS fk_outbound_sms_rule
        `);

        await queryRunner.query(`
            ALTER TABLE outbound_sms
            DROP CONSTRAINT IF EXISTS fk_outbound_sms_campaign
        `);

        // Drop columns
        await queryRunner.query(`
            ALTER TABLE outbound_sms
            DROP COLUMN IF EXISTS delivered_at
        `);

        await queryRunner.query(`
            ALTER TABLE outbound_sms
            DROP COLUMN IF EXISTS rule_id
        `);

        await queryRunner.query(`
            ALTER TABLE outbound_sms
            DROP COLUMN IF EXISTS campaign_id
        `);
    }

}
