// apps/server/src/master-resume/master-resume.service.ts

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MasterResumeService {
  private readonly logger = new Logger(MasterResumeService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Get user's master resume
   */
  async getMasterResume(userId: string) {
    const masterResume = await this.prisma.masterResume.findUnique({
      where: { userId },
    });

    if (!masterResume) {
      throw new NotFoundException('Master resume not found');
    }

    return masterResume;
  }

  /**
   * Create or update master resume
   */
  async createOrUpdateMasterResume(
    userId: string,
    title: string,
    data: any,
  ) {
    const existing = await this.prisma.masterResume.findUnique({
      where: { userId },
    });

    if (existing) {
      // Update existing
      return this.prisma.masterResume.update({
        where: { userId },
        data: {
          title,
          data,
          updatedAt: new Date(),
        },
      });
    } else {
      // Create new
      return this.prisma.masterResume.create({
        data: {
          userId,
          title,
          data,
        },
      });
    }
  }

  /**
   * Delete master resume
   */
  async deleteMasterResume(userId: string) {
    const masterResume = await this.prisma.masterResume.findUnique({
      where: { userId },
    });

    if (!masterResume) {
      throw new NotFoundException('Master resume not found');
    }

    await this.prisma.masterResume.delete({
      where: { userId },
    });

    return { success: true, message: 'Master resume deleted' };
  }

  /**
   * Check if user has a master resume
   */
  async hasMasterResume(userId: string): Promise<boolean> {
    const count = await this.prisma.masterResume.count({
      where: { userId },
    });
    return count > 0;
  }

  /**
   * Get all experiences from master resume
   */
  async getMasterExperiences(userId: string) {
    const masterResume = await this.getMasterResume(userId);
    const data = masterResume.data as any;

    // Extract experiences from the resume data structure
    // Adjust this based on your actual data structure
    const experiences = data.sections?.experience?.items || [];
    
    return {
      experiences,
      count: experiences.length,
    };
  }

  /**
   * Extract specific fields from master resume data
   */
  extractResumeSection(data: any, sectionName: string): any[] {
    if (!data.sections || !data.sections[sectionName]) {
      return [];
    }
    return data.sections[sectionName].items || [];
  }
}
