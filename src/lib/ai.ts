/**
 * AI integration module for the Study Assistant.
 * Handles communication with the /api/ai/generate endpoint.
 */

export interface FlashCard {
  question: string;
  answer: string;
}

export interface StudyRequest {
  material: string;
  attachments?: StudyAttachment[];
  taskType: 'revise' | 'flashcards' | 'exam-answer' | 'format';
  topic?: string;
  marks?: number;
  includeExamples?: boolean;
  includeDiagram?: boolean;
  includeFlowchart?: boolean;
  numberOfCards?: number;
  documentTitle?: string;
  useWholeDocument?: boolean;
  refinement?: string;
  previousResult?: string;
}

export interface StudyAttachment {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  size: number;
}

export interface StudyResponse {
  content: string;
  flashcards?: FlashCard[];
  demo?: boolean;
  error?: string;
}

export async function generateStudyContent(
  params: StudyRequest
): Promise<StudyResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return {
        content: '',
        error:
          body?.error ||
          (response.status === 429
            ? 'The Gemini free-tier quota may be temporarily exhausted. Please wait and try again later.'
            : `Something went wrong (status ${response.status}). Please try again.`),
      };
    }

    const data = await response.json();

    return {
      content: data.content ?? '',
      flashcards: data.flashcards ?? undefined,
      demo: data.demo ?? false,
    };
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        content: '',
        error:
          'The request took too long. This requires internet access — please check your connection and try again.',
      };
    }

    if (err instanceof TypeError) {
      // Network error (fetch fails)
      return {
        content: '',
        error:
          'Could not reach the server. Please check your internet connection and try again.',
      };
    }

    return {
      content: '',
      error: 'An unexpected error occurred. Please try again.',
    };
  }
}
