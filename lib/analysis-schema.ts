import { z } from "zod";

const DimensionScores = z.object({
  compliance: z.number().int().min(0).max(30),
  thumbnailRecognition: z.number().int().min(0).max(20),
  productClarity: z.number().int().min(0).max(15),
  informationGain: z.number().int().min(0).max(15),
  visualQuality: z.number().int().min(0).max(10),
  sequenceFit: z.number().int().min(0).max(10),
});

const RuleFinding = z.object({
  rule: z.string(),
  status: z.enum(["pass", "warning", "fail", "uncertain"]),
  evidence: z.string(),
  sourceType: z.enum(["amazon_official", "team_methodology"]),
});

export const AnalysisResultSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  verdict: z.enum(["ready", "revise", "blocked"]),
  executiveSummary: z.string(),
  buyerJourneyLogic: z.string(),
  sequenceRisk: z.string(),
  images: z.array(z.object({
    imageId: z.string(),
    recommendedRank: z.number().int().positive(),
    recommendedRole: z.string(),
    mainImageEligible: z.boolean(),
    totalScore: z.number().int().min(0).max(100),
    dimensionScores: DimensionScores,
    visibleEvidence: z.array(z.string()).min(1),
    ruleFindings: z.array(RuleFinding),
    rankingReason: z.string(),
    actionAdvice: z.array(z.string()).min(1),
  })).min(1),
  sequenceTransitions: z.array(z.object({
    fromRank: z.number().int().positive(),
    toRank: z.number().int().positive(),
    logic: z.string(),
  })),
  humanReviewRequired: z.array(z.string()),
});

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
