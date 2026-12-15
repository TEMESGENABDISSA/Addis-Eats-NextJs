export const AI = "AI";

export interface CompletionInput {
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
}

export interface CompletionResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

// The interface deliberately exposes no model name, no provider and no
// message array — everything vendor-specific lives in the implementation,
// so swapping providers is one line in ai.module.ts.
export interface AiService {
  complete(input: CompletionInput): Promise<CompletionResult>;
}
