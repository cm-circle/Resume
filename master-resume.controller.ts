// apps/server/src/master-resume/master-resume.controller.ts

import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  UseGuards,
  Request,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MasterResumeService } from './master-resume.service';

@Controller('master-resume')
@UseGuards(JwtAuthGuard)
export class MasterResumeController {
  constructor(private readonly masterResumeService: MasterResumeService) {}

  /**
   * Get user's master resume
   */
  @Get()
  async getMasterResume(@Request() req) {
    const userId = req.user.id;
    return this.masterResumeService.getMasterResume(userId);
  }

  /**
   * Create or update master resume
   */
  @Post()
  async createOrUpdateMasterResume(@Request() req, @Body() data: any) {
    const userId = req.user.id;
    
    if (!data.data) {
      throw new HttpException(
        'Resume data is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.masterResumeService.createOrUpdateMasterResume(
      userId,
      data.title || 'My Master Resume',
      data.data,
    );
  }

  /**
   * Delete master resume
   */
  @Delete()
  async deleteMasterResume(@Request() req) {
    const userId = req.user.id;
    return this.masterResumeService.deleteMasterResume(userId);
  }

  /**
   * Get all experiences from master resume
   */
  @Get('experiences')
  async getMasterExperiences(@Request() req) {
    const userId = req.user.id;
    return this.masterResumeService.getMasterExperiences(userId);
  }

  /**
   * Check if user has a master resume
   */
  @Get('exists')
  async hasMasterResume(@Request() req) {
    const userId = req.user.id;
    const exists = await this.masterResumeService.hasMasterResume(userId);
    return { exists };
  }
}
