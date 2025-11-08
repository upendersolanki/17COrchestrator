import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class AddRolesTable1705000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create roles table
    await queryRunner.createTable(
      new Table({
        name: 'roles',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },
          {
            name: 'role_key',
            type: 'text',
            isUnique: true,
          },
          {
            name: 'role_name',
            type: 'text',
          },
          {
            name: 'description',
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
            default: 'now()',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
          },
        ],
      }),
      true,
    );

    // Create index on role_key
    await queryRunner.createIndex(
      'roles',
      new TableIndex({
        name: 'IDX_roles_role_key',
        columnNames: ['role_key'],
      }),
    );

    // Alter contacts table: change role column from enum to text (if table exists)
    // Check if contacts table exists before altering
    const contactsTableExists = await queryRunner.hasTable('contacts');
    if (contactsTableExists) {
      await queryRunner.query(`
        ALTER TABLE contacts
        ALTER COLUMN role TYPE text
      `);
    }

    // Insert default roles
    await queryRunner.query(`
      INSERT INTO roles (role_key, role_name, description, active, sort_order)
      VALUES
        ('worker', 'Worker', 'Field worker responsible for booth data collection', true, 1),
        ('l1_supervisor', 'L1 Supervisor', 'First level supervisor overseeing workers', true, 2),
        ('l2_manager', 'L2 Manager', 'Second level manager overseeing supervisors', true, 3)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert contacts.role column back to enum
    await queryRunner.query(`
      CREATE TYPE contact_role_enum AS ENUM ('worker', 'l1_supervisor', 'l2_manager');
      ALTER TABLE contacts
      ALTER COLUMN role TYPE contact_role_enum USING role::contact_role_enum;
    `);

    // Drop roles table
    await queryRunner.dropTable('roles');
  }
}
