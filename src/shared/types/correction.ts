export interface CorrectionRule {
  id: number;
  misheardText: string;
  correctedText: string;
  enabled: boolean;
  caseInsensitive: boolean;
  wholeWord: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCorrectionRuleInput {
  misheardText: string;
  correctedText: string;
  enabled?: boolean;
  caseInsensitive?: boolean;
  wholeWord?: boolean;
  notes?: string;
}

export interface UpdateCorrectionRuleInput {
  id: number;
  misheardText?: string;
  correctedText?: string;
  enabled?: boolean;
  caseInsensitive?: boolean;
  wholeWord?: boolean;
  notes?: string;
}

export interface CorrectionSuggestion {
  misheardText: string;
  correctedText: string;
}
