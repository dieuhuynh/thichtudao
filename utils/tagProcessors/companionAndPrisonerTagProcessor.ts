
import { KnowledgeBase, GameMessage, Wife, Slave, Prisoner, PlayerStats, VectorMetadata, PlayerSpecialStatus, Master, PersonBase, BatchSummaryRequestItem } from '../../types';
import { formatPersonForEmbedding } from '../ragUtils';
// FIX: Import the missing calculateRealmBaseStats function.
import { calculateRealmBaseStats } from '../statsCalculationUtils';
import { summarizeEndOfDescription } from '../../services/geminiService';

// Helper to calculate delta and apply update
// Returns the actual delta applied, or null if no change
const updateNumericField = <T extends Record<string, any>>(
    target: T, 
    fieldName: keyof T, 
    valueStr: string | undefined, 
    min: number = 0, 
    max: number = 100
): number | null => {
    if (valueStr) {
        const changeStr = valueStr.trim();
        const currentValue = (target[fieldName] as number) || 0;
        let newValue: number | null = null;
        let appliedDelta: number | null = null;

        // STRICT RULE: Affinity change is capped at 10 per turn
        const applyClamping = (delta: number): number => {
            if (fieldName === 'affinity') {
                return Math.max(-10, Math.min(10, delta));
            }
            return delta;
        };

        if (changeStr.startsWith('+=')) {
            let delta = parseInt(changeStr.substring(2), 10);
            if (!isNaN(delta)) {
                delta = applyClamping(delta);
                newValue = currentValue + delta;
                appliedDelta = delta;
            }
        } else if (changeStr.startsWith('-=')) {
            let delta = parseInt(changeStr.substring(2), 10);
             if (!isNaN(delta)) {
                delta = applyClamping(delta);
                newValue = currentValue - delta;
                appliedDelta = -delta;
            }
        } else if (changeStr.startsWith('=')) {
            const rawTarget = parseInt(changeStr.substring(1), 10);
            if (!isNaN(rawTarget)) {
                 let delta = rawTarget - currentValue;
                 delta = applyClamping(delta);
                 newValue = currentValue + delta;
                 appliedDelta = delta;
            }
        } else {
            // Legacy or direct number (treat as absolute assignment if no sign, or relative if just +/-, though usually AI uses +=)
            // Safest approach for ambiguous numbers like "5":
            // If it starts with + or -, treat as relative. Else absolute.
            if (changeStr.startsWith('+')) {
                 let delta = parseInt(changeStr, 10); // parseInt parses "+5" as 5
                 delta = applyClamping(delta);
                 newValue = currentValue + delta;
                 appliedDelta = delta;
            } else if (changeStr.startsWith('-')) {
                 let delta = parseInt(changeStr, 10); // parseInt parses "-5" as -5
                 delta = applyClamping(delta);
                 newValue = currentValue + delta;
                 appliedDelta = delta;
            } else {
                 const rawTarget = parseInt(changeStr, 10);
                 if(!isNaN(rawTarget)) {
                     let delta = rawTarget - currentValue;
                     delta = applyClamping(delta);
                     newValue = currentValue + delta;
                     appliedDelta = delta;
                 }
            }
        }
        
        if (newValue !== null && !isNaN(newValue) && appliedDelta !== null) {
            (target as any)[fieldName] = Math.max(min, Math.min(max, newValue));
            return appliedDelta;
        }
    }
    return null;
};

