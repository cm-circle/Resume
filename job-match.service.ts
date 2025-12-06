// apps/server/src/job-match/job-match.service.ts

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GeminiService } from '../ai/gemini.service';
import { MasterResumeService } from '../master-resume/master-resume.service';

@Injectable()
export class JobMatchService {
  private readonly logger = new Logger(JobMatchService.name);

  constructor(
    private prisma: PrismaService,
    private geminiService: GeminiService,
    private masterResumeService: MasterResumeService,
  ) {}

  /**
   * Main workflow: Analyze job, match experiences, optimize content, create resume
   */
  async createTailoredResume(
    userId: string,
    jobDescription: string,
    jobTitle?: string,
    companyName?: string,
    resumeTitle?: string,
  ) {
    this.logger.log(`Creating tailored resume for user ${userId}`);

    // Step 1: Get master resume
    const masterResume = await this.masterResumeService.getMasterResume(userId);
    const masterData = masterResume.data as any;

    // Step 2: Analyze job description with AI
    this.logger.log('Analyzing job description...');
    const jobAnalysis = await this.geminiService.analyzeJobDescription(
      jobDescription,
    );

    // Step 3: Extract experiences from master resume
    const masterExperiences = this.extractExperiences(masterData);
    
    if (masterExperiences.length === 0) {
      throw new Error('No experiences found in master resume');
    }

    // Step 4: Match experiences using AI
    this.logger.log('Matching experiences...');
    const matchResult = await this.geminiService.matchExperiences(
      masterExperiences,
      jobAnalysis,
    );

    // Step 5: Get selected experiences and optimize their bullet points
    this.logger.log('Optimizing bullet points...');
    const tailoredExperiences = await this.optimizeSelectedExperiences(
      masterExperiences,
      matchResult.selected_experiences,
      jobDescription,
      jobAnalysis,
    );

    // Step 6: Optimize resume summary if it exists
    let tailoredSummary = masterData.basics?.summary || '';
    if (tailoredSummary) {
      this.logger.log('Generating tailored summary...');
      tailoredSummary = await this.geminiService.generateTailoredSummary(
        tailoredSummary,
        jobDescription,
        jobAnalysis,
      );
    }

    // Step 7: Create new resume with tailored content
    const tailoredResumeData = this.buildTailoredResumeData(
      masterData,
      tailoredExperiences,
      tailoredSummary,
      jobTitle,
      companyName,
    );

    // Step 8: Save the new resume
    const newResume = await this.prisma.resume.create({
      data: {
        userId,
        title: resumeTitle || `Resume - ${companyName || jobTitle || 'Tailored'}`,
        slug: this.generateSlug(resumeTitle || jobTitle || 'tailored'),
        data: tailoredResumeData,
        visibility: 'private',
        sourceMasterId: masterResume.id,
        jobDescription,
      },
    });

    // Step 9: Save job match record
    const jobMatch = await this.prisma.jobMatch.create({
      data: {
        userId,
        resumeId: newResume.id,
        masterResumeId: masterResume.id,
        jobDescription,
        jobTitle,
        companyName,
        matchedExperiences: {
          selected: matchResult.selected_experiences,
          count: matchResult.selected_experiences.length,
        },
        aiAnalysis: {
          jobAnalysis,
          overallFitScore: matchResult.overall_fit_score,
          timestamp: new Date().toISOString(),
        },
      },
    });

    this.logger.log(`Tailored resume created successfully: ${newResume.id}`);

    return {
      resume: newResume,
      jobMatch,
      analysis: {
        jobAnalysis,
        matchResult,
        experiencesSelected: tailoredExperiences.length,
        overallFitScore: matchResult.overall_fit_score,
      },
    };
  }

  /**
   * Just analyze the job without creating a resume
   */
  async analyzeJob(userId: string, jobDescription: string) {
    // Verify user has master resume
    await this.masterResumeService.getMasterResume(userId);

    const jobAnalysis = await this.geminiService.analyzeJobDescription(
      jobDescription,
    );

    return {
      analysis: jobAnalysis,
      message: 'Job description analyzed successfully',
    };
  }

