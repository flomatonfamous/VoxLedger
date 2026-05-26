export const VOCABULARY_CATEGORIES = [
  "Business",
  "Plant Variety",
  "App/Product",
  "Person",
  "Technical",
  "Other"
] as const;

export type VocabularyCategory = (typeof VOCABULARY_CATEGORIES)[number];

export interface VocabularyEntry {
  id: number;
  phrase: string;
  pronunciationHint: string;
  category: VocabularyCategory;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVocabularyEntryInput {
  phrase: string;
  pronunciationHint?: string;
  category?: VocabularyCategory;
  notes?: string;
}

export interface UpdateVocabularyEntryInput {
  id: number;
  phrase?: string;
  pronunciationHint?: string;
  category?: VocabularyCategory;
  notes?: string;
}