const processPersonUpdate = async <T extends Wife | Slave | Prisoner>(
    personToUpdate: T,
    tagParams: Record<string, string>,
    personType: 'wife' | 'slave' | 'prisoner',
    turn: number,
    summaryQueue?: BatchSummaryRequestItem[]
): Promise<{ updatedCount: number; affinityChange: number | null, systemMessages: GameMessage[] }> => {
    let updatedFieldsCount = 0;
    let affinityChange: number | null = null;
    const systemMessages: GameMessage[] = [];

    // NEW: Update last interaction turn
    personToUpdate.lastInteractedTurn = turn;

    const affDelta = updateNumericField(personToUpdate, 'affinity', tagParams.affinity, -100, 100);
    if (affDelta !== null && affDelta !== 0) {
        updatedFieldsCount++;
        affinityChange = affDelta;
    }
    
    if (updateNumericField(personToUpdate, 'willpower' as keyof T, tagParams.willpower) !== null) updatedFieldsCount++;
    if (updateNumericField(personToUpdate, 'obedience' as keyof T, tagParams.obedience) !== null) updatedFieldsCount++;
    
    if (personType === 'prisoner') {
        if (updateNumericField(personToUpdate, 'resistance' as keyof T, tagParams.resistance) !== null) updatedFieldsCount++;
    }
    
    if (tagParams.description) {
        const oldDescription = personToUpdate.description || "";
        const combinedDescription = oldDescription ? `${oldDescription} ${tagParams.description}` : tagParams.description;
        const WORD_LIMIT = 1600;
        const SUMMARY_KEEP_WORDS = 600;
        const words = combinedDescription.split(/\s+/);
        let finalDescription = combinedDescription;
        
        if (words.length > WORD_LIMIT) {
            const firstPart = words.slice(0, SUMMARY_KEEP_WORDS).join(' ');
            const restToSummarize = words.slice(SUMMARY_KEEP_WORDS).join(' ');
            const summarizedEnd = await summarizeEndOfDescription(restToSummarize);
            finalDescription = `${firstPart}\n\n[Tóm tắt các sự kiện gần đây:]\n${summarizedEnd}`;
            
            systemMessages.push({
                id: `desc-summarized-${personToUpdate.id}`,
                type: 'system',
                content: `Hệ thống: Mô tả của ${personToUpdate.name} đã được tóm tắt tự động.`,
                timestamp: Date.now(),
                turnNumber: turn
            });
        }

        if (summaryQueue) {
            summaryQueue.push({
                id: personToUpdate.id,
                name: personToUpdate.name,
                oldDesc: oldDescription,
                newDesc: finalDescription,
                type: personType
            });
        }
        personToUpdate.description = finalDescription;
        updatedFieldsCount++;
    }

    if (tagParams.statsJSON) {
        try {
            const statsUpdate = JSON.parse(tagParams.statsJSON);
            if (!personToUpdate.stats) personToUpdate.stats = {};
            
            Object.entries(statsUpdate).forEach(([key, val]) => {
                const statKey = key as keyof PlayerStats;
                if (typeof val === 'string' && val === 'MAX') {
                    if (statKey === 'sinhLuc') personToUpdate.stats!.sinhLuc = personToUpdate.stats!.maxSinhLuc;
                    if (statKey === 'linhLuc') personToUpdate.stats!.linhLuc = personToUpdate.stats!.maxLinhLuc;
                } else if (typeof val === 'number' || (typeof val === 'string' && (val.startsWith('+=') || val.startsWith('-=')))) {
                     let numVal = 0;
                     const currentStat = (personToUpdate.stats as any)[statKey] || 0;
                     
                     if (typeof val === 'string') {
                         const change = parseInt(val.substring(2), 10);
                         if (val.startsWith('+=')) numVal = currentStat + change;
                         if (val.startsWith('-=')) numVal = currentStat - change;
                     } else {
                         numVal = val;
                     }
                     (personToUpdate.stats as any)[statKey] = numVal;
                }
            });
            updatedFieldsCount++;
        } catch (e) {
            console.warn(`Error parsing statsJSON for ${personToUpdate.name}:`, e);
        }
    }
    
    return { updatedCount: updatedFieldsCount, affinityChange, systemMessages };
};

export const processWifeUpdate = async (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number,
    summaryQueue?: BatchSummaryRequestItem[]
): Promise<{ updatedKb: KnowledgeBase; systemMessages: GameMessage[]; updatedVectorMetadata?: VectorMetadata; affinityChange?: { name: string, delta: number } }> => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;
    let updatedVectorMetadata: VectorMetadata | undefined = undefined;
    let affinityChange: { name: string, delta: number } | undefined = undefined;

    if (!name) return { updatedKb: newKb, systemMessages };

    const wife = newKb.wives.find(w => w.name === name);
    if (wife) {
        const { updatedCount, affinityChange: delta, systemMessages: descUpdateMessages } = await processPersonUpdate(wife, tagParams, 'wife', turnForSystemMessages, summaryQueue);
        systemMessages.push(...descUpdateMessages);
        if (updatedCount > 0) {
            systemMessages.push({
                id: `wife-update-${wife.id}-${Date.now()}`,
                type: 'system',
                content: `Trạng thái của đạo lữ ${name} đã thay đổi.`,
                timestamp: Date.now(),
                turnNumber: turnForSystemMessages
            });
            updatedVectorMetadata = { entityId: wife.id, entityType: 'wife', text: formatPersonForEmbedding(wife) };
        }
        if (delta !== null) {
            affinityChange = { name: wife.name, delta };
        }
    }
    return { updatedKb: newKb, systemMessages, updatedVectorMetadata, affinityChange };
};

