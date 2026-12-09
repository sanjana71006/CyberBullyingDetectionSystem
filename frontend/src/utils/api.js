import axios from 'axios';

function resolveApiBaseUrl(rawUrl) {
  const trimmed = (rawUrl || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    const [hostPart, ...rest] = normalized.split('/');
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(hostPart);
    const hasDotOrPort = hostPart.includes('.') || hostPart.includes(':');
    const resolvedHost = !isLocal && !hasDotOrPort ? `${hostPart}.onrender.com` : hostPart;
    const protocol = isLocal ? 'http://' : 'https://';
    normalized = `${protocol}${[resolvedHost, ...rest].join('/')}`;
  }
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_URL);
export const SOCKET_URL = API_BASE_URL.replace(/\/api$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,  // voice uploads can take a while
});

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toNullableNumber = (value) => {
  if (value == null || value === '') {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const pickArray = (...values) => values.find(Array.isArray) || [];

function normalizeAnalysisResult(payload = {}) {
  return {
    prediction: toNumber(payload.prediction),
    confidence: toNumber(payload.confidence),
    toxicityScore: toNumber(payload.toxicityScore ?? payload.toxicity_score),
    abusiveWords: pickArray(payload.abusiveWords, payload.abusive_words),
    transcription: typeof payload.transcription === 'string' ? payload.transcription : null,
    emotion: payload.emotion ?? null,
    emotionConfidence: toNullableNumber(payload.emotionConfidence ?? payload.emotion_confidence),
    aggressionScore: toNullableNumber(payload.aggressionScore ?? payload.aggression_score),
    sttSource: payload.sttSource ?? payload.stt_source ?? null,
    language: typeof payload.language === 'string' ? payload.language : 'english',
    suggestedRewrite: payload.suggestedRewrite ?? payload.suggested_rewrite ?? null,
  };
}

// Auto-attach the JWT token from localStorage to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function analyzeText(text) {
  const { data } = await api.post('/analyze', { text });
  return normalizeAnalysisResult(data);
}

export async function analyzeVoice(audioBlob, fileName) {
  const formData = new FormData();
  formData.append('audio', audioBlob, fileName || 'recording.webm');
  const { data } = await api.post('/analyzeVoice', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return normalizeAnalysisResult(data);
}

/** Called when browser Web Speech API already produced a transcript */
export async function analyzeVoiceText(transcription) {
  const { data } = await api.post('/analyzeVoiceText', { transcription });
  return normalizeAnalysisResult(data);
}

export async function saveAnalysis(payload) {
  const { data } = await api.post('/save', payload);
  return data;
}

export async function fetchAnalytics() {
  const { data } = await api.get('/analytics');
  return data;
}
