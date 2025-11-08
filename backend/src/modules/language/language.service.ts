import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Language } from '../../entities/language.entity';
import { CreateLanguageDto } from './dto/create-language.dto';
import { UpdateLanguageDto } from './dto/update-language.dto';

@Injectable()
export class LanguageService {
  constructor(
    @InjectRepository(Language)
    private languageRepository: Repository<Language>,
  ) {}

  async create(createLanguageDto: CreateLanguageDto): Promise<Language> {
    const language = this.languageRepository.create(createLanguageDto);
    return this.languageRepository.save(language);
  }

  async findAll(): Promise<Language[]> {
    return this.languageRepository.find({
      order: {
        sort_order: 'ASC',
        language_name: 'ASC',
      },
    });
  }

  async findAllActive(): Promise<Language[]> {
    return this.languageRepository.find({
      where: { active: true },
      order: {
        sort_order: 'ASC',
        language_name: 'ASC',
      },
    });
  }

  async findOne(id: string): Promise<Language> {
    const language = await this.languageRepository.findOne({ where: { id } });
    if (!language) {
      throw new NotFoundException(`Language with ID ${id} not found`);
    }
    return language;
  }

  async update(id: string, updateLanguageDto: UpdateLanguageDto): Promise<Language> {
    const language = await this.findOne(id);
    Object.assign(language, updateLanguageDto);
    return this.languageRepository.save(language);
  }

  async remove(id: string): Promise<void> {
    const language = await this.findOne(id);
    await this.languageRepository.remove(language);
  }

  async seed(): Promise<Language[]> {
    const languages = [
      {
        language_code: 'en',
        language_name: 'English',
        native_name: 'English',
        active: true,
        sort_order: 1,
      },
      {
        language_code: 'hi',
        language_name: 'Hindi',
        native_name: 'हिन्दी',
        active: true,
        sort_order: 2,
      },
      {
        language_code: 'mr',
        language_name: 'Marathi',
        native_name: 'मराठी',
        active: true,
        sort_order: 3,
      },
      {
        language_code: 'bn',
        language_name: 'Bengali',
        native_name: 'বাংলা',
        active: true,
        sort_order: 4,
      },
      {
        language_code: 'te',
        language_name: 'Telugu',
        native_name: 'తెలుగు',
        active: true,
        sort_order: 5,
      },
      {
        language_code: 'ta',
        language_name: 'Tamil',
        native_name: 'தமிழ்',
        active: true,
        sort_order: 6,
      },
      {
        language_code: 'gu',
        language_name: 'Gujarati',
        native_name: 'ગુજરાતી',
        active: true,
        sort_order: 7,
      },
      {
        language_code: 'kn',
        language_name: 'Kannada',
        native_name: 'ಕನ್ನಡ',
        active: true,
        sort_order: 8,
      },
      {
        language_code: 'ml',
        language_name: 'Malayalam',
        native_name: 'മലയാളം',
        active: true,
        sort_order: 9,
      },
      {
        language_code: 'pa',
        language_name: 'Punjabi',
        native_name: 'ਪੰਜਾਬੀ',
        active: true,
        sort_order: 10,
      },
    ];

    const savedLanguages: Language[] = [];
    for (const langData of languages) {
      const existing = await this.languageRepository.findOne({
        where: { language_code: langData.language_code },
      });

      if (!existing) {
        const language = this.languageRepository.create(langData);
        savedLanguages.push(await this.languageRepository.save(language));
      } else {
        savedLanguages.push(existing);
      }
    }

    return savedLanguages;
  }
}
