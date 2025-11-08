import { MigrationInterface, QueryRunner } from "typeorm";

export class LinkSmsContactToContact1761600000000 implements MigrationInterface {
    name = 'LinkSmsContactToContact1761600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add contact_id column to sms_contacts table
        await queryRunner.query(`ALTER TABLE "sms_contacts" ADD "contact_id" uuid`);

        // Add foreign key constraint
        await queryRunner.query(`ALTER TABLE "sms_contacts" ADD CONSTRAINT "FK_sms_contacts_contact" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE`);

        // Add index on contact_id for better query performance
        await queryRunner.query(`CREATE INDEX "IDX_sms_contacts_contact_id" ON "sms_contacts" ("contact_id")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop index
        await queryRunner.query(`DROP INDEX "public"."IDX_sms_contacts_contact_id"`);

        // Drop foreign key constraint
        await queryRunner.query(`ALTER TABLE "sms_contacts" DROP CONSTRAINT "FK_sms_contacts_contact"`);

        // Drop column
        await queryRunner.query(`ALTER TABLE "sms_contacts" DROP COLUMN "contact_id"`);
    }
}
