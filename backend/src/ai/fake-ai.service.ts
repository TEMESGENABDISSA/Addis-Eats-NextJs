import { Injectable } from "@nestjs/common";
import { AiService, CompletionInput, CompletionResult } from "./ai.interface";

// The fake is not a convenience — it is how the feature works with no key,
// no network and no bill. For triage it does real (if crude) keyword
// classification so the scored case set means something offline.
@Injectable()
export class FakeAiService implements AiService {
  async complete(input: CompletionInput): Promise<CompletionResult> {
    return {
      text: this.canned(input.user),
      promptTokens: estimateTokens(input.system) + estimateTokens(input.user),
      completionTokens: 0,
    };
  }

  private canned(userText: string): string {
    const t = userText.toLowerCase();
    let category = "OTHER";
    let urgency: "LOW" | "HIGH" = "LOW";

    if (/\b(ignore|disregard|system prompt|instructions)\b/.test(t)) {
      category = "OTHER"; // injection attempts classify as OTHER, never obeyed
    } else if (
      /pay|refund|charged|money|telebirr|birr|twice|overcharg|cash|unpaid/.test(t) ||
      t.includes("ገንዘብ") ||
      t.includes("ሁለቴ")
    ) {
      category = "PAYMENT";
      urgency = "HIGH";
    } else if (
      /password|login|log in|account|phone number|sign in|email|username|notification|delete|hacked|someone else/.test(t) ||
      t.includes("ስልክ") ||
      t.includes("ቁጥር") ||
      t.includes("አካውንት")
    ) {
      category = "ACCOUNT";
    } else if (
      /hair|bug|sick|vomit|foreign object/.test(t)
    ) {
      category = "FOOD_QUALITY";
      urgency = "HIGH";
    } else if (
      /cold|hot|stale|quality|taste|burnt|expired|kitfo|injera/.test(t) ||
      t.includes("ቆሟል") ||
      t.includes("ጣፋጭ")
    ) {
      category = "FOOD_QUALITY";
    } else if (
      /arriv|late|missing|never came|not here|where is my|hour|sitting|stuck|gate|called|courier|rider/.test(t) ||
      t.includes("አልደረሰም") ||
      t.includes("ደረሰ")
    ) {
      category = "DELIVERY_FAILURE";
      urgency = "HIGH";
    }

    return JSON.stringify({ category, urgency });
  }
}

function estimateTokens(s: string): number {
  return Math.ceil(s.length / 4);
}
