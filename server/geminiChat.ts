import { Content, GoogleGenAI, Part } from '@google/genai';

export interface ChatAttachmentInput {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
}

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface ExistingObjectiveContext {
  id: string;
  title: string;
  keyResults: Array<{
    id: string;
    title: string;
    start_value: number;
    target_value: number;
    unit: string;
  }>;
}

export interface ProposedKeyResult {
  title: string;
  start_value: number;
  target_value: number;
  unit: string;
  weight: number;
}

export interface WebGroundingSource {
  title: string;
  uri: string;
}

export interface ChatKrsRequest {
  messages: ChatMessageInput[];
  period: string;
  useWebSearch: boolean;
  attachments: ChatAttachmentInput[];
  existingObjectives: ExistingObjectiveContext[];
}

export interface ChatKrsResponse {
  reply: string;
  sources: WebGroundingSource[];
  proposedObjectiveId?: string;
  proposedObjectiveTitle?: string;
  proposedKeyResults: ProposedKeyResult[];
}

export class GeminiChatError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiChatError(
      400,
      'GEMINI_API_KEY tanımlı değil. Lütfen Settings > Secrets panelinden API anahtarınızı kontrol edin.'
    );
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

function buildSystemInstruction(
  period: string,
  existingObjectives: ExistingObjectiveContext[],
  useWebSearch: boolean
): string {
  const objectivesText =
    existingObjectives.length > 0
      ? JSON.stringify(existingObjectives, null, 2)
      : 'Bu dönemde henüz tanımlı Objective yok.';

  return [
    `Sen OKR.ai platformunun kıdemli strateji ve OKR koçusun. Kullanıcıyla Türkçe sohbet ederek ${period} dönemi için ölçülebilir, SMART kriterlerine uygun Anahtar Sonuçlar (Key Results) oluşturmasına yardım ediyorsun.`,
    useWebSearch
      ? 'Web Araması (Google Search) aracı aktif. Sektör kıyasları, güncel trendler, standart metrikler veya dış kaynak verileri gerektiğinde web aramasını kullan.'
      : 'Web Araması şu an kapalı; yalnızca kullanıcının sağladığı bağlam ve ekli referans belgelerine dayan.',
    'Kullanıcı referans belge (PDF, görsel, metin, CSV, Markdown vb.) yüklediğinde belgedeki hedefleri, KPI’ları, metrikleri ve sayısal hedefleri dikkatlice çıkar ve SMART Key Result önerilerine dönüştür.',
    `Mevcut ${period} Objective ve Key Result listesi:\n${objectivesText}`,
    `Yanıt kuralları:
1. Önce kullanıcıya net, kısa ve yol gösterici Türkçe açıklama yaz. Referans belgelerden veya web kaynaklarından bulduğun önemli metrikleri özetle.
2. Eğer somut Key Result önerileri sunuyorsan veya kullanıcı eklemek üzere Key Result istediyse, yanıtının EN SONUNA mutlaka aşağıdaki şemaya uyan tek bir \`\`\`json-okrs ... \`\`\` bloğu ekle:
\`\`\`json-okrs
{
  "targetObjectiveId": "mevcut bir objective id veya yeni hedef oluşturulacaksa boş string",
  "objectiveTitle": "İlgili hedef başlığı",
  "keyResults": [
    {
      "title": "Ölçülebilir Anahtar Sonuç başlığı",
      "start_value": 0,
      "target_value": 100,
      "unit": "%",
      "weight": 1.0
    }
  ]
}
\`\`\`
3. Sadece sohbet sorusu sorulup henüz Key Result önerisi istenmediyse JSON bloğu eklemen gerekmez; ancak kullanıcı belge yüklediyse veya Key Result önerisi/çıkarması istediyse mutlaka \`\`\`json-okrs bloğunu üret.`,
  ].join('\n\n');
}

