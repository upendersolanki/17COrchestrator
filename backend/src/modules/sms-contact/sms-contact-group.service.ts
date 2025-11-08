import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SmsContactGroup } from '../../entities/sms-contact-group.entity';
import { CreateSmsContactGroupDto } from './dto/create-group.dto';
import { UpdateSmsContactGroupDto } from './dto/update-group.dto';

@Injectable()
export class SmsContactGroupService {
  private readonly logger = new Logger(SmsContactGroupService.name);

  constructor(
    @InjectRepository(SmsContactGroup)
    private readonly groupRepository: Repository<SmsContactGroup>,
  ) {}

  /**
   * Create a new contact group
   */
  async create(createGroupDto: CreateSmsContactGroupDto): Promise<SmsContactGroup> {
    // Check if group name already exists
    const existing = await this.groupRepository.findOne({
      where: { name: createGroupDto.name },
    });

    if (existing) {
      throw new ConflictException(`Group with name "${createGroupDto.name}" already exists`);
    }

    const group = this.groupRepository.create(createGroupDto);
    const saved = await this.groupRepository.save(group);

    this.logger.log(`SMS contact group created: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Get all contact groups
   */
  async findAll(params?: {
    active?: boolean;
    search?: string;
  }): Promise<SmsContactGroup[]> {
    const queryBuilder = this.groupRepository.createQueryBuilder('group');

    if (params?.active !== undefined) {
      queryBuilder.andWhere('group.active = :active', { active: params.active });
    }

    if (params?.search) {
      queryBuilder.andWhere('group.name ILIKE :search', {
        search: `%${params.search}%`,
      });
    }

    return queryBuilder.orderBy('group.created_at', 'DESC').getMany();
  }

  /**
   * Get a single group by ID
   */
  async findOne(id: string): Promise<SmsContactGroup> {
    const group = await this.groupRepository.findOne({
      where: { id },
      relations: ['contacts'],
    });

    if (!group) {
      throw new NotFoundException(`Group with ID ${id} not found`);
    }

    return group;
  }

  /**
   * Update a group
   */
  async update(id: string, updateGroupDto: UpdateSmsContactGroupDto): Promise<SmsContactGroup> {
    const group = await this.findOne(id);

    // If name is being changed, check for duplicates
    if (updateGroupDto.name && updateGroupDto.name !== group.name) {
      const existing = await this.groupRepository.findOne({
        where: { name: updateGroupDto.name },
      });

      if (existing) {
        throw new ConflictException(`Group with name "${updateGroupDto.name}" already exists`);
      }
    }

    Object.assign(group, updateGroupDto);
    const saved = await this.groupRepository.save(group);

    this.logger.log(`SMS contact group updated: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Delete a group
   */
  async remove(id: string): Promise<void> {
    const group = await this.findOne(id);

    // Remove all contacts from this group by deleting junction table entries
    // This ensures contacts don't show deleted groups
    await this.groupRepository.query(
      `DELETE FROM sms_contact_group_members WHERE group_id = $1`,
      [id],
    );

    await this.groupRepository.remove(group);
    this.logger.log(`SMS contact group deleted: ${group.name} (${id})`);
  }

  /**
   * Get group statistics
   */
  async getStatistics(): Promise<{
    total_groups: number;
    active_groups: number;
    total_members: number;
  }> {
    const total = await this.groupRepository.count();
    const active = await this.groupRepository.count({ where: { active: true } });

    const result = await this.groupRepository
      .createQueryBuilder('group')
      .select('SUM(group.member_count)', 'total_members')
      .getRawOne();

    return {
      total_groups: total,
      active_groups: active,
      total_members: parseInt(result.total_members) || 0,
    };
  }

  /**
   * Recalculate member counts for all groups
   * This is useful to fix any discrepancies in the cached counts
   */
  async recalculateAllMemberCounts(): Promise<{
    updated: number;
    groups: Array<{ id: string; name: string; old_count: number; new_count: number }>;
  }> {
    const groups = await this.groupRepository.find();
    const updates = [];

    for (const group of groups) {
      const oldCount = group.member_count;

      // Count actual members by querying the junction table
      const result = await this.groupRepository.query(
        `SELECT COUNT(*) as count
         FROM sms_contact_group_members
         WHERE group_id = $1`,
        [group.id],
      );
      const actualCount = parseInt(result[0]?.count || '0');

      if (oldCount !== actualCount) {
        await this.groupRepository.update(group.id, { member_count: actualCount });
        updates.push({
          id: group.id,
          name: group.name,
          old_count: oldCount,
          new_count: actualCount,
        });
        this.logger.log(`Updated member count for group ${group.name}: ${oldCount} -> ${actualCount}`);
      }
    }

    this.logger.log(`Recalculated member counts for ${updates.length} groups`);

    return {
      updated: updates.length,
      groups: updates,
    };
  }

  /**
   * Clean up orphaned group memberships
   * Removes junction table entries for groups that no longer exist
   */
  async cleanupOrphanedMemberships(): Promise<{
    removed: number;
  }> {
    // Find all group IDs in the junction table that don't exist in the groups table
    const result = await this.groupRepository.query(
      `DELETE FROM sms_contact_group_members
       WHERE group_id NOT IN (SELECT id FROM sms_contact_groups)
       RETURNING group_id`,
    );

    const removed = result.length;
    this.logger.log(`Cleaned up ${removed} orphaned group membership(s)`);

    return {
      removed,
    };
  }
}
