import { IsIn } from "class-validator";
import { SUPPORT_CATEGORIES, SupportCategory, Urgency } from "./support.types";

// The model's output is untrusted input — it goes through a DTO like
// anything else from outside (Day 58 applied to a new source).
export class TriageResultDto {
  @IsIn(SUPPORT_CATEGORIES)
  category!: SupportCategory;

  @IsIn(["LOW", "HIGH"])
  urgency!: Urgency;
}
