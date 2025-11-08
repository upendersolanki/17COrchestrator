import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class AddLanguagesTable1705000002000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'languages',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },
          {
            name: 'language_code',
            type: 'text',
            isUnique: true,
            isNullable: false,
          },
          {
            name: 'language_name',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'native_name',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'active',
            type: 'boolean',
            default: true,
          },
          {
            name: 'sort_order',
            type: 'int',
            default: 0,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Create index on language_code for faster lookups
    await queryRunner.createIndex(
      'languages',
      new TableIndex({
        name: 'IDX_LANGUAGE_CODE',
        columnNames: ['language_code'],
      }),
    );

    // Seed default languages
    await queryRunner.query(`
      INSERT INTO languages (language_code, language_name, native_name, active, sort_order) VALUES
      ('en', 'English', 'English', true, 1),
      ('hi', 'Hindi', 'हिन्दी', true, 2),
      ('mr', 'Marathi', 'मराठी', true, 3),
      ('bn', 'Bengali', 'বাংলা', true, 4),
      ('te', 'Telugu', 'తెలుగు', true, 5),
      ('ta', 'Tamil', 'தமிழ்', true, 6),
      ('gu', 'Gujarati', 'ગુજરાતી', true, 7),
      ('kn', 'Kannada', 'ಕನ್ನಡ', true, 8),
      ('ml', 'Malayalam', 'മലയാളം', true, 9),
      ('pa', 'Punjabi', 'ਪੰਜਾਬੀ', true, 10)
      ON CONFLICT (language_code) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('languages');
  }
}
