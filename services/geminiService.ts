
import { GoogleGenAI, HarmCategory, HarmBlockThreshold, GenerateContentResponse } from "@google/genai";
import { KnowledgeBase, PlayerActionInputType, ResponseLength, ParsedAiResponse, ApiConfig, WorldSettings, GameMessage, ItemCategoryValues, NPC, YeuThu, Item, Skill, Slave, Wife, Prisoner, FindLocationParams, CombatEndPayload, AuctionItem, AuctionSlave, Combatant, GameLocation, PlayerStats } from '../types';
import { API_SETTINGS_STORAGE_KEY, DEFAULT_API_CONFIG, DEFAULT_SAFETY_SETTINGS } from '../constants';
import { PROMPT_FUNCTIONS } from '../prompts';

// --- API Key & Settings Management ---
export let currentGroupIndexForUI = 0;

export const getApiSettings = (): ApiConfig => {
  const stored = localStorage.getItem(API_SETTINGS_STORAGE_KEY);
  if (stored) {
    try {
      return { ...DEFAULT_API_CONFIG, ...JSON.parse(stored) };
    } catch (e) {
      console.error("Failed to parse API settings", e);
    }
  }
  return DEFAULT_API_CONFIG;
};

export const getCurrentlyUsedKeyDisplay = (): string => {
    const settings = getApiSettings();
    const keys = settings.userApiKeys.filter(k => k && k.trim() !== '');
    if (keys.length === 0) return "Chưa có Key";
    const currentKey = keys[currentGroupIndexForUI % keys.length];
    if (!currentKey) return "Lỗi Key";
    const last4 = currentKey.slice(-4);
    return `...${last4} (Nhóm ${currentGroupIndexForUI + 1})`;
};

// --- Helper: Parse AI Response ---
export const parseAiResponseText = (text: string): ParsedAiResponse => {
    let narration = text;
    let systemMessage = "";
    const tags: string[] = [];
    const choices: { text: string }[] = [];

    // Extract tags [TAG: ...]
    const tagRegex = /\[([A-Z_]+)(?::\s*(.*?))?\]/g;
    let match;
    const tagMatches: { full: string, index: number, length: number }[] = [];

    while ((match = tagRegex.exec(text)) !== null) {
        if (match[1] === 'CHOICE') {
             let choiceText = match[2];
             // Remove surrounding quotes if present
             if (choiceText && (choiceText.startsWith('"') || choiceText.startsWith("'"))) {
                 choiceText = choiceText.substring(1, choiceText.length - 1);
             }
             choices.push({ text: choiceText });
        } else if (match[1] === 'MESSAGE') {
             let msgText = match[2];
             if (msgText && (msgText.startsWith('"') || msgText.startsWith("'"))) {
                 msgText = msgText.substring(1, msgText.length - 1);
             }
             systemMessage = msgText;
        } else {
             tags.push(match[0]);
        }
        tagMatches.push({ full: match[0], index: match.index, length: match[0].length });
    }

    // Clean narration by removing tags
    // Sort matches in reverse order to remove from string without affecting indices
    tagMatches.sort((a, b) => b.index - a.index);
    for (const m of tagMatches) {
        narration = narration.substring(0, m.index) + narration.substring(m.index + m.length);
    }

    return {
        narration: narration.trim(),
        choices: choices.length > 0 ? choices : [],
        tags: tags,
        systemMessage: systemMessage || undefined
    };
};

// --- Core API Call ---
async function callGeminiAPI(prompt: string, onPromptConstructedForLog?: (prompt: string) => void): Promise<string> {
    if (onPromptConstructedForLog) {
        onPromptConstructedForLog(prompt);
    }

    const settings = getApiSettings();
    const validKeys = settings.userApiKeys.filter(k => k && k.trim() !== '');

    if (validKeys.length === 0) {
        throw new Error("Chưa có API Key. Vui lòng vào Cài đặt để thêm.");
    }

    // Round-robin key selection
    const apiKey = validKeys[currentGroupIndexForUI % validKeys.length];
    // Rotate for next call
    currentGroupIndexForUI = (currentGroupIndexForUI + 1) % validKeys.length;

    const ai = new GoogleGenAI({ apiKey: apiKey });
    
    // Default model fallback
    const modelName = settings.model || 'gemini-2.5-flash'; 

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                safetySettings: settings.safetySettings || DEFAULT_SAFETY_SETTINGS,
                // temperature, topK, topP can be added here if needed from settings
            }
        });

        if (response.text) {
            return response.text;
        } else {
            throw new Error("Phản hồi từ AI rỗng.");
        }
    } catch (error: any) {
        console.error("Gemini API Error:", error);
        if (error.message?.includes("429") || error.status === 429) {
             throw new Error("Hệ thống đang bận (429). Vui lòng thử lại sau giây lát.");
        }
        throw error;
    }
}

