import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAppSettings1761568107851 implements MigrationInterface {
    name = 'AddAppSettings1761568107851'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "app_settings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "setting_key" text NOT NULL, "setting_value" jsonb NOT NULL, "description" text, "category" text NOT NULL DEFAULT 'general', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_fbd4883e4a11fe3b88302db7da6" UNIQUE ("setting_key"), CONSTRAINT "PK_4800b266ba790931744b3e53a74" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "app_settings"`);
    }

}
