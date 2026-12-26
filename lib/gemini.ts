import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = 'gemini-helium';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function extractGeminiErrorInfo(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected analysis service error.';
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message:
        'The server-side Gemini API key is not configured yet. Set GEMINI_API_KEY in Settings > Secrets to enable live AI analysis.',
    };
  }
  if (rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Gemini API authentication failed. Please check the API key configured in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'AI analysis rate limit reached. Please wait a moment and try again, or verify your Gemini API quota in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: 'Unable to complete AI analysis right now. Please try again in a few moments.',
  };
}