export const processSlaveUpdate = async (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number,
    summaryQueue?: BatchSummaryRequestItem[]
): Promise<{ updatedKb: KnowledgeBase; systemMessages: GameMessage[]; updatedVectorMetadata?: VectorMetadata; affinityChange?: { name: string, delta: number } }> => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;
    let updatedVectorMetadata: VectorMetadata | undefined = undefined;
    let affinityChange: { name: string, delta: number } | undefined = undefined;

    if (!name) return { updatedKb: newKb, systemMessages };

    const slave = newKb.slaves.find(s => s.name === name);
    if (slave) {
        const { updatedCount, affinityChange: delta, systemMessages: descUpdateMessages } = await processPersonUpdate(slave, tagParams, 'slave', turnForSystemMessages, summaryQueue);
        systemMessages.push(...descUpdateMessages);
        if (updatedCount > 0) {
            systemMessages.push({
                id: `slave-update-${slave.id}-${Date.now()}`,
                type: 'system',
                content: `Trạng thái của nô lệ ${name} đã thay đổi.`,
                timestamp: Date.now(),
                turnNumber: turnForSystemMessages
            });
            updatedVectorMetadata = { entityId: slave.id, entityType: 'slave', text: formatPersonForEmbedding(slave) };
        }
        if (delta !== null) {
            affinityChange = { name: slave.name, delta };
        }
    }
    return { updatedKb: newKb, systemMessages, updatedVectorMetadata, affinityChange };
};

export const processPrisonerUpdate = async (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number,
    summaryQueue?: BatchSummaryRequestItem[]
): Promise<{ updatedKb: KnowledgeBase; systemMessages: GameMessage[]; updatedVectorMetadata?: VectorMetadata; affinityChange?: { name: string, delta: number } }> => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;
    let updatedVectorMetadata: VectorMetadata | undefined = undefined;
    let affinityChange: { name: string, delta: number } | undefined = undefined;

    if (!name) return { updatedKb: newKb, systemMessages };

    const prisoner = newKb.prisoners.find(p => p.name === name);
    if (prisoner) {
        const { updatedCount, affinityChange: delta, systemMessages: descUpdateMessages } = await processPersonUpdate(prisoner, tagParams, 'prisoner', turnForSystemMessages, summaryQueue);
        systemMessages.push(...descUpdateMessages);
        if (updatedCount > 0) {
             updatedVectorMetadata = { entityId: prisoner.id, entityType: 'prisoner', text: formatPersonForEmbedding(prisoner) };
        }
        if (delta !== null) {
            affinityChange = { name: prisoner.name, delta };
        }
    }
    return { updatedKb: newKb, systemMessages, updatedVectorMetadata, affinityChange };
};

