import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../../entities/role.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
  ) {}

  async create(createRoleDto: CreateRoleDto): Promise<Role> {
    // Check if role_key already exists
    const existing = await this.roleRepository.findOne({
      where: { role_key: createRoleDto.role_key },
    });

    if (existing) {
      throw new ConflictException(`Role with key '${createRoleDto.role_key}' already exists`);
    }

    const role = this.roleRepository.create(createRoleDto);
    return this.roleRepository.save(role);
  }

  async findAll(): Promise<Role[]> {
    return this.roleRepository.find({
      order: {
        sort_order: 'ASC',
        role_name: 'ASC',
      },
    });
  }

  async findAllActive(): Promise<Role[]> {
    return this.roleRepository.find({
      where: { active: true },
      order: {
        sort_order: 'ASC',
        role_name: 'ASC',
      },
    });
  }

  async findOne(id: string): Promise<Role> {
    const role = await this.roleRepository.findOne({ where: { id } });
    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found`);
    }
    return role;
  }

  async findByKey(role_key: string): Promise<Role | null> {
    return this.roleRepository.findOne({ where: { role_key } });
  }

  async update(id: string, updateRoleDto: UpdateRoleDto): Promise<Role> {
    const role = await this.findOne(id);

    // If updating role_key, check for uniqueness
    if (updateRoleDto.role_key && updateRoleDto.role_key !== role.role_key) {
      const existing = await this.roleRepository.findOne({
        where: { role_key: updateRoleDto.role_key },
      });
      if (existing) {
        throw new ConflictException(`Role with key '${updateRoleDto.role_key}' already exists`);
      }
    }

    Object.assign(role, updateRoleDto);
    return this.roleRepository.save(role);
  }

  async remove(id: string): Promise<void> {
    const role = await this.findOne(id);
    await this.roleRepository.remove(role);
  }

  async seedDefaultRoles(): Promise<void> {
    const defaultRoles = [
      {
        role_key: 'worker',
        role_name: 'Worker',
        description: 'Field worker responsible for booth data collection',
        active: true,
        sort_order: 1,
      },
      {
        role_key: 'l1_supervisor',
        role_name: 'L1 Supervisor',
        description: 'First level supervisor overseeing workers',
        active: true,
        sort_order: 2,
      },
      {
        role_key: 'l2_manager',
        role_name: 'L2 Manager',
        description: 'Second level manager overseeing supervisors',
        active: true,
        sort_order: 3,
      },
    ];

    for (const roleData of defaultRoles) {
      const existing = await this.findByKey(roleData.role_key);
      if (!existing) {
        await this.create(roleData);
      }
    }
  }
}
