
import React from 'react';
import { KnowledgeBase, GameMessage, NPC, VectorMetadata, ItemCategoryValues, PlayerStats, Skill, BatchSummaryRequestItem } from '../../types';
import { TU_CHAT_TIERS, MALE_AVATAR_PLACEHOLDER_URL, FEMALE_AVATAR_BASE_URL, MAX_FEMALE_AVATAR_INDEX, DEFAULT_MORTAL_STATS, SUB_REALM_NAMES, VIETNAMESE } from '../../constants';
import { calculateRealmBaseStats } from '../statsCalculationUtils';
import { getApiSettings, generateImageUnified, summarizeEndOfDescription } from '../../services/geminiService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { diceCoefficient, normalizeStringForComparison } from '../questUtils';
import * as GameTemplates from '../../templates';
import { formatPersonForEmbedding } from '../ragUtils';

const SIMILARITY_THRESHOLD = 0.8;

// Danh sách từ khóa định danh NPC VIP (đứng đầu phe phái hoặc quan trọng)
const VIP_KEYWORDS = [
    'trưởng lão', 'môn chủ', 'tông chủ', 'thành chủ', 'thánh chủ', 'lão tổ', 
    'đại năng', 'điện chủ', 'các chủ', 'vương', 'đế', 'hoàng', 'tổ', 'giáo chủ',
    'pháp vương', 'tọa chủ', 'cung chủ'
];

// Helper to resolve location name to ID
const resolveLocationId = (kb: KnowledgeBase, providedLocationIdentifier: string | undefined): string | undefined => {
    if (!providedLocationIdentifier) return undefined;

    // 1. Check if it matches an existing ID exactly
    if (kb.discoveredLocations.some(l => l.id === providedLocationIdentifier)) {
        return providedLocationIdentifier;
    }

    // 2. Check if it matches a Location Name exactly (case-insensitive)
    const exactNameMatch = kb.discoveredLocations.find(l => l.name.toLowerCase() === providedLocationIdentifier.toLowerCase());
    if (exactNameMatch) {
        return exactNameMatch.id;
    }

    // 3. Fuzzy match name
    let bestMatch = { id: '', score: 0 };
    const normalizedInput = normalizeStringForComparison(providedLocationIdentifier);

    kb.discoveredLocations.forEach(loc => {
        const score = diceCoefficient(normalizedInput, normalizeStringForComparison(loc.name));
        if (score > bestMatch.score) {
            bestMatch = { id: loc.id, score };
        }
    });

    if (bestMatch.score >= 0.8) {
        return bestMatch.id;
    }

    return providedLocationIdentifier; // Return original if no better match found (fallback)
};