export const processPrisonerAdd = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; newVectorMetadata?: VectorMetadata; } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    
    const name = tagParams.name;
    const description = tagParams.description;

    if (!name || !description) return { updatedKb: newKb, systemMessages };

    const newPrisoner: Prisoner = {
        id: `prisoner-${name.replace(/\s+/g, '-')}-${Date.now()}`,
        name,
        description,
        entityType: 'prisoner',
        gender: (tagParams.gender as any) || 'Không rõ',
        race: tagParams.race || 'Nhân Tộc',
        realm: tagParams.realm || 'Phàm Nhân',
        affinity: parseInt(tagParams.affinity, 10) || -50,
        willpower: parseInt(tagParams.willpower, 10) || 50,
        obedience: parseInt(tagParams.obedience, 10) || 10,
        resistance: parseInt(tagParams.resistance, 10) || 90,
        stats: {},
        skills: [],
        equippedItems: { mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null },
        lastInteractedTurn: turnForSystemMessages // NEW
    };

    if (newKb.worldConfig?.isCultivationEnabled && newPrisoner.realm) {
         const raceSystem = newKb.worldConfig.raceCultivationSystems.find(rs => rs.raceName === newPrisoner.race) || newKb.worldConfig.raceCultivationSystems[0];
         if (raceSystem) {
            const progression = raceSystem.realmSystem.split(' - ').map(s => s.trim());
            const baseStats = calculateRealmBaseStats(newPrisoner.realm, progression, newKb.currentRealmBaseStats);
            newPrisoner.stats = { ...baseStats, maxSinhLuc: baseStats.baseMaxSinhLuc, maxLinhLuc: baseStats.baseMaxLinhLuc, sucTanCong: baseStats.baseSucTanCong, sinhLuc: Math.floor(baseStats.baseMaxSinhLuc * 0.2), linhLuc: 0 };
         }
    }

    newKb.prisoners.push(newPrisoner);

    // FIX: Remove from discoveredNPCs if present to avoid duplicates in the world
    const existingNpcIndex = newKb.discoveredNPCs.findIndex(n => n.name === name);
    if (existingNpcIndex > -1) {
        const removedNpc = newKb.discoveredNPCs[existingNpcIndex];
        newKb.discoveredNPCs.splice(existingNpcIndex, 1);
        if (newKb.combatCompanionIds) {
            newKb.combatCompanionIds = newKb.combatCompanionIds.filter(id => id !== removedNpc.id);
        }
    }
    
    const newVectorMetadata = { entityId: newPrisoner.id, entityType: 'prisoner' as const, text: formatPersonForEmbedding(newPrisoner) };
    
    systemMessages.push({
        id: `prisoner-added-${newPrisoner.id}`,
        type: 'system',
        content: `Đã bắt giữ tù nhân mới: ${name}.`,
        timestamp: Date.now(),
        turnNumber: turnForSystemMessages
    });

    return { updatedKb: newKb, systemMessages, newVectorMetadata };
};

export const processWifeAdd = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; newVectorMetadata?: VectorMetadata; } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    
    const name = tagParams.name;
    const description = tagParams.description;

    if (!name || !description) return { updatedKb: newKb, systemMessages };

    const newWife: Wife = {
        id: `wife-${name.replace(/\s+/g, '-')}-${Date.now()}`,
        name,
        description,
        entityType: 'wife',
        gender: 'Nữ',
        race: tagParams.race || 'Nhân Tộc',
        realm: tagParams.realm || 'Phàm Nhân',
        affinity: parseInt(tagParams.affinity, 10) || 80,
        willpower: parseInt(tagParams.willpower, 10) || 50,
        obedience: parseInt(tagParams.obedience, 10) || 50,
        stats: {},
        skills: [],
        equippedItems: { mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null },
        lastInteractedTurn: turnForSystemMessages // NEW
    };
    
    if (newKb.worldConfig?.isCultivationEnabled && newWife.realm) {
         const raceSystem = newKb.worldConfig.raceCultivationSystems.find(rs => rs.raceName === newWife.race) || newKb.worldConfig.raceCultivationSystems[0];
         if (raceSystem) {
            const progression = raceSystem.realmSystem.split(' - ').map(s => s.trim());
            const baseStats = calculateRealmBaseStats(newWife.realm, progression, newKb.currentRealmBaseStats);
            newWife.stats = { ...baseStats, maxSinhLuc: baseStats.baseMaxSinhLuc, maxLinhLuc: baseStats.baseMaxLinhLuc, sucTanCong: baseStats.baseSucTanCong, sinhLuc: baseStats.baseMaxSinhLuc, linhLuc: baseStats.baseMaxLinhLuc };
         }
    }

    newKb.wives.push(newWife);

    // FIX: Remove from discoveredNPCs if present to avoid duplicates
    const existingNpcIndex = newKb.discoveredNPCs.findIndex(n => n.name === name);
    if (existingNpcIndex > -1) {
        const removedNpc = newKb.discoveredNPCs[existingNpcIndex];
        newKb.discoveredNPCs.splice(existingNpcIndex, 1);
        if (newKb.combatCompanionIds) {
            newKb.combatCompanionIds = newKb.combatCompanionIds.filter(id => id !== removedNpc.id);
        }
    }

    const newVectorMetadata = { entityId: newWife.id, entityType: 'wife' as const, text: formatPersonForEmbedding(newWife) };

    systemMessages.push({
        id: `wife-added-${newWife.id}`,
        type: 'system',
        content: `Đã thêm đạo lữ mới: ${name}.`,
        timestamp: Date.now(),
        turnNumber: turnForSystemMessages
    });

    return { updatedKb: newKb, systemMessages, newVectorMetadata };
};