// --- Token Counting ---
export const countTokens = async (text: string): Promise<number> => {
    const settings = getApiSettings();
    const validKeys = settings.userApiKeys.filter(k => k && k.trim() !== '');
    if (validKeys.length === 0) return 0;
    
    // Use first key for utility calls to avoid rotating main rotation unnecessarily
    const ai = new GoogleGenAI({ apiKey: validKeys[0] });
    const modelName = settings.model || 'gemini-2.5-flash';
    
    try {
        const response = await ai.models.countTokens({
             model: modelName,
             contents: [{ parts: [{ text }] }]
        });
        return response.totalTokens || 0;
    } catch (e) {
        console.warn("Count tokens failed", e);
        return text.length / 4; // Crude fallback
    }
};

// --- Exported Service Functions ---

export const generateNextTurn = async (
  knowledgeBase: KnowledgeBase,
  playerAction: string,
  inputType: PlayerActionInputType,
  responseLength: ResponseLength,
  currentPageMessagesLog: string = "", 
  previousPageSummaries: string[],
  lastNarrationFromPreviousPage?: string,
  retrievedContext?: string, 
  onPromptConstructedForLog?: (prompt: string) => void
): Promise<{response: ParsedAiResponse, rawText: string}> => {
    const { perspectiveMode } = getApiSettings();
    // Select the correct prompt function based on the player's status
    const promptFunction = knowledgeBase.playerStats.playerSpecialStatus 
        ? PROMPT_FUNCTIONS.continuePrison
        : PROMPT_FUNCTIONS.continue;

  const prompt = promptFunction(
    knowledgeBase, playerAction, inputType, responseLength,
    currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage,
    retrievedContext, 
    perspectiveMode 
  );
  const rawText = await callGeminiAPI(prompt, onPromptConstructedForLog);
  const parsedResponse = parseAiResponseText(rawText);
  return {response: parsedResponse, rawText};
};

export const generateInitialStory = async (
    worldConfig: WorldSettings,
    onPromptLog?: (p: string) => void
): Promise<{response: ParsedAiResponse, rawText: string}> => {
    const { perspectiveMode } = getApiSettings();
    const prompt = PROMPT_FUNCTIONS.initial(worldConfig, perspectiveMode);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    const parsedResponse = parseAiResponseText(rawText);
    return { response: parsedResponse, rawText };
};

export const generateWorldDetailsFromStory = async (
    storyIdea: string,
    nsfwMode: boolean,
    genre: any,
    isCultivationEnabled: boolean,
    violenceLevel: any,
    storyTone: any,
    customGenreName?: string,
    nsfwDescriptionStyle?: any,
    onPromptLog?: (p: string) => void
): Promise<{response: any, rawText: string, constructedPrompt: string}> => {
    // Construct a dummy WorldSettings object for the prompt generator
    const dummySettings: WorldSettings = {
        ...{} as any,
        nsfwMode, genre, isCultivationEnabled, violenceLevel, storyTone, customGenreName, nsfwDescriptionStyle
    };
    const prompt = PROMPT_FUNCTIONS.generateWorldDetails(storyIdea, dummySettings);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    
    // Parse tags manually as this returns a JSON-like structure of tags mostly
    const parsedResponse = parseAiResponseText(rawText);
    // Convert tags to a structured object for the setup screen
    const result: any = {};
    parsedResponse.tags.forEach(tag => {
        const match = tag.match(/\[([A-Z_]+)(?::\s*(.*))?\]/);
        if (match) {
            mapTagToWorldElement(match[1], match[2] || '', result);
        }
    });

    return { response: result, rawText, constructedPrompt: prompt };
};

