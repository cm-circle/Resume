// apps/client/src/pages/MasterResumePage.tsx

import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Sparkles, FileText, Plus, Info, Loader2 } from 'lucide-react';
import { axios } from '@/lib/axios';
import { JobMatchDialog } from '@/components/JobMatchDialog';

export const MasterResumePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showJobMatchDialog, setShowJobMatchDialog] = useState(false);

  // Check if user has a master resume
  const { data: masterResumeExists, isLoading } = useQuery({
    queryKey: ['master-resume-exists'],
    queryFn: async () => {
      const response = await axios.get('/master-resume/exists');
      return response.data.exists;
    },
  });

  // Get master resume data
  const { data: masterResume } = useQuery({
    queryKey: ['master-resume'],
    queryFn: async () => {
      const response = await axios.get('/master-resume');
      return response.data;
    },
    enabled: masterResumeExists === true,
  });

  // Get job match history
  const { data: jobMatchHistory } = useQuery({
    queryKey: ['job-match-history'],
    queryFn: async () => {
      const response = await axios.get('/job-match/history');
      return response.data;
    },
    enabled: masterResumeExists === true,
  });

  // Create master resume from scratch
  const createMasterResume = useMutation({
    mutationFn: async () => {
      const response = await axios.post('/master-resume', {
        title: 'My Master Resume',
        data: {
          basics: {},
          sections: {
            experience: { items: [] },
            education: { items: [] },
            skills: { items: [] },
            projects: { items: [] },
          },
        },
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['master-resume-exists'] });
      // Navigate to builder with master resume
      navigate(`/builder/master/${data.id}`);
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Master Resume</h1>
        <p className="text-muted-foreground">
          Your comprehensive resume containing all your experiences, skills, and achievements.
        </p>
      </div>

      {/* No Master Resume Yet */}
      {!masterResumeExists && (
        <Card className="border-2 border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Create Your Master Resume
            </CardTitle>
            <CardDescription>
              A Master Resume is a comprehensive document containing ALL your work experiences,
              skills, projects, and achievements. You'll use it to generate tailored resumes
              for specific job applications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                <strong>Why create a Master Resume?</strong>
                <ul className="mt-2 space-y-1 list-disc list-inside">
                  <li>Store all your experiences in one place</li>
                  <li>Generate job-specific resumes in seconds with AI</li>
                  <li>Never lose track of your accomplishments</li>
                  <li>Easily update and maintain your career history</li>
                </ul>
              </AlertDescription>
            </Alert>

            <Button
              onClick={() => createMasterResume.mutate()}
              disabled={createMasterResume.isPending}
              size="lg"
              className="w-full"
            >
              {createMasterResume.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Master Resume
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Has Master Resume */}
      {masterResumeExists && (
        <div className="space-y-6">
          {/* Master Resume Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  {masterResume?.title || 'My Master Resume'}
                </span>
                <Button
                  variant="outline"
                  onClick={() => navigate(`/builder/master/${masterResume?.id}`)}
                >
                  Edit Master Resume
                </Button>
              </CardTitle>
              <CardDescription>
                Last updated: {new Date(masterResume?.updatedAt).toLocaleDateString()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <StatCard
                  label="Experiences"
                  value={masterResume?.data?.sections?.experience?.items?.length || 0}
                />
                <StatCard
                  label="Skills"
                  value={masterResume?.data?.sections?.skills?.items?.length || 0}
                />
                <StatCard
                  label="Projects"
                  value={masterResume?.data?.sections?.projects?.items?.length || 0}
                />
                <StatCard
                  label="Education"
                  value={masterResume?.data?.sections?.education?.items?.length || 0}
                />
              </div>

              <Button
                onClick={() => setShowJobMatchDialog(true)}
                size="lg"
                className="w-full"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Create Tailored Resume from Job Description
              </Button>
            </CardContent>
          </Card>

          {/* Job Match History */}
          {jobMatchHistory && jobMatchHistory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recent Tailored Resumes</CardTitle>
                <CardDescription>
                  Resumes you've generated from job descriptions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {jobMatchHistory.slice(0, 5).map((match: any) => (
                    <div
                      key={match.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex-1">
                        <p className="font-medium">
                          {match.jobTitle || 'Untitled Position'}
                          {match.companyName && ` at ${match.companyName}`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Created {new Date(match.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/builder/${match.resume.id}`)}
                      >
                        View Resume
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Job Match Dialog */}
      <JobMatchDialog
        open={showJobMatchDialog}
        onOpenChange={setShowJobMatchDialog}
      />
    </div>
  );
};

// Helper component for stats
const StatCard: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="text-center p-3 bg-muted rounded-lg">
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-sm text-muted-foreground">{label}</p>
  </div>
);
