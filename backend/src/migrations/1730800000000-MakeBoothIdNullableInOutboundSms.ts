import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeBoothIdNullableInOutboundSms1730800000000 implements MigrationInterface {
  name = 'MakeBoothIdNullableInOutboundSms1730800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Make booth_id nullable in outbound_sms table
    // This allows SMS campaigns to send messages without booth context
    await queryRunner.query(`
      ALTER TABLE "outbound_sms"
      ALTER COLUMN "booth_id" DROP NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert: make booth_id NOT NULL again
    // Note: This will fail if there are any NULL booth_id values in the table
    await queryRunner.query(`
      ALTER TABLE "outbound_sms"
      ALTER COLUMN "booth_id" SET NOT NULL
    `);
  }
}