function parseProposedOkrs(rawText: string): {
  cleanReply: string;
  proposedObjectiveId?: string;
  proposedObjectiveTitle?: string;
  proposedKeyResults: ProposedKeyResult[];
} {
  const fenceRegex = /```(?:json-okrs|json)\s*([\s\S]*?)```/i;
  const match = rawText.match(fenceRegex);
  if (!match) {
    return {
      cleanReply: rawText.trim(),
      proposedKeyResults: [],
    };
  }

  const cleanReply = rawText.replace(fenceRegex, '').trim();
  try {
    const parsed = JSON.parse(match[1].trim()) as {
      targetObjectiveId?: unknown;
      objectiveTitle?: unknown;
      keyResults?: unknown;
    };

    const rawList = Array.isArray(parsed.keyResults) ? parsed.keyResults : [];
    const proposedKeyResults: ProposedKeyResult[] = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        title: typeof item.title === 'string' ? item.title.trim() : '',
        start_value: Number.isFinite(Number(item.start_value)) ? Number(item.start_value) : 0,
        target_value: Number.isFinite(Number(item.target_value)) ? Number(item.target_value) : 100,
        unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : '%',
        weight: Number.isFinite(Number(item.weight)) && Number(item.weight) > 0 ? Number(item.weight) : 1.0,
      }))
      .filter((kr) => kr.title.length > 0);

    return {
      cleanReply: cleanReply || 'Önerilen Anahtar Sonuçlar hazırlandı:',
      proposedObjectiveId:
        typeof parsed.targetObjectiveId === 'string' && parsed.targetObjectiveId.trim()
          ? parsed.targetObjectiveId.trim()
          : undefined,
      proposedObjectiveTitle:
        typeof parsed.objectiveTitle === 'string' && parsed.objectiveTitle.trim()
          ? parsed.objectiveTitle.trim()
          : undefined,
      proposedKeyResults,
    };
  } catch {
    return {
      cleanReply: rawText.trim(),
      proposedKeyResults: [],
    };
  }
}

function mapGeminiError(err: unknown): GeminiChatError {
  if (err instanceof GeminiChatError) return err;
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('403')
  ) {
    return new GeminiChatError(
      403,
      'Gemini API anahtarı geçersiz veya yetkisiz. Lütfen Settings > Secrets panelinden GEMINI_API_KEY değerini kontrol edin.'
    );
  }

  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return new GeminiChatError(
      429,
      'Gemini API kota sınırına ulaşıldı. Lütfen biraz bekleyin veya Settings > Secrets panelinden faturalandırma tanımlı bir anahtar seçin.'
    );
  }

  return new GeminiChatError(502, `AI yanıtı alınırken hata oluştu: ${rawMessage}`);
}

export async function runGeminiKeyChat(input: ChatKrsRequest): Promise<ChatKrsResponse> {
  const ai = getGeminiClient();
  const messages = input.messages.filter((m) => m.text.trim().length > 0);
  if (messages.length === 0 && input.attachments.length === 0) {
    throw new GeminiChatError(400, 'Lütfen bir mesaj yazın veya referans belge ekleyin.');
  }

  const contents: Content[] = [];
  const lastIndex = messages.length - 1;

  if (messages.length === 0) {
    const parts: Part[] = [];
    for (const att of input.attachments) {
      if (att.dataBase64 && att.mimeType) {
        parts.push({ inlineData: { mimeType: att.mimeType, data: att.dataBase64 } });
      } else if (att.textContent) {
        parts.push({
          text: `--- Referans Belge (${att.name}) ---\n${att.textContent}\n--- Belge Sonu ---`,
        });
      }
    }
    parts.push({
      text: 'Ekli referans belgelerini analiz et ve ölçülebilir SMART Key Result önerileri çıkar.',
    });
    contents.push({ role: 'user', parts });
  } else {
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const parts: Part[] = [];

      if (i === lastIndex && msg.role === 'user') {
        for (const att of input.attachments) {
          if (att.dataBase64 && att.mimeType) {
            parts.push({ inlineData: { mimeType: att.mimeType, data: att.dataBase64 } });
          } else if (att.textContent) {
            parts.push({
              text: `--- Referans Belge (${att.name}) ---\n${att.textContent}\n--- Belge Sonu ---`,
            });
          }
        }
      }

      parts.push({ text: msg.text });
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      });
    }
  }

  const systemInstruction = buildSystemInstruction(
    input.period,
    input.existingObjectives,
    input.useWebSearch
  );

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          ...(input.useWebSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      const rawText = response.text ?? '';
      const parsed = parseProposedOkrs(rawText);

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: WebGroundingSource[] = [];
      for (const chunk of groundingChunks) {
        const uri = chunk.web?.uri;
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            uri,
            title: chunk.web?.title || uri,
          });
        }
      }

      return {
        reply: parsed.cleanReply,
        sources,
        proposedObjectiveId: parsed.proposedObjectiveId,
        proposedObjectiveTitle: parsed.proposedObjectiveTitle,
        proposedKeyResults: parsed.proposedKeyResults,
      };
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      if (mapped.statusCode === 400 || mapped.statusCode === 403 || mapped.statusCode === 429) {
        throw mapped;
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  throw mapGeminiError(lastError);
}
