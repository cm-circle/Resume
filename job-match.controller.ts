// apps/server/src/job-match/job-match.controller.ts

import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { JobMatchService } from './job-match.service';

interface CreateTailoredResumeDto {
  jobDescription: string;
  jobTitle?: string;
  companyName?: string;
  resumeTitle?: string;
}

@Controller('job-match')
@UseGuards(JwtAuthGuard)
export class JobMatchController {
  constructor(private readonly jobMatchService: JobMatchService) {}

  /**
   * Analyze job description and create tailored resume
   * This is the main endpoint that orchestrates the entire AI matching process
   */
  @Post('create-tailored-resume')
  async createTailoredResume(
    @Request() req,
    @Body() dto: CreateTailoredResumeDto,
  ) {
    const userId = req.user.id;

    if (!dto.jobDescription || dto.jobDescription.trim().length < 50) {
      throw new HttpException(
        'Job description must be at least 50 characters',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.jobMatchService.createTailoredResume(
        userId,
        dto.jobDescription,
        dto.jobTitle,
        dto.companyName,
        dto.resumeTitle,
      );
    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to create tailored resume',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Just analyze the job description without creating a resume
   * Useful for preview/testing
   */
  @Post('analyze')
  async analyzeJobDescription(@Request() req, @Body() body: any) {
    const userId = req.user.id;

    if (!body.jobDescription) {
      throw new HttpException(
        'Job description is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.jobMatchService.analyzeJob(userId, body.jobDescription);
  }

  /**
   * Get user's job match history
   */
  @Get('history')
  async getJobMatchHistory(@Request() req) {
    const userId = req.user.id;
    return this.jobMatchService.getJobMatchHistory(userId);
  }

  /**
   * Get specific job match details
   */
  @Get(':id')
  async getJobMatch(@Request() req, @Param('id') id: string) {
    const userId = req.user.id;
    return this.jobMatchService.getJobMatch(userId, id);
  }

  /**
   * Re-generate a resume from a previous job match
   * Useful if user updated their master resume
   */
  @Post(':id/regenerate')
  async regenerateFromJobMatch(@Request() req, @Param('id') id: string) {
    const userId = req.user.id;
    return this.jobMatchService.regenerateFromJobMatch(userId, id);
  }

  /**
   * Get match statistics for dashboard
   */
  @Get('stats/overview')
  async getMatchStats(@Request() req) {
    const userId = req.user.id;
    return this.jobMatchService.getMatchStats(userId);
  }
}
