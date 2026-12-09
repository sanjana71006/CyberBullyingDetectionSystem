import axios from 'axios';
import FormData from 'form-data';

function resolveMlBaseUrl(rawUrl) {
  const trimmed = (rawUrl || 'http://localhost:8000').trim().replace(/\/+$/, '');
  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    const [hostPart, ...rest] = normalized.split('/');
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(hostPart);
    const hasPort = hostPart.includes(':');
    const hasDot = hostPart.includes('.');
    if (!isLocal && !hasPort && !hasDot) {
      normalized = `https://${[ `${hostPart}.onrender.com`, ...rest ].join('/')}`;
    } else {
      const protocol = isLocal || hasPort ? 'http://' : 'https://';
      normalized = `${protocol}${normalized}`;
    }
  }
  return normalized.endsWith('/predict')
    ? normalized.slice(0, -'/predict'.length)
    : normalized;
}

export function getMlBaseUrl() {
  return resolveMlBaseUrl(process.env.ML_API_URL);
}

export function getMlPredictUrl() {
  return `${getMlBaseUrl()}/predict`;
}

const mlApi = axios.create({
  timeout: 60000, // voice prediction takes longer
});

mlApi.interceptors.request.use((config) => {
  config.baseURL = getMlBaseUrl();
  return config;
});

export async function predictMessage(text) {
  const { data } = await mlApi.post('/predict', { text });
  return {
    prediction: Number(data.prediction || 0),
    confidence: Number(data.confidence || 0),
    toxicityScore: Number(data.toxicity_score || data.toxicityScore || 0),
    abusiveWords: Array.isArray(data.abusive_words || data.abusiveWords)
      ? (data.abusive_words || data.abusiveWords)
      : [],
    transcription: data.transcription || null,
    emotion: data.emotion || null,
    emotionConfidence: data.emotion_confidence || null,
    aggressionScore: data.aggression_score || null,
    language: data.language || 'english',
    suggestedRewrite: data.suggested_rewrite || null,
  };
}

export async function predictVoice(fileBuffer, originalName) {
  const form = new FormData();
  form.append('file', fileBuffer, originalName || 'audio.wav');
  const { data } = await mlApi.post('/predict_voice', form, {
    headers: { ...form.getHeaders() },
  });
  return mapVoiceResponse(data);
}

export async function predictVoiceText(transcription) {
  const { data } = await mlApi.post('/predict_voice_text', { transcription });
  return mapVoiceResponse(data);
}

function mapVoiceResponse(data) {
  return {
    prediction: Number(data.prediction || 0),
    confidence: Number(data.confidence || 0),
    toxicityScore: Number(data.toxicity_score || data.toxicityScore || 0),
    abusiveWords: Array.isArray(data.abusive_words || data.abusiveWords)
      ? (data.abusive_words || data.abusiveWords)
      : [],
    transcription: data.transcription || '',
    emotion: data.emotion || null,
    emotionConfidence: data.emotion_confidence != null ? Number(data.emotion_confidence) : null,
    aggressionScore: data.aggression_score != null ? Number(data.aggression_score) : null,
    sttSource: data.stt_source || null,
    language: data.language || 'english',
    suggestedRewrite: data.suggested_rewrite || null,
  };
}