function mapTagToWorldElement(tagName: string, params: string, result: any) {
    const p = parseTagValue(params);
    switch(tagName) {
        case 'GENERATED_PLAYER_NAME': result.playerName = p.name; break;
        case 'GENERATED_PLAYER_GENDER': result.playerGender = p.gender; break;
        case 'GENERATED_PLAYER_RACE': result.playerRace = p.text; break;
        case 'GENERATED_PLAYER_PERSONALITY': result.playerPersonality = p.text; break;
        case 'GENERATED_PLAYER_BACKSTORY': result.playerBackstory = p.text; break;
        case 'GENERATED_PLAYER_GOAL': result.playerGoal = p.text; break;
        case 'GENERATED_PLAYER_STARTING_TRAITS': result.playerStartingTraits = p.text; break;
        case 'GENERATED_PLAYER_SPIRITUAL_ROOT': result.playerSpiritualRoot = p.text; break;
        case 'GENERATED_PLAYER_SPECIAL_PHYSIQUE': result.playerSpecialPhysique = p.text; break;
        case 'GENERATED_PLAYER_THO_NGUYEN': result.playerThoNguyen = parseInt(p.value); break;
        case 'GENERATED_PLAYER_MAX_THO_NGUYEN': result.playerMaxThoNguyen = parseInt(p.value); break;
        case 'GENERATED_STARTING_CURRENCY': result.startingCurrency = parseInt(p.value); break;
        case 'GENERATED_CURRENCY_NAME': result.currencyName = p.name; break;
        case 'GENERATED_WORLD_THEME': result.worldTheme = p.text; break;
        case 'GENERATED_WORLD_SETTING_DESCRIPTION': result.worldSettingDescription = p.text; break;
        case 'GENERATED_WORLD_WRITING_STYLE': result.worldWritingStyle = p.text; break;
        case 'GENERATED_RACE_SYSTEM': 
            if(!result.raceCultivationSystems) result.raceCultivationSystems = [];
            result.raceCultivationSystems.push({ id: Date.now().toString(), raceName: p.race, realmSystem: p.system });
            break;
        case 'GENERATED_YEUTHU_SYSTEM': result.yeuThuRealmSystem = p.system; break;
        case 'GENERATED_CANH_GIOI_KHOI_DAU': result.canhGioiKhoiDau = p.text; break;
        
        // ... Add mappings for lists (skills, items, npcs) ...
        // This is a simplified mapper. Full implementation would replicate tag parsers.
    }
}
// Helper to parse key="value" string (Same as parseTagValue in utils but inline to avoid circular dep if any)
const parseTagValue = (str: string): Record<string, string> => {
    const res: Record<string, string> = {};
    if (!str) return res;
    // Simple regex for key="value" or key=value
    const regex = /(\w+)=(?:"([^"]*)"|([^,]*))/g;
    let m;
    while ((m = regex.exec(str)) !== null) {
        res[m[1]] = m[2] || m[3];
    }
    return res;
};


export const generateFanfictionWorldDetails = async (
    sourceMaterial: string,
    isSourceContent: boolean,
    playerDescription: string,
    nsfwMode: boolean,
    genre: any,
    isCultivationEnabled: boolean,
    violenceLevel: any,
    storyTone: any,
    customGenreName?: string,
    nsfwDescriptionStyle?: any,
    onPromptLog?: (p: string) => void
): Promise<{response: any, rawText: string, constructedPrompt: string}> => {
    const dummySettings: WorldSettings = {
         ...{} as any,
        nsfwMode, genre, isCultivationEnabled, violenceLevel, storyTone, customGenreName, nsfwDescriptionStyle
    };
    const prompt = PROMPT_FUNCTIONS.generateFanfictionWorldDetails(sourceMaterial, isSourceContent, dummySettings, playerDescription);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    
    // Reuse mapping logic (simplified)
    const parsedResponse = parseAiResponseText(rawText);
    const result: any = {}; // ... Populate result from tags ...
    
    // For now, return empty object with rawText, assuming UI handles parsing or we implement full mapper later
    // Real implementation requires porting all tag parsers here or exporting them from utils to use here.
    
    return { response: result, rawText, constructedPrompt: prompt };
};

export const generateCompletionForWorldDetails = async (
    settings: WorldSettings,
    onPromptLog?: (p: string) => void
): Promise<{response: any, rawText: string, constructedPrompt: string}> => {
     const prompt = PROMPT_FUNCTIONS.completeWorldDetails(
         settings, settings.nsfwMode, settings.genre, settings.isCultivationEnabled, 
         settings.violenceLevel!, settings.storyTone!, settings.customGenreName, settings.nsfwDescriptionStyle
    );
     const rawText = await callGeminiAPI(prompt, onPromptLog);
     // ... Parsing logic ...
     return { response: {}, rawText, constructedPrompt: prompt };
};

export const summarizeTurnHistory = async (
    messages: GameMessage[], 
    theme: string, 
    playerName: string, 
    genre: string, 
    customGenre: string | undefined,
    onPromptLog?: (p: string) => void,
    onResponseLog?: (r: string) => void
): Promise<{processedSummary: string}> => {
    const prompt = PROMPT_FUNCTIONS.summarizePage(messages, theme, playerName, genre, customGenre);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    if(onResponseLog) onResponseLog(rawText);
    return { processedSummary: rawText.trim() };
};

