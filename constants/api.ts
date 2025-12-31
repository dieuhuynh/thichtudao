import { HarmCategory, HarmBlockThreshold } from "@google/genai";
import { ApiConfig, SafetySetting, AvatarGenerationEngine, OfflineCombatAiConfig } from '../types';

export const API_SETTINGS_STORAGE_KEY = 'daoDoAiApiSettings_v4'; 

export const AVAILABLE_MODELS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Mặc định)' },
  { id: 'gemini-2.0-pro-exp-02-05', name: 'Gemini 2.5 Pro' },
  { id: 'gemini-3-pro-preview', name: 'Gemini 3.0' },
  { id: 'gemini-2.0-flash', name: 'Gemini 2.0' },
];
export const DEFAULT_MODEL_ID = AVAILABLE_MODELS[0].id;

export const AVAILABLE_AVATAR_ENGINES: { id: AvatarGenerationEngine; name: string }[] = [
    { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image (Nhanh)' },
    { id: 'imagen-4.0-generate-001', name: 'Imagen 4.0 (Chất lượng cao)' },
];
export const DEFAULT_AVATAR_GENERATION_ENGINE: AvatarGenerationEngine = 'gemini-2.5-flash-image';

export const DEFAULT_AUTO_GENERATE_NPC_AVATARS = false;

export const GEMINI_MODEL_TEXT = DEFAULT_MODEL_ID;

export const HARM_CATEGORIES = [
  { id: HarmCategory.HARM_CATEGORY_HARASSMENT, label: "Quấy Rối" },
  { id: HarmCategory.HARM_CATEGORY_HATE_SPEECH, label: "Phát Ngôn Thù Ghét" },
  { id: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, label: "Nội Dung Khiêu Dâm" },
  { id: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, label: "Nội Dung Nguy Hiểm" },
];

export const HARM_BLOCK_THRESHOLDS = [
  { id: HarmBlockThreshold.BLOCK_NONE, label: "Không Chặn (Rủi Ro Cao Nhất)" },
  { id: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE, label: "Chặn Ngưỡng Thấp và Cao Hơn" },
  { id: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE, label: "Chặn Ngưỡng Trung Bình và Cao Hơn" },
  { id: HarmBlockThreshold.BLOCK_ONLY_HIGH, label: "Chặn Chỉ Ngưỡng Cao" },
];

export const DEFAULT_SAFETY_SETTINGS: SafetySetting[] = HARM_CATEGORIES.map(category => ({
  category: category.id,
  threshold: HarmBlockThreshold.BLOCK_NONE,
}));

export const DEFAULT_OFFLINE_COMBAT_AI_CONFIG: OfflineCombatAiConfig = {
    aiLogicMode: 'simple',
    simpleEnemyTargetPriority: 'random',
    simpleAllyTactic: 'balanced',
    advancedEnemyTargetPriority: 'random',
    advancedEnemyActionPriority: 'basic',
    advancedAllyTargetPriority: 'followPlayer',
    advancedAllySupportPriority: 'heal50',
};

export const DEFAULT_API_CONFIG: ApiConfig = {
  userApiKeys: [''],
  model: DEFAULT_MODEL_ID,
  economyModel: DEFAULT_MODEL_ID,
  combatModel: DEFAULT_MODEL_ID,
  safetySettings: DEFAULT_SAFETY_SETTINGS,
  autoGenerateNpcAvatars: DEFAULT_AUTO_GENERATE_NPC_AVATARS,
  avatarGenerationEngine: DEFAULT_AVATAR_GENERATION_ENGINE,
  ragTopK: 60,
  perspectiveMode: 'firstPerson',
  offlineCombatAiConfig: DEFAULT_OFFLINE_COMBAT_AI_CONFIG,
  // descriptionUpdateStrategy removed from here
};