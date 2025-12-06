import { Module } from "@nestjs/common";

import { AiModule } from "../ai/ai.module";
import { DatabaseModule } from "../database/database.module";
import { MasterResumeModule } from "../master-resume/master-resume.module";
import { JobMatchController } from "./job-match.controller";
import { JobMatchService } from "./job-match.service";

@Module({
  imports: [DatabaseModule, AiModule, MasterResumeModule],
  controllers: [JobMatchController],
  providers: [JobMatchService],
})
export class JobMatchModule {}
