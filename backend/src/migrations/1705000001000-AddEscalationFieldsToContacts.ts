import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddEscalationFieldsToContacts1705000001000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add escalation fields to contacts table
    await queryRunner.addColumn(
      'contacts',
      new TableColumn({
        name: 'escalation_l1_name',
        type: 'text',
        isNullable: true,
      }),
    );

    await queryRunner.addColumn(
      'contacts',
      new TableColumn({
        name: 'escalation_l1_role',
        type: 'text',
        isNullable: true,
      }),
    );

    await queryRunner.addColumn(
      'contacts',
      new TableColumn({
        name: 'escalation_l1_phone',
        type: 'text',
        isNullable: true,
      }),
    );

    await queryRunner.addColumn(
      'contacts',
      new TableColumn({
        name: 'escalation_l2_name',
        type: 'text',
        isNullable: true,
      }),
    );

    await queryRunner.addColumn(
      'contacts',
      new TableColumn({
        name: 'escalation_l2_role',
        type: 'text',
        isNullable: true,
      }),
    );

    await queryRunner.addColumn(
      'contacts',
      new TableColumn({
        name: 'escalation_l2_phone',
        type: 'text',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('contacts', 'escalation_l2_phone');
    await queryRunner.dropColumn('contacts', 'escalation_l2_role');
    await queryRunner.dropColumn('contacts', 'escalation_l2_name');
    await queryRunner.dropColumn('contacts', 'escalation_l1_phone');
    await queryRunner.dropColumn('contacts', 'escalation_l1_role');
    await queryRunner.dropColumn('contacts', 'escalation_l1_name');
  }
}
