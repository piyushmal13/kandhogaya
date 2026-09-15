/**
 * iFXTrades OS — Website AI Boundary (Directive #5 & #22 Compliant)
 * 
 * Strict Invariant: The frontend must NEVER call Gemini or any AI provider directly.
 * All AI generation must occur server-side through iFX OS validated pipelines.
 */

export async function generate<T>(): Promise<T> {
  throw new Error(
    '[Security Boundary Violation]: Direct browser-to-Gemini execution is prohibited. Use server-side validated iFX OS endpoints.'
  );
}

export async function generateText(): Promise<string> {
  throw new Error(
    '[Security Boundary Violation]: Direct browser-to-Gemini execution is prohibited. Use server-side validated iFX OS endpoints.'
  );
}