  /**
   * Get job match history
   */
  async getJobMatchHistory(userId: string) {
    const matches = await this.prisma.jobMatch.findMany({
      where: { userId },
      include: {
        resume: {
          select: {
            id: true,
            title: true,
            slug: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return matches;
  }

  /**
   * Get specific job match
   */
  async getJobMatch(userId: string, matchId: string) {
    const match = await this.prisma.jobMatch.findFirst({
      where: {
        id: matchId,
        userId,
      },
      include: {
        resume: true,
        masterResume: true,
      },
    });

    if (!match) {
      throw new NotFoundException('Job match not found');
    }

    return match;
  }

  /**
   * Regenerate resume from previous job match
   */
  async regenerateFromJobMatch(userId: string, matchId: string) {
    const match = await this.getJobMatch(userId, matchId);

    return this.createTailoredResume(
      userId,
      match.jobDescription,
      match.jobTitle,
      match.companyName,
      `${match.jobTitle || 'Resume'} (Regenerated)`,
    );
  }

  /**
   * Get statistics for user's job matches
   */
  async getMatchStats(userId: string) {
    const matches = await this.prisma.jobMatch.findMany({
      where: { userId },
      select: {
        aiAnalysis: true,
        createdAt: true,
      },
    });

    const totalMatches = matches.length;
    const avgFitScore =
      matches.reduce((sum, m: any) => {
        return sum + (m.aiAnalysis?.overallFitScore || 0);
      }, 0) / (totalMatches || 1);

    return {
      totalMatches,
      averageFitScore: Math.round(avgFitScore),
      recentMatches: matches.slice(0, 5),
    };
  }

  /**
   * Helper: Extract experiences from master resume data
   */
  private extractExperiences(masterData: any): any[] {
    const experiences = masterData.sections?.experience?.items || [];
    
    // Add IDs if they don't exist
    return experiences.map((exp: any, idx: number) => ({
      ...exp,
      id: exp.id || `exp_${idx}`,
    }));
  }

  /**
   * Helper: Optimize selected experiences with AI
   */
  private async optimizeSelectedExperiences(
    allExperiences: any[],
    selectedMatches: any[],
    jobDescription: string,
    jobAnalysis: any,
  ) {
    const optimizedExperiences = [];

    for (const match of selectedMatches) {
      const experience = allExperiences.find(
        (exp) => exp.id === match.experience_id,
      );

      if (!experience) continue;

      // Get original bullets
      const originalBullets = this.extractBullets(experience);

      if (originalBullets.length > 0) {
        // Optimize bullets with AI
        const optimizations = await this.geminiService.optimizeBulletPoints(
          originalBullets,
          jobDescription,
          jobAnalysis,
        );

        // Create new experience with optimized bullets
        const optimizedExp = {
          ...experience,
          summary: experience.summary, // Keep original summary
          bullets: optimizations.map((opt) => opt.optimized),
          _metadata: {
            relevanceScore: match.relevance_score,
            reasoning: match.reasoning,
            keywordsAdded: optimizations.flatMap((o) => o.keywords_added),
          },
        };

        optimizedExperiences.push(optimizedExp);
      } else {
        // No bullets to optimize, just include the experience
        optimizedExperiences.push({
          ...experience,
          _metadata: {
            relevanceScore: match.relevance_score,
            reasoning: match.reasoning,
          },
        });
      }
    }

    return optimizedExperiences;
  }

  /**
   * Helper: Extract bullet points from experience
   */
  private extractBullets(experience: any): string[] {
    if (!experience.bullets) return [];
    
    // Handle different bullet point formats
    if (Array.isArray(experience.bullets)) {
      return experience.bullets.map((b: any) => {
        if (typeof b === 'string') return b;
        if (b.text) return b.text;
        if (b.content) return b.content;
        return '';
      }).filter(Boolean);
    }

    return [];
  }

  /**
   * Helper: Build tailored resume data structure
   */
  private buildTailoredResumeData(
    masterData: any,
    tailoredExperiences: any[],
    tailoredSummary: string,
    jobTitle?: string,
    companyName?: string,
  ) {
    const tailoredData = JSON.parse(JSON.stringify(masterData)); // Deep clone

    // Update summary
    if (tailoredSummary) {
      tailoredData.basics.summary = tailoredSummary;
    }

    // Replace experiences with tailored ones
    if (tailoredData.sections?.experience) {
      tailoredData.sections.experience.items = tailoredExperiences;
    }

    // Add metadata
    tailoredData._tailoredFor = {
      jobTitle,
      companyName,
      generatedAt: new Date().toISOString(),
    };

    return tailoredData;
  }

  /**
   * Helper: Generate URL slug
   */
  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 50);
  }
}