export const processNpc = async (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number,
    setKnowledgeBaseDirectly: React.Dispatch<React.SetStateAction<KnowledgeBase>>,
    logNpcAvatarPromptCallback?: (prompt: string) => void
): Promise<{ updatedKb: KnowledgeBase; systemMessages: GameMessage[]; newVectorMetadata?: VectorMetadata; }> => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    let newVectorMetadata: VectorMetadata | undefined = undefined;

    const name = tagParams.name;
    const description = tagParams.description || tagParams.details || "";
    const title = tagParams.title || "";
    const personality = tagParams.personality;
    const affinity = parseInt(tagParams.initialAffinity || tagParams.affinity || '0', 10);
    const factionId = tagParams.factionId;
    const gender = (tagParams.gender as 'Nam' | 'Nữ' | 'Khác' | 'Không rõ') || 'Không rõ';
    const race = tagParams.race || 'Nhân Tộc';
    const relationshipToPlayer = tagParams.relationshipToPlayer;
    const aiSuggestedAvatarUrl = tagParams.avatarUrl;
    const tuChat = tagParams.tuChat as any; 
    const spiritualRoot = tagParams.spiritualRoot;
    const specialPhysique = tagParams.specialPhysique;
    
    const rawLocationId = tagParams.locationId;
    const locationId = resolveLocationId(newKb, rawLocationId);
    
    const vendorType = tagParams.vendorType as any;
    const vendorSlogan = tagParams.vendorSlogan;
    const vendorBuysCategoriesStr = tagParams.vendorBuysCategories;

    if (!name) {
        console.warn("NPC: Missing name.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    if (newKb.discoveredNPCs.find(n => n.name === name)) {
        return { updatedKb: newKb, systemMessages };
    }
    
    // --- LOGIC NỀN CẢNH GIỚI VÀ VIP ---
    let realm = tagParams.realm;
    const worldBase = newKb.worldRealmBase || newKb.worldConfig?.canhGioiKhoiDau || "Phàm Nhân Nhất Trọng";
    const progression = newKb.realmProgressionList || [];

    // Kiểm tra xem NPC có phải VIP không
    const isVip = VIP_KEYWORDS.some(kw => 
        name.toLowerCase().includes(kw) || 
        title.toLowerCase().includes(kw) || 
        description.toLowerCase().includes(kw)
    );

    // Nếu AI không cung cấp cảnh giới hoặc là VIP, hệ thống sẽ tính toán lại dựa trên World Base
    if (!realm || realm === "Không rõ" || isVip) {
        let baseMainIndex = -1;
        let baseSubIndex = -1;
        const sortedRealms = [...progression].sort((a,b) => b.length - a.length);

        for (const r of sortedRealms) {
            if (worldBase.startsWith(r)) {
                baseMainIndex = progression.indexOf(r);
                const subStr = worldBase.substring(r.length).trim();
                baseSubIndex = SUB_REALM_NAMES.indexOf(subStr as any);
                if (baseSubIndex === -1) baseSubIndex = 0;
                break;
            }
        }

        if (baseMainIndex !== -1) {
            // VIP được cộng thêm 2 Đại cảnh giới (20 tiểu cảnh giới)
            const stepsToAdd = isVip ? 20 : 0;
            const totalSteps = (baseMainIndex * 10) + baseSubIndex + stepsToAdd;
            
            const finalMainIndex = Math.min(Math.floor(totalSteps / 10), progression.length - 1);
            const finalSubIndex = finalMainIndex === progression.length - 1 
                ? Math.min(totalSteps % 10, 9) 
                : (totalSteps % 10);

            realm = `${progression[finalMainIndex]} ${SUB_REALM_NAMES[finalSubIndex]}`;
            
            if (isVip) {
                systemMessages.push({
                    id: `vip-notice-${Date.now()}`, type: 'system',
                    content: `NPC "${name}" được nhận diện là nhân vật quan trọng, cảnh giới khởi tạo là ${realm} (+2 Đại cảnh giới so với nền thế giới).`,
                    timestamp: Date.now(), turnNumber: turnForSystemMessages
                });
            }
        }
    }
    // ---------------------------------

    let stats: Partial<PlayerStats> = {};
    if (tagParams.statsJSON) {
        try {
            stats = JSON.parse(tagParams.statsJSON);
        } catch (e) {
            console.warn(`NPC: Could not parse statsJSON for ${name}:`, tagParams.statsJSON, e);
        }
    }

    const newNpc: NPC = {
        id: `npc-${name.replace(/\s+/g, '-')}-${Date.now()}`,
        name: name,
        gender: gender,
        race: race,
        description: description || "Một nhân vật bí ẩn.",
        title: title,
        personalityTraits: personality ? personality.split(',').map(p => p.trim()) : [],
        affinity: isNaN(affinity) ? 0 : affinity,
        factionId: factionId,
        realm: realm,
        relationshipToPlayer: relationshipToPlayer,
        avatarUrl: aiSuggestedAvatarUrl,
        tuChat: TU_CHAT_TIERS.includes(tuChat) ? tuChat : "Trung Đẳng",
        spiritualRoot: spiritualRoot,
        specialPhysique: specialPhysique,
        locationId: locationId,
        vendorType: vendorType,
        vendorSlogan: vendorSlogan,
        vendorBuysCategories: vendorBuysCategoriesStr ? vendorBuysCategoriesStr.split(',').map(c => c.trim()).filter(c => Object.values(GameTemplates.ItemCategory).includes(c as any)) as ItemCategoryValues[] : undefined,
        stats: stats,
        skills: [],
        lastInteractedTurn: turnForSystemMessages
    };
    
    // Stats calculation
    if (newKb.worldConfig?.isCultivationEnabled && newNpc.realm) {
        const npcRace = newNpc.race || 'Nhân Tộc';
        const raceSystem = newKb.worldConfig.raceCultivationSystems.find(rs => rs.raceName === npcRace) || newKb.worldConfig.raceCultivationSystems[0];
        
        if (raceSystem) {
            const realmProgression = raceSystem.realmSystem.split(' - ').map(s => s.trim()).filter(Boolean);
            const baseStats = calculateRealmBaseStats(newNpc.realm, realmProgression, newKb.currentRealmBaseStats);
            
            if (!newNpc.stats) newNpc.stats = {};
            newNpc.stats = { ...newNpc.stats, ...baseStats, maxSinhLuc: baseStats.baseMaxSinhLuc, maxLinhLuc: baseStats.baseMaxLinhLuc, sucTanCong: baseStats.baseSucTanCong, maxKinhNghiem: baseStats.baseMaxKinhNghiem, sinhLuc: baseStats.baseMaxSinhLuc, linhLuc: baseStats.baseMaxLinhLuc, kinhNghiem: 0 };
        }
    } else if (!newNpc.stats || Object.keys(newNpc.stats).length === 0) {
         newNpc.stats = { ...DEFAULT_MORTAL_STATS };
    }

    newKb.discoveredNPCs.push(newNpc);
    newVectorMetadata = { entityId: newNpc.id, entityType: 'npc', text: formatPersonForEmbedding(newNpc) };

    systemMessages.push({
        id: 'npc-discovered-' + newNpc.id,
        type: 'system',
        content: `Bạn đã gặp NPC mới: ${name}${newNpc.realm ? ` (${newNpc.realm})` : ''}.`,
        timestamp: Date.now(),
        turnNumber: turnForSystemMessages
    });
    
    const apiSettings = getApiSettings();
    const npcIdToUpdate = newNpc.id;

    if (apiSettings.autoGenerateNpcAvatars && !newNpc.avatarUrl) {
        systemMessages.push({
            id: `npc-avatar-generating-${npcIdToUpdate}`, type: 'system',
            content: `Đang tạo ảnh đại diện AI cho ${newNpc.name}...`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
        
        (async () => {
          let cloudinaryUrl: string | undefined;
          try {
            const basePrompt = `Một bức ảnh chân dung phong cách game nhập vai phương Đông huyền ảo (xianxia/wuxia) của nhân vật tên là ${newNpc.name}. Giới tính: ${newNpc.gender}. Chủng tộc: ${newNpc.race}. Mô tả: ${newNpc.description || ''}. Tính cách: ${(newNpc.personalityTraits || []).join(', ')}. Cảnh giới: ${newNpc.realm || 'Người thường'}. Yêu cầu: Chi tiết khuôn mặt, trang phục phù hợp, ánh sáng điện ảnh, chất lượng cao.`;
            if(logNpcAvatarPromptCallback) logNpcAvatarPromptCallback(basePrompt);
            const rawBase64ImageData = await generateImageUnified(basePrompt); 
            if (rawBase64ImageData) {
                const uploadType = newNpc.gender === 'Nữ' ? 'npc_female' : 'npc_male';
                cloudinaryUrl = await uploadImageToCloudinary(rawBase64ImageData, uploadType, `npc_${npcIdToUpdate}`);
            }
          } catch (err) {
            console.error(`Async avatar generation for NPC ${npcIdToUpdate} failed:`, err);
          } finally {
            setKnowledgeBaseDirectly(prevKb => {
                const newKbState = JSON.parse(JSON.stringify(prevKb));
                const targetNpc = newKbState.discoveredNPCs.find((n: NPC) => n.id === npcIdToUpdate);
                if (targetNpc) targetNpc.avatarUrl = cloudinaryUrl || targetNpc.avatarUrl; 
                return newKbState;
            });
          }
        })();
    }

    return { updatedKb: newKb, systemMessages, newVectorMetadata };
};

export const processNpcUpdate = async (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number,
    setKnowledgeBaseDirectly: React.Dispatch<React.SetStateAction<KnowledgeBase>>,
    logNpcAvatarPromptCallback?: (prompt: string) => void,
    summaryQueue?: BatchSummaryRequestItem[]
): Promise<{ updatedKb: KnowledgeBase; systemMessages: GameMessage[]; updatedVectorMetadata?: VectorMetadata; affinityChange?: { name: string, delta: number } }> => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    let updatedVectorMetadata: VectorMetadata | undefined = undefined;
    let affinityChange: { name: string, delta: number } | undefined = undefined;

    const npcName = tagParams.name;
    if (!npcName) {
        console.warn("NPC_UPDATE: Missing name.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    let existingNpcIndex = -1;
    let bestScore = 0;
    const normalizedInputName = normalizeStringForComparison(npcName);

    newKb.discoveredNPCs.forEach((npc, index) => {
        const score = diceCoefficient(normalizedInputName, normalizeStringForComparison(npc.name));
        if (score > bestScore) {
            bestScore = score;
            existingNpcIndex = index;
        }
    });
    
    if (existingNpcIndex === -1 || bestScore < SIMILARITY_THRESHOLD) {
         if (tagParams.gender && tagParams.description) {
            return await processNpc(currentKb, tagParams, turnForSystemMessages, setKnowledgeBaseDirectly, logNpcAvatarPromptCallback);
         } else {
            return { updatedKb: newKb, systemMessages };
         }
    }
    
    const npcToProcess = newKb.discoveredNPCs[existingNpcIndex];
    const oldDescription = npcToProcess.description || "";

    npcToProcess.lastInteractedTurn = turnForSystemMessages;
    
    if (tagParams.description) {
        const newDescriptionPart = tagParams.description;
        const combinedDescription = (oldDescription ? oldDescription + " " : "") + newDescriptionPart;
        const words = combinedDescription.split(/\s+/);
        const WORD_LIMIT = 1600;
        const SUMMARY_KEEP_WORDS = 600;
        let finalDescription = combinedDescription;
        
        if (words.length > WORD_LIMIT) {
            const firstPart = words.slice(0, SUMMARY_KEEP_WORDS).join(' ');
            const summarizedEnd = await summarizeEndOfDescription(words.slice(SUMMARY_KEEP_WORDS).join(' '));
            finalDescription = `${firstPart}\n\n[Tóm tắt các sự kiện gần đây:]\n${summarizedEnd}`;
            
            systemMessages.push({
                id: `npc-desc-summarized-${npcToProcess.id}`,
                type: 'system',
                content: `Hệ thống: Mô tả của ${npcToProcess.name} đã được tóm tắt tự động để tối ưu hóa.`,
                timestamp: Date.now(),
                turnNumber: turnForSystemMessages
            });
        }

        if (summaryQueue) {
            summaryQueue.push({
                id: npcToProcess.id, name: npcToProcess.name,
                oldDesc: oldDescription, newDesc: finalDescription, type: 'npc'
            });
        }
        npcToProcess.description = finalDescription;
    }

    if (tagParams.newName) npcToProcess.name = tagParams.newName;
    if (tagParams.personality) npcToProcess.personalityTraits = tagParams.personality.split(',').map(p => p.trim());
    
    const affinityRaw = tagParams.affinity || tagParams.initialAffinity;
    if (affinityRaw) {
        const valStr = affinityRaw.trim();
        const currentVal = npcToProcess.affinity || 0;
        let delta = 0;
        if (valStr.startsWith('+=')) delta = parseInt(valStr.substring(2), 10);
        else if (valStr.startsWith('-=')) delta = -parseInt(valStr.substring(2), 10);
        else if (valStr.startsWith('=')) delta = parseInt(valStr.substring(1), 10) - currentVal;
        else {
            const parsed = parseInt(valStr, 10);
            if (!isNaN(parsed)) {
                if (valStr.startsWith('+') || valStr.startsWith('-')) delta = parsed;
                else delta = parsed - currentVal;
            }
        }
        if (!isNaN(delta)) {
            delta = Math.max(-10, Math.min(10, delta)); 
            if (delta !== 0) {
                 npcToProcess.affinity = Math.max(-100, Math.min(100, currentVal + delta));
                 affinityChange = { name: npcToProcess.name, delta };
            }
        }
    }

    if (tagParams.factionId) npcToProcess.factionId = tagParams.factionId;
    if (tagParams.gender) npcToProcess.gender = tagParams.gender as any;
    if (tagParams.race) npcToProcess.race = tagParams.race;
    if (tagParams.realm) npcToProcess.realm = tagParams.realm;
    if (tagParams.relationshipToPlayer) npcToProcess.relationshipToPlayer = tagParams.relationshipToPlayer;
    if (tagParams.avatarUrl) npcToProcess.avatarUrl = tagParams.avatarUrl;
    if (tagParams.tuChat && TU_CHAT_TIERS.includes(tagParams.tuChat as any)) npcToProcess.tuChat = tagParams.tuChat as any;
    if (tagParams.spiritualRoot) npcToProcess.spiritualRoot = tagParams.spiritualRoot;
    if (tagParams.specialPhysique) npcToProcess.specialPhysique = tagParams.specialPhysique;
    if (tagParams.locationId) npcToProcess.locationId = resolveLocationId(newKb, tagParams.locationId);

    systemMessages.push({
        id: 'npc-info-updated-' + Date.now(), type: 'system',
        content: `Thông tin NPC ${npcName} đã được cập nhật.`,
        timestamp: Date.now(), turnNumber: turnForSystemMessages
    });
    
    updatedVectorMetadata = { entityId: npcToProcess.id, entityType: 'npc', text: formatPersonForEmbedding(npcToProcess) };

    return { updatedKb: newKb, systemMessages, updatedVectorMetadata, affinityChange };
};

export const processNpcRemove = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;

    if (!name) {
        console.warn("NPC_REMOVE: Missing name.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }
    
    let indexToRemove = -1;
    let bestScore = 0;
    const normalizedInputName = normalizeStringForComparison(name);

    newKb.discoveredNPCs.forEach((npc, index) => {
        const score = diceCoefficient(normalizedInputName, normalizeStringForComparison(npc.name));
        if (score > bestScore) {
            bestScore = score;
            indexToRemove = index;
        }
    });

    if (indexToRemove > -1 && bestScore >= SIMILARITY_THRESHOLD) {
        const removedNpc = newKb.discoveredNPCs[indexToRemove];
        newKb.discoveredNPCs.splice(indexToRemove, 1);
        systemMessages.push({
            id: 'npc-removed-' + removedNpc.id,
            type: 'system',
            content: `NPC ${removedNpc.name} đã bị xóa khỏi danh sách (chết hoặc biến mất).`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }

    return { updatedKb: newKb, systemMessages };
};