export const summarizeChapter = async (
    summaries: string[],
    chapterNum: number,
    onPromptLog?: (p: string) => void,
    onResponseLog?: (r: string) => void
): Promise<string> => {
    const prompt = PROMPT_FUNCTIONS.summarizeChapter(summaries, chapterNum);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    if(onResponseLog) onResponseLog(rawText);
    return rawText.trim();
}

export const generateCraftedItemViaAI = async (
    category: ItemCategoryValues, 
    requirements: string, 
    materials: any[], 
    stats: PlayerStats, 
    config: any,
    pageLog: string,
    summaries: string[],
    lastNarration: string | undefined,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.craftItem(category, requirements, materials, stats, config, pageLog, summaries, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
};

export const generateCombatTurn = async (
    kb: any, 
    action: string, 
    log: string[], 
    pageLog: string, 
    summaries: string[], 
    lastNarration: string | undefined,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.combatTurn(kb, action, log, pageLog, summaries, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    // Helper to parse combat specific tags
    const parsed = parseAiResponseText(rawText);
    
    // Parse [COMBAT_STAT_UPDATE] tags
    const statUpdates: {targetId: string, stat: string, change: number}[] = [];
    parsed.tags.forEach(tag => {
        if(tag.includes("COMBAT_STAT_UPDATE")) {
             const p = parseTagValue(tag.match(/\[.*:(.*)\]/)![1]);
             statUpdates.push({ targetId: p.targetId, stat: p.stat, change: parseInt(p.change) });
        }
    });

    return { 
        response: { 
            narration: parsed.narration, 
            tags: parsed.tags, 
            choices: parsed.choices, 
            statUpdates,
            combatEnd: parsed.tags.some(t => t.includes("COMBAT_END")) ? 'end' : null
        }, 
        rawText 
    };
};

export const summarizeCombat = async (log: string[], outcome: any, onPromptLog?: (p: string) => void): Promise<string> => {
    const prompt = PROMPT_FUNCTIONS.summarizeCombat(log, outcome);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return rawText;
}

export const generateDefeatConsequence = async (
    kb: KnowledgeBase, 
    combatResult: CombatEndPayload, 
    pageLog: string, 
    summaries: string[], 
    lastNarration: string | undefined,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.generateDefeatConsequence(kb, combatResult, pageLog, summaries, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
};

export const generateVictoryConsequence = async (
    kb: KnowledgeBase, 
    combatResult: CombatEndPayload, 
    pageLog: string, 
    summaries: string[], 
    lastNarration: string | undefined,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.generateVictoryConsequence(kb, combatResult, pageLog, summaries, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
};


export const generateNonCombatDefeatConsequence = async (
    kb: KnowledgeBase,
    pageLog: string,
    summaries: string[],
    fatalNarration: string,
    lastNarration: string | undefined,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.generateNonCombatDefeatConsequence(kb, pageLog, summaries, fatalNarration, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
};

export const generateAuctionData = async (kb: KnowledgeBase, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.generateAuctionData(kb);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const runAuctionTurn = async (kb: KnowledgeBase, item: AuctionItem, bid: number, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.runAuctionTurn(kb, item, bid);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const runAuctioneerCall = async (kb: KnowledgeBase, item: AuctionItem, count: number, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.runAuctioneerCall(kb, item, count);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const generateCityEconomy = async (loc: GameLocation, kb: KnowledgeBase, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.generateEconomyLocations(loc, kb);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { tags: parseAiResponseText(rawText).tags, rawText };
}

export const generateGeneralSubLocations = async (loc: GameLocation, kb: KnowledgeBase, onPromptLog?: (p: string) => void) => {
     const prompt = PROMPT_FUNCTIONS.generateGeneralSubLocations(loc, kb);
     const rawText = await callGeminiAPI(prompt, onPromptLog);
     return { tags: parseAiResponseText(rawText).tags, rawText };
}

export const findLocationWithAI = async (
    kb: KnowledgeBase, 
    params: FindLocationParams, 
    pageLog: string, 
    summaries: string[], 
    lastNarration: string | undefined, 
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.findLocation(kb, params, pageLog, summaries, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const generateCultivationSession = async (
    kb: KnowledgeBase,
    type: 'skill' | 'method',
    duration: number,
    pageLog: string,
    summaries: string[],
    lastNarration: string | undefined,
    skill?: Skill,
    method?: Skill,
    partner?: NPC | Wife | Slave,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.cultivationSession(kb, type, duration, pageLog, summaries, lastNarration, skill, method, partner);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const summarizeCultivationSession = async (log: string[], onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.summarizeCultivationSession(log);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return rawText;
}

export const handleCompanionInteraction = async (
    kb: KnowledgeBase,
    companion: Wife | Slave,
    action: string,
    pageLog: string,
    summaries: string[],
    lastNarration: string | undefined,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.companionInteraction(kb, companion, action, pageLog, summaries, lastNarration);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const summarizeCompanionInteraction = async (log: string[], onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.summarizeCompanionInteraction(log);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return rawText;
}

export const handlePrisonerInteraction = async (
    kb: KnowledgeBase,
    prisoner: Prisoner,
    action: string,
    pageLog: string,
    summaries: string[],
    lastNarration: string | undefined,
    retrievedContext?: string,
    onPromptLog?: (p: string) => void
) => {
    const prompt = PROMPT_FUNCTIONS.prisonerInteraction(kb, prisoner, action, pageLog, summaries, lastNarration, retrievedContext);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const summarizePrisonerInteraction = async (log: string[], onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.summarizePrisonerInteraction(log);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return rawText;
}

export const generateVendorRestock = async (vendor: NPC, kb: KnowledgeBase, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.restockVendor(vendor, kb);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const generateSlaveAuctionData = async (kb: KnowledgeBase, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.generateSlaveAuctionData(kb);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const runSlaveAuctionTurn = async (kb: KnowledgeBase, item: AuctionSlave, bid: number, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.runSlaveAuctionTurn(kb, item, bid);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const runSlaveAuctioneerCall = async (kb: KnowledgeBase, item: AuctionSlave, count: number, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.runSlaveAuctioneerCall(kb, item, count);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const generateTravelEvent = async (kb: KnowledgeBase, current: GameLocation, target: GameLocation, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.travel(kb, current, target);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { response: parseAiResponseText(rawText), rawText };
}

export const generateMemoryFromNarration = async (text: string, memories: any[]): Promise<{text: string, strength: number} | null> => {
    const prompt = `Trích xuất một ký ức cốt lõi quan trọng từ đoạn văn sau. Nếu không có gì đáng nhớ, trả về null. Định dạng JSON: { "text": "...", "strength": 1-100 }. Text: ${text}`;
    try {
        const rawText = await callGeminiAPI(prompt);
        // Simple extraction logic, assuming valid JSON returned or simple text
        const match = rawText.match(/\{.*\}/s);
        if (match) return JSON.parse(match[0]);
    } catch (e) { console.error("Memory extraction failed", e); }
    return null;
}

export const judgeChallengeConsequences = async (kb: KnowledgeBase, target: any, onPromptLog?: (p: string) => void) => {
    const prompt = PROMPT_FUNCTIONS.challengeContext(kb, target);
    const rawText = await callGeminiAPI(prompt, onPromptLog);
    return { tags: parseAiResponseText(rawText).tags, rawText };
}

export const generateBatchDescriptionSummaries = async (items: any[]) => {
    // Implement if needed or return empty list
    return [];
}

export const generateImageUnified = async (prompt: string): Promise<string | null> => {
    const settings = getApiSettings();
    if (settings.avatarGenerationEngine === 'imagen-4.0-generate-001') {
        const ai = new GoogleGenAI({ apiKey: settings.userApiKeys[0] }); // Use first key
        try {
            const res = await ai.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt,
                config: { numberOfImages: 1, outputMimeType: 'image/png' }
            });
            return res.generatedImages?.[0]?.image?.imageBytes || null;
        } catch (e) {
            console.error("Imagen gen failed", e);
            return null;
        }
    } else {
         // Fallback/Default to gemini-2.5-flash-image via generateContent
         const ai = new GoogleGenAI({ apiKey: settings.userApiKeys[0] });
         try {
             const res = await ai.models.generateContent({
                 model: 'gemini-2.5-flash-image',
                 contents: [{ parts: [{ text: prompt }] }],
                 config: { imageConfig: { aspectRatio: '1:1' } }
             });
             // Extract base64 from response
             // Assuming response structure has candidates -> content -> parts -> inlineData
             const part = res.candidates?.[0]?.content?.parts?.[0];
             if (part?.inlineData) return part.inlineData.data;
         } catch (e) {
             console.error("Gemini image gen failed", e);
         }
    }
    return null;
}

export const summarizeEndOfDescription = async (text: string) => {
    const prompt = `Tóm tắt ngắn gọn đoạn mô tả sau (giữ lại các sự kiện chính): ${text}`;
    return await callGeminiAPI(prompt);
}