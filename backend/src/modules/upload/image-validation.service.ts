import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { AppSettingsService } from '../app-settings/app-settings.service';

export interface ImageValidationResult {
  isValid: boolean;
  isForm17C: boolean;
  qualityScore: number; // 0-100
  isComplete: boolean; // All parts visible, not cut off
  isReadable: boolean; // Text is clear and readable
  isFilled: boolean; // Form appears to be filled/signed
  issues: string[]; // List of specific issues found
  confidence: number; // 0-100, AI's confidence in the assessment
}

@Injectable()
export class ImageValidationService {
  private readonly logger = new Logger(ImageValidationService.name);
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;
  private initialized = false;

  constructor(private appSettingsService: AppSettingsService) {}

  /**
   * Initialize Gemini API with key from database settings
   */
  private async initialize(): Promise<boolean> {
    if (this.initialized) {
      return this.model !== null;
    }

    this.initialized = true;

    const apiKey = await this.appSettingsService.getGeminiApiKey();

    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      this.logger.warn('Gemini API key not configured in settings - image validation will be skipped');
      return false;
    }

    try {
      this.genAI = new GoogleGenerativeAI(apiKey);
      // Use gemini-1.5-flash for fast and cost-effective validation
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      this.logger.log('Image validation service initialized with Gemini API from database settings');
      return true;
    } catch (error) {
      this.logger.error('Failed to initialize Gemini API:', error);
      return false;
    }
  }

  /**
   * Validate a Form 17C image using Google Gemini Vision API
   */
  async validateForm17CImage(imageBase64: string): Promise<ImageValidationResult> {
    // Initialize Gemini API if not already done
    const isInitialized = await this.initialize();

    // If API key not configured, return default valid result
    if (!isInitialized || !this.model) {
      this.logger.warn('Skipping image validation - Gemini API not configured');
      return {
        isValid: true,
        isForm17C: true,
        qualityScore: 100,
        isComplete: true,
        isReadable: true,
        isFilled: true,
        issues: [],
        confidence: 0,
      };
    }

    try {
      // Remove data URL prefix if present
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');

      const prompt = `You are an expert at validating election documents. Analyze this image carefully and determine if it's a valid Form 17C (Account of Votes Recorded) document from Indian elections.

Form 17C is an official election document titled "FORM 17C" or "ANNEXURE 54" at the top, with sections for:
- Part I: Account of Votes Recorded
- Part II: Result of Counting
- Details like Polling Station, Control Unit, Ballot Unit numbers
- Table with candidate names and vote counts
- Signatures of polling agents and officers

Please analyze and respond in STRICT JSON format (no markdown, no code blocks, just pure JSON):
{
  "isForm17C": boolean (is this actually a Form 17C document?),
  "qualityScore": number 0-100 (overall image quality),
  "isComplete": boolean (are all parts visible, nothing cut off?),
  "isReadable": boolean (is the text clear and legible?),
  "isFilled": boolean (does it appear to be filled with data/signatures?),
  "issues": string array (list specific problems found, e.g., "Top of form is cut off", "Blurry text", "Not a Form 17C - appears to be a photo", "Missing signatures"),
  "confidence": number 0-100 (how confident are you in this assessment?)
}

Important validation rules:
- Reject if this is a photo of people, scenery, or unrelated content
- Reject if this is a blank white/colored page
- Reject if text is too blurry to read
- Reject if significant portions are cut off
- Accept only if it looks like an official Form 17C document

Provide ONLY the JSON response, nothing else.`;

      const geminiResult = await this.model.generateContent([
        {
          inlineData: {
            mimeType: 'image/jpeg',
            data: base64Data,
          },
        },
        prompt,
      ]);

      const response = await geminiResult.response;
      const text = response.text().trim();

      // Remove markdown code blocks if present
      let jsonText = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      // Parse the JSON response
      const validation = JSON.parse(jsonText);

      // Calculate overall validity
      const isValid =
        validation.isForm17C &&
        validation.qualityScore >= 50 &&
        validation.isComplete &&
        validation.isReadable;

      const result: ImageValidationResult = {
        isValid,
        isForm17C: validation.isForm17C,
        qualityScore: validation.qualityScore,
        isComplete: validation.isComplete,
        isReadable: validation.isReadable,
        isFilled: validation.isFilled,
        issues: validation.issues || [],
        confidence: validation.confidence,
      };

      this.logger.log(`Image validation completed: ${result.isValid ? 'VALID' : 'INVALID'} (score: ${result.qualityScore}, confidence: ${result.confidence})`);

      if (!result.isValid) {
        this.logger.warn(`Validation issues: ${result.issues.join(', ')}`);
      }

      return result;
    } catch (error) {
      this.logger.error('Error during image validation:', error);

      // On error, return a cautious result that flags for manual review
      return {
        isValid: false,
        isForm17C: false,
        qualityScore: 0,
        isComplete: false,
        isReadable: false,
        isFilled: false,
        issues: ['Validation error - requires manual review: ' + error.message],
        confidence: 0,
      };
    }
  }

  /**
   * Batch validate multiple images
   */
  async validateMultipleImages(imagesBase64: string[]): Promise<ImageValidationResult[]> {
    const results: ImageValidationResult[] = [];

    for (const imageBase64 of imagesBase64) {
      const result = await this.validateForm17CImage(imageBase64);
      results.push(result);

      // Add small delay between requests to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    return results;
  }
}
