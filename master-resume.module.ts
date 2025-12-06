import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database/database.module";
import { MasterResumeController } from "./master-resume.controller";
import { MasterResumeService } from "./master-resume.service";

@Module({
  imports: [DatabaseModule],
  controllers: [MasterResumeController],
  providers: [MasterResumeService],
  exports: [MasterResumeService],
})
export class MasterResumeModule {}
