// apps/server/src/ai/gemini.service.ts

import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ConfigService } from '@nestjs/config';

export interface JobAnalysis {
  required_skills: string[];
  preferred_skills: string[];
  key_responsibilities: string[];
  experience_level: string;
  industry: string;
  keywords: string[];
}

export interface ExperienceMatch {
  experience_id: string;
  relevance_score: number;
  reasoning: string;
}

export interface MatchResult {
  selected_experiences: ExperienceMatch[];
  overall_fit_score: number;
}

export interface BulletOptimization {
  original: string;
  optimized: string;
  keywords_added: string[];
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    
    if (!apiKey) {
      this.logger.warn('GEMINI_API_KEY not found in environment variables');
      return;
    }

    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 8192,
      }
    });

    this.logger.log('Gemini AI service initialized');
  }

  /**
   * Analyze a job description to extract key requirements and keywords
   */
  async analyzeJobDescription(jobDescription: string): Promise<JobAnalysis> {
    const prompt = `You are an expert recruiter and ATS (Applicant Tracking System) specialist.

Analyze this job description and extract the following information:

1. **Required Skills**: Technical and soft skills that are explicitly required
2. **Preferred Skills**: Skills that are nice-to-have or preferred
3. **Key Responsibilities**: Main duties and responsibilities of the role
4. **Experience Level**: Entry, Mid, Senior, or Lead level
5. **Industry**: The industry or domain (e.g., Tech, Healthcare, Finance)
6. **Keywords**: Important keywords that should appear in a resume for ATS optimization

Job Description:
"""
${jobDescription}
"""

Return your analysis as a JSON object with this exact structure:
{
  "required_skills": ["skill1", "skill2", ...],
  "preferred_skills": ["skill1", "skill2", ...],
  "key_responsibilities": ["responsibility1", "responsibility2", ...],
  "experience_level": "Mid",
  "industry": "Technology",
  "keywords": ["keyword1", "keyword2", ...]
}

Only return the JSON object, no additional text.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();
      
      // Extract JSON from response (handle markdown code blocks)
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const analysis = JSON.parse(jsonMatch[0]);
      this.logger.log('Job description analyzed successfully');
      return analysis;
    } catch (error) {
      this.logger.error('Error analyzing job description:', error);
      throw new Error('Failed to analyze job description');
    }
  }

  /**
   * Match experiences from master resume against job requirements
   */
  async matchExperiences(
    masterExperiences: any[],
    jobAnalysis: JobAnalysis,
  ): Promise<MatchResult> {
    const experiencesText = masterExperiences
      .map((exp, idx) => {
        return `
Experience ${idx + 1} (ID: ${exp.id}):
Company: ${exp.company}
Position: ${exp.position}
Duration: ${exp.date}
Description: ${exp.summary || ''}
Bullet Points:
${exp.bullets?.map((b: any) => `- ${b.text || b}`).join('\n') || 'None'}
`;
      })
      .join('\n---\n');

    const prompt = `You are an expert career coach helping someone tailor their resume for a specific job.

Master Resume Experiences:
"""
${experiencesText}
"""

Job Requirements:
- Required Skills: ${jobAnalysis.required_skills.join(', ')}
- Preferred Skills: ${jobAnalysis.preferred_skills.join(', ')}
- Key Responsibilities: ${jobAnalysis.key_responsibilities.join('; ')}
- Experience Level: ${jobAnalysis.experience_level}
- Industry: ${jobAnalysis.industry}

Task:
Select the 3-5 most relevant experiences that would make this candidate appear as the strongest fit for this role.

For each selected experience:
1. Provide the experience ID
2. Give a relevance score (0-100)
3. Explain why this experience is relevant

Also provide an overall fit score (0-100) for how well the candidate's background matches this role.

Return as JSON with this structure:
{
  "selected_experiences": [
    {
      "experience_id": "id_here",
      "relevance_score": 95,
      "reasoning": "This experience demonstrates..."
    }
  ],
  "overall_fit_score": 85
}

Only return the JSON object, no additional text.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();
      
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const matchResult = JSON.parse(jsonMatch[0]);
      this.logger.log(`Matched ${matchResult.selected_experiences.length} experiences`);
      return matchResult;
    } catch (error) {
      this.logger.error('Error matching experiences:', error);
      throw new Error('Failed to match experiences');
    }
  }

  /**
   * Optimize bullet points for a specific job
   */
  async optimizeBulletPoints(
    originalBullets: string[],
    jobDescription: string,
    jobAnalysis: JobAnalysis,
  ): Promise<BulletOptimization[]> {
    const bulletsText = originalBullets.map((b, idx) => `${idx + 1}. ${b}`).join('\n');

    const prompt = `You are an expert resume writer specializing in ATS optimization and compelling career narratives.

Original Resume Bullet Points:
"""
${bulletsText}
"""

Job Description:
"""
${jobDescription}
"""

Key Requirements to Address:
- Required Skills: ${jobAnalysis.required_skills.join(', ')}
- Key Responsibilities: ${jobAnalysis.key_responsibilities.join('; ')}
- Important Keywords: ${jobAnalysis.keywords.join(', ')}

Task:
Rewrite each bullet point to make the candidate appear as the ideal fit for this specific job.

Rules:
1. Keep the core truth and accomplishments of each bullet
2. Emphasize skills and achievements relevant to the job
3. Naturally incorporate keywords from the job description
4. Use strong action verbs (Led, Developed, Implemented, Achieved, etc.)
5. Quantify results with numbers/percentages where the original does
6. Make it ATS-friendly while remaining human-readable
7. Each bullet should be 1-2 lines maximum

Return as JSON array with this structure:
[
  {
    "original": "Original bullet text",
    "optimized": "Optimized bullet text",
    "keywords_added": ["keyword1", "keyword2"]
  }
]

Only return the JSON array, no additional text.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();
      
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error('No JSON array found in response');
      }

      const optimizations = JSON.parse(jsonMatch[0]);
      this.logger.log(`Optimized ${optimizations.length} bullet points`);
      return optimizations;
    } catch (error) {
      this.logger.error('Error optimizing bullet points:', error);
      throw new Error('Failed to optimize bullet points');
    }
  }

  /**
   * Generate a tailored resume summary based on job description
   */
  async generateTailoredSummary(
    originalSummary: string,
    jobDescription: string,
    jobAnalysis: JobAnalysis,
  ): Promise<string> {
    const prompt = `You are an expert resume writer.

Original Resume Summary:
"""
${originalSummary}
"""

Job Description:
"""
${jobDescription}
"""

Key Requirements:
- Required Skills: ${jobAnalysis.required_skills.join(', ')}
- Experience Level: ${jobAnalysis.experience_level}
- Industry: ${jobAnalysis.industry}

Task:
Rewrite the resume summary to position this candidate as the ideal fit for this specific role.

Rules:
1. Keep it concise (3-4 sentences maximum)
2. Lead with the most relevant qualifications
3. Incorporate key skills and keywords naturally
4. Maintain authenticity - don't fabricate experience
5. Make it compelling and confident

Return only the rewritten summary text, no JSON or additional formatting.`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const summary = response.text().trim();
      
      this.logger.log('Generated tailored summary');
      return summary;
    } catch (error) {
      this.logger.error('Error generating summary:', error);
      throw new Error('Failed to generate summary');
    }
  }
}