export const processSlaveAdd = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; newVectorMetadata?: VectorMetadata; } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    
    const name = tagParams.name;
    const description = tagParams.description;

    if (!name || !description) return { updatedKb: newKb, systemMessages };

    const newSlave: Slave = {
        id: `slave-${name.replace(/\s+/g, '-')}-${Date.now()}`,
        name,
        description,
        entityType: 'slave',
        gender: (tagParams.gender as any) || 'Nữ',
        race: tagParams.race || 'Nhân Tộc',
        realm: tagParams.realm || 'Phàm Nhân',
        affinity: parseInt(tagParams.affinity, 10) || -20,
        willpower: parseInt(tagParams.willpower, 10) || 40,
        obedience: parseInt(tagParams.obedience, 10) || 60,
        stats: {},
        skills: [],
        equippedItems: { mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null },
        value: 1000, 
        lastInteractedTurn: turnForSystemMessages // NEW
    };

     if (newKb.worldConfig?.isCultivationEnabled && newSlave.realm) {
         const raceSystem = newKb.worldConfig.raceCultivationSystems.find(rs => rs.raceName === newSlave.race) || newKb.worldConfig.raceCultivationSystems[0];
         if (raceSystem) {
            const progression = raceSystem.realmSystem.split(' - ').map(s => s.trim());
            const baseStats = calculateRealmBaseStats(newSlave.realm, progression, newKb.currentRealmBaseStats);
            newSlave.stats = { ...baseStats, maxSinhLuc: baseStats.baseMaxSinhLuc, maxLinhLuc: baseStats.baseMaxLinhLuc, sucTanCong: baseStats.baseSucTanCong, sinhLuc: baseStats.baseMaxSinhLuc, linhLuc: baseStats.baseMaxLinhLuc };
         }
    }

    newKb.slaves.push(newSlave);

    // FIX: Remove from discoveredNPCs if present to avoid duplicates
    const existingNpcIndex = newKb.discoveredNPCs.findIndex(n => n.name === name);
    if (existingNpcIndex > -1) {
        const removedNpc = newKb.discoveredNPCs[existingNpcIndex];
        newKb.discoveredNPCs.splice(existingNpcIndex, 1);
        if (newKb.combatCompanionIds) {
            newKb.combatCompanionIds = newKb.combatCompanionIds.filter(id => id !== removedNpc.id);
        }
    }

    const newVectorMetadata = { entityId: newSlave.id, entityType: 'slave' as const, text: formatPersonForEmbedding(newSlave) };

    systemMessages.push({
        id: `slave-added-${newSlave.id}`,
        type: 'system',
        content: `Đã thêm nô lệ mới: ${name}.`,
        timestamp: Date.now(),
        turnNumber: turnForSystemMessages
    });

    return { updatedKb: newKb, systemMessages, newVectorMetadata };
};

export const processWifeRemove = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;

    if (name) {
        newKb.wives = newKb.wives.filter(w => w.name !== name);
        systemMessages.push({
            id: `wife-removed-${Date.now()}`,
            type: 'system',
            content: `Đạo lữ ${name} đã rời đi hoặc biến mất.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }
    return { updatedKb: newKb, systemMessages };
};

export const processSlaveRemove = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;

    if (name) {
        newKb.slaves = newKb.slaves.filter(s => s.name !== name);
        systemMessages.push({
            id: `slave-removed-${Date.now()}`,
            type: 'system',
            content: `Nô lệ ${name} đã bị xóa sổ hoặc giải thoát.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }
    return { updatedKb: newKb, systemMessages };
};

export const processPrisonerRemove = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;

    if (name) {
        newKb.prisoners = newKb.prisoners.filter(p => p.name !== name);
        systemMessages.push({
            id: `prisoner-removed-${Date.now()}`,
            type: 'system',
            content: `Tù nhân ${name} đã không còn bị giam giữ.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }
    return { updatedKb: newKb, systemMessages };
};
