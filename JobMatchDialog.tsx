// apps/client/src/components/JobMatchDialog.tsx

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { axios } from '@/lib/axios';

interface JobMatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ProcessingStep {
  label: string;
  completed: boolean;
}

export const JobMatchDialog: React.FC<JobMatchDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const navigate = useNavigate();
  const [jobDescription, setJobDescription] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [currentStep, setCurrentStep] = useState(0);
  
  const steps: ProcessingStep[] = [
    { label: 'Analyzing job description...', completed: false },
    { label: 'Matching your experiences...', completed: false },
    { label: 'Optimizing bullet points...', completed: false },
    { label: 'Creating tailored resume...', completed: false },
  ];

  const createTailoredResume = useMutation({
    mutationFn: async () => {
      // Simulate step progression
      for (let i = 0; i < steps.length; i++) {
        setCurrentStep(i);
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      const response = await axios.post('/job-match/create-tailored-resume', {
        jobDescription,
        jobTitle: jobTitle || undefined,
        companyName: companyName || undefined,
      });

      return response.data;
    },
    onSuccess: (data) => {
      setCurrentStep(steps.length);
      
      // Navigate to the new resume after a short delay
      setTimeout(() => {
        navigate(`/builder/${data.resume.id}`);
        onOpenChange(false);
        resetForm();
      }, 1500);
    },
  });

  const resetForm = () => {
    setJobDescription('');
    setJobTitle('');
    setCompanyName('');
    setCurrentStep(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (jobDescription.trim().length < 50) {
      return;
    }
    createTailoredResume.mutate();
  };

  const progress = (currentStep / steps.length) * 100;
  const isProcessing = createTailoredResume.isPending;
  const isComplete = currentStep === steps.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Create Tailored Resume with AI
          </DialogTitle>
          <DialogDescription>
            Paste a job description, and we'll automatically select your most relevant
            experiences and optimize them for this specific role.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Job Description */}
          <div className="space-y-2">
            <Label htmlFor="jobDescription">
              Job Description <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="jobDescription"
              placeholder="Paste the full job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={8}
              disabled={isProcessing}
              className="resize-none"
            />
            <p className="text-sm text-muted-foreground">
              {jobDescription.length} characters (minimum 50 required)
            </p>
          </div>

          {/* Optional Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="jobTitle">Job Title (Optional)</Label>
              <Input
                id="jobTitle"
                placeholder="e.g., Senior Software Engineer"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                disabled={isProcessing}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="companyName">Company Name (Optional)</Label>
              <Input
                id="companyName"
                placeholder="e.g., Google"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                disabled={isProcessing}
              />
            </div>
          </div>

          {/* Processing Status */}
          {isProcessing && (
            <div className="space-y-3 p-4 bg-muted rounded-lg">
              <Progress value={progress} className="h-2" />
              <div className="space-y-2">
                {steps.map((step, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-2 text-sm ${
                      index < currentStep
                        ? 'text-green-600'
                        : index === currentStep
                        ? 'text-primary font-medium'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {index < currentStep ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : index === currentStep ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border-2 border-muted-foreground" />
                    )}
                    {step.label}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Success Message */}
          {isComplete && (
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                Your tailored resume has been created! Redirecting to the editor...
              </AlertDescription>
            </Alert>
          )}

          {/* Error Message */}
          {createTailoredResume.isError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {createTailoredResume.error?.message ||
                  'Failed to create tailored resume. Please try again.'}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isProcessing}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                jobDescription.trim().length < 50 || isProcessing || isComplete
              }
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate Tailored Resume
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
