import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { SmsTemplate, TemplateStatus } from '../../entities/sms-template.entity';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';

@Injectable()
export class SmsTemplateService {
  private readonly logger = new Logger(SmsTemplateService.name);

  constructor(
    @InjectRepository(SmsTemplate)
    private readonly templateRepository: Repository<SmsTemplate>,
  ) {}

  /**
   * Extract template variables from content
   * Finds all {variable} or {#var#} patterns in the template
   * For DLT templates with {#var#}, creates indexed variable names: var1, var2, etc.
   */
  private extractVariables(content: string): string[] {
    // First try to match Fast2SMS DLT format: {#var#}
    const dltRegex = /\{#var#\}/g;
    const dltMatches = content.match(dltRegex);

    if (dltMatches && dltMatches.length > 0) {
      // For DLT templates, create indexed variable names
      return dltMatches.map((_, index) => `var${index + 1}`);
    }

    // Fall back to custom format: {variable_name}
    const customRegex = /\{([a-zA-Z0-9_]+)\}/g;
    const variables: string[] = [];
    let match;

    while ((match = customRegex.exec(content)) !== null) {
      if (!variables.includes(match[1])) {
        variables.push(match[1]);
      }
    }

    return variables;
  }

  /**
   * Calculate SMS count based on character length
   * GSM-7: 160 chars per SMS
   * Unicode: 70 chars per SMS
   */
  private calculateSMSCount(content: string, isUnicode: boolean): number {
    const limit = isUnicode ? 70 : 160;
    return Math.ceil(content.length / limit);
  }

  /**
   * Check if content contains Unicode characters
   */
  private isUnicode(content: string): boolean {
    // Check for common Unicode ranges (Hindi, Gujarati, etc.)
    const unicodeRegex = /[^\x00-\x7F]/;
    return unicodeRegex.test(content);
  }

  /**
   * Create a new SMS template
   */
  async create(createTemplateDto: CreateTemplateDto): Promise<SmsTemplate> {
    // Check if template name already exists
    const existing = await this.templateRepository.findOne({
      where: { name: createTemplateDto.name },
    });

    if (existing) {
      throw new ConflictException(`Template with name "${createTemplateDto.name}" already exists`);
    }

    // Extract variables and calculate metrics
    const variables = this.extractVariables(createTemplateDto.content);
    const isUnicodeContent = this.isUnicode(createTemplateDto.content);
    const characterCount = createTemplateDto.content.length;
    const estimatedSmsCount = this.calculateSMSCount(createTemplateDto.content, isUnicodeContent);

    const template = this.templateRepository.create({
      ...createTemplateDto,
      variables,
      is_unicode: isUnicodeContent,
      character_count: characterCount,
      estimated_sms_count: estimatedSmsCount,
      status: TemplateStatus.DRAFT,
    });

    const saved = await this.templateRepository.save(template);
    this.logger.log(`Template created: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Get all templates with optional filtering
   */
  async findAll(params?: {
    category?: string;
    status?: TemplateStatus;
    search?: string;
  }): Promise<SmsTemplate[]> {
    const where: any = {};

    if (params?.category) {
      where.category = params.category;
    }

    if (params?.status) {
      where.status = params.status;
    }

    if (params?.search) {
      where.name = Like(`%${params.search}%`);
    }

    return this.templateRepository.find({
      where,
      order: { created_at: 'DESC' },
    });
  }

  /**
   * Get a single template by ID
   */
  async findOne(id: string): Promise<SmsTemplate> {
    const template = await this.templateRepository.findOne({
      where: { id },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }

    return template;
  }

  /**
   * Get a template by name
   */
  async findByName(name: string): Promise<SmsTemplate | null> {
    return this.templateRepository.findOne({
      where: { name },
    });
  }

  /**
   * Update a template
   */
  async update(id: string, updateTemplateDto: UpdateTemplateDto): Promise<SmsTemplate> {
    const template = await this.findOne(id);

    // If name is being changed, check for duplicates
    if (updateTemplateDto.name && updateTemplateDto.name !== template.name) {
      const existing = await this.templateRepository.findOne({
        where: { name: updateTemplateDto.name },
      });

      if (existing) {
        throw new ConflictException(`Template with name "${updateTemplateDto.name}" already exists`);
      }
    }

    // If content is being updated, recalculate metrics
    if (updateTemplateDto.content) {
      const variables = this.extractVariables(updateTemplateDto.content);
      const isUnicodeContent = this.isUnicode(updateTemplateDto.content);
      const characterCount = updateTemplateDto.content.length;
      const estimatedSmsCount = this.calculateSMSCount(updateTemplateDto.content, isUnicodeContent);

      Object.assign(template, {
        ...updateTemplateDto,
        variables,
        is_unicode: isUnicodeContent,
        character_count: characterCount,
        estimated_sms_count: estimatedSmsCount,
      });
    } else {
      Object.assign(template, updateTemplateDto);
    }

    const saved = await this.templateRepository.save(template);
    this.logger.log(`Template updated: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Delete a template
   */
  async remove(id: string): Promise<void> {
    const template = await this.findOne(id);

    await this.templateRepository.remove(template);
    this.logger.log(`Template deleted: ${template.name} (${id})`);
  }

  /**
   * Activate a template (change status to active)
   */
  async activate(id: string): Promise<SmsTemplate> {
    const template = await this.findOne(id);
    template.status = TemplateStatus.ACTIVE;

    const saved = await this.templateRepository.save(template);
    this.logger.log(`Template activated: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Archive a template
   */
  async archive(id: string): Promise<SmsTemplate> {
    const template = await this.findOne(id);
    template.status = TemplateStatus.ARCHIVED;

    const saved = await this.templateRepository.save(template);
    this.logger.log(`Template archived: ${saved.name} (${saved.id})`);

    return saved;
  }

  /**
   * Preview template with sample data
   */
  async preview(id: string, data: Record<string, string>): Promise<{ message: string; sms_count: number }> {
    const template = await this.findOne(id);

    let message = template.content;

    // Replace variables with provided data
    template.variables.forEach((variable) => {
      const value = data[variable] || `{${variable}}`;
      message = message.replace(new RegExp(`\\{${variable}\\}`, 'g'), value);
    });

    const isUnicodeContent = this.isUnicode(message);
    const smsCount = this.calculateSMSCount(message, isUnicodeContent);

    return { message, sms_count: smsCount };
  }

  /**
   * Increment usage count for a template
   */
  async incrementUsage(id: string): Promise<void> {
    await this.templateRepository.increment(
      { id },
      'usage_count',
      1,
    );

    await this.templateRepository.update(id, {
      last_used_at: new Date(),
    });
  }

  /**
   * Validate template variables against provided data
   */
  validateTemplateData(template: SmsTemplate, data: Record<string, string>): {
    valid: boolean;
    missing_variables: string[];
  } {
    const missingVariables = template.variables.filter(
      (variable) => !data[variable] || data[variable].trim() === '',
    );

    return {
      valid: missingVariables.length === 0,
      missing_variables: missingVariables,
    };
  }

  /**
   * Render template with data
   */
  renderTemplate(template: SmsTemplate, data: Record<string, string>): string {
    let message = template.content;

    // Check if template uses DLT format {#var#}
    if (message.includes('{#var#}')) {
      // Replace {#var#} placeholders with values in order
      template.variables.forEach((variable) => {
        const value = data[variable] || '';
        message = message.replace('{#var#}', value);
      });
    } else {
      // Custom format: replace {variable_name} with values
      template.variables.forEach((variable) => {
        const value = data[variable] || '';
        message = message.replace(new RegExp(`\\{${variable}\\}`, 'g'), value);
      });
    }

    return message;
  }

  /**
   * Extract variable values for Fast2SMS DLT format (pipe-separated)
   */
  extractVariableValues(template: SmsTemplate, data: Record<string, string>): string {
    this.logger.log(`=== Extracting DLT Variables ===`);
    this.logger.log(`Template: ${template.name}`);
    this.logger.log(`Variables type: ${typeof template.variables}`);
    this.logger.log(`Variables: ${JSON.stringify(template.variables)}`);
    this.logger.log(`Data: ${JSON.stringify(data)}`);

    const values = template.variables.map((variable) => {
      const value = data[variable] || '';
      this.logger.log(`  ${variable} => "${value}"`);
      return value;
    });

    const result = values.join('|');
    this.logger.log(`Result: "${result}"`);
    this.logger.log(`Result type: ${typeof result}`);

    return result;
  }
}
