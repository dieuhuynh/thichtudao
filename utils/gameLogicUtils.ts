
import { KnowledgeBase, VectorStore, VectorMetadata, GameLocation, YeuThu, PlayerStats, NPC, Wife, Slave, Prisoner, Master } from '../types';
import { generateEmbeddings } from '../services/embeddingService';
import { formatPersonForEmbedding, formatItemForEmbedding, formatSkillForEmbedding, formatQuestForEmbedding, formatLocationForEmbedding, formatFactionForEmbedding, formatLoreForEmbedding, formatYeuThuForEmbedding } from './ragUtils';
import { normalizeStringForComparison } from './questUtils';
import * as GameTemplates from '../templates';

// Re-export specific utils
export * from './questUtils';
export * from './statsCalculationUtils'; // This exports calculateWorldRealmBase
export * from './tagProcessingUtils';
export * from './turnHistoryUtils'; 
export * from './paginationUtils';
export * from './parseTagValue'; 
export * from './vectorStore';
export * from './ragUtils'; 
export * from './yeuThuUtils'; 

// NPC, YeuThu, and World Info Tag Processors
export * from './tagProcessors/npcTagProcessor';
export * from './tagProcessors/yeuThuTagProcessor';
export * from './tagProcessors/locationTagProcessor';
export * from './tagProcessors/factionTagProcessor';
export * from './tagProcessors/worldLoreTagProcessor';
export * from './tagProcessors/dungeonTagProcessor';
export * from './tagProcessors/memoryTagProcessor';
export * from './tagProcessors/fugitiveTagProcessor';

// Other Tag Processors
export * from './tagProcessors/statusEffectTagProcessor'; 
export * from './tagProcessors/professionTagProcessor';
export * from './npcProgressionUtils';
export * from './tagProcessors/auctionTagProcessor';
export * from './tagProcessors/timeTagProcessor';
export * from './locationEvents';
export * from './tagProcessors/slaveTagProcessor';
export * from './avatarUtils';
export * from './tagProcessors/mainQuestTagProcessor';
export * from './tagProcessors/milestoneTagProcessor';
export * from './tagProcessors/relationshipTagProcessor';


// Explicitly re-export to ensure availability and avoid tree-shaking issues
export { addTurnHistoryEntryRaw, reconstructSnapshotsForExport } from './turnHistoryUtils';
export { performTagProcessing } from './tagProcessingUtils';
export { processRemoveBinhCanhEffect } from './tagProcessors/statsTagProcessor';
export { checkFollowerStatus } from './npcProgressionUtils';
export { calculateWorldRealmBase } from './statsCalculationUtils'; // Explicit export

// NEW: Heuristics-Based Combat Detection
const COMBAT_KEYWORDS = [
    'tấn công', 'lao đến', 'vung', 'chém', 'đâm', 'ra tay', 'đánh', 'giết', 
    'thủ tiêu', 'sát khí', 'lao tới', 'xông lên', 'thủ thế', 'rút vũ khí', 'gầm lên'
];

/**
 * Scans the narration for attack keywords and identifies mentioned hostile entities.
 * This is a fallback mechanism for when the AI describes an attack but forgets the [BEGIN_COMBAT] tag.
 * @param narration The AI's narrative text.
 * @param kb The current KnowledgeBase.
 * @returns An array of IDs of hostile entities mentioned in the narration, or an empty array if no implicit combat is detected.
 */
export const detectImplicitCombat = (narration: string, kb: KnowledgeBase): string[] => {
    const normalizedNarration = narration.toLowerCase();

    // 1. Check if any combat keyword is present
    const hasCombatKeyword = COMBAT_KEYWORDS.some(keyword => normalizedNarration.includes(keyword));
    if (!hasCombatKeyword) {
        return [];
    }

    // 2. Find hostile entities in the current location
    const hostileEntitiesInLocation: (NPC | YeuThu)[] = [
        ...kb.discoveredNPCs.filter(npc => npc.locationId === kb.currentLocationId && npc.affinity < -20),
        ...kb.discoveredYeuThu.filter(yt => yt.locationId === kb.currentLocationId && yt.isHostile)
    ];

    if (hostileEntitiesInLocation.length === 0) {
        return [];
    }

    // 3. Check if any of these hostile entities are mentioned in the narration
    const mentionedHostileIds = hostileEntitiesInLocation
        .filter(entity => normalizedNarration.includes(entity.name.toLowerCase()))
        .map(entity => entity.id);

    if (mentionedHostileIds.length > 0) {
        console.log(`[Implicit Combat Detection] Detected attack keywords and mentioned hostile entities: ${mentionedHostileIds.join(', ')}`);
    }

    return mentionedHostileIds;
};


/**
 * Helper function to chunk and vectorize entity history.
 * This creates separate "Archive" vectors for older history items.
 */
const processEntityHistoryVectors = (
    person: NPC | Wife | Slave | Prisoner | Master,
    metadataList: VectorMetadata[],
    textsToEmbed: string[]
) => {
    if (person.history && person.history.length > 0) {
        const CHUNK_SIZE = 5;
        for (let i = 0; i < person.history.length; i += CHUNK_SIZE) {
            const chunk = person.history.slice(i, i + CHUNK_SIZE);
            const historyText = `Hồ sơ sự kiện quá khứ của ${person.name} (Phần ${Math.floor(i/CHUNK_SIZE) + 1}): ${chunk.join(" | ")}`;
            
            const entityType = 'entityType' in person ? (person as Wife | Slave | Prisoner).entityType : ('mood' in person ? 'master' : 'npc');
            
            metadataList.push({ 
                entityId: person.id, 
                entityType: entityType as any, 
                text: historyText 
            });
            textsToEmbed.push(historyText);
        }
    }
};

export const vectorizeKnowledgeBase = async (kb: KnowledgeBase): Promise<VectorStore> => {
    const metadataList: VectorMetadata[] = [];
    const textsToEmbed: string[] = [];

    // 1. NPCs
    kb.discoveredNPCs.forEach(npc => {
        const text = formatPersonForEmbedding(npc);
        metadataList.push({ entityId: npc.id, entityType: 'npc', text });
        textsToEmbed.push(text);
        processEntityHistoryVectors(npc, metadataList, textsToEmbed);
    });
    
    // 2. Wives
    kb.wives.forEach(wife => {
        const text = formatPersonForEmbedding(wife);
        metadataList.push({ entityId: wife.id, entityType: 'wife', text });
        textsToEmbed.push(text);
        processEntityHistoryVectors(wife, metadataList, textsToEmbed);
    });
    
    // 3. Slaves
    kb.slaves.forEach(slave => {
        const text = formatPersonForEmbedding(slave);
        metadataList.push({ entityId: slave.id, entityType: 'slave', text });
        textsToEmbed.push(text);
        processEntityHistoryVectors(slave, metadataList, textsToEmbed);
    });

    // 4. Prisoners
    kb.prisoners.forEach(prisoner => {
        const text = formatPersonForEmbedding(prisoner);
        metadataList.push({ entityId: prisoner.id, entityType: 'prisoner', text });
        textsToEmbed.push(text);
        processEntityHistoryVectors(prisoner, metadataList, textsToEmbed);
    });

    // 5. Master
    if (kb.master) {
        const text = formatPersonForEmbedding(kb.master);
        metadataList.push({ entityId: kb.master.id, entityType: 'master', text });
        textsToEmbed.push(text);
        processEntityHistoryVectors(kb.master, metadataList, textsToEmbed);
    }

    // 6. Locations
    kb.discoveredLocations.forEach(loc => {
        const text = formatLocationForEmbedding(loc);
        metadataList.push({ entityId: loc.id, entityType: 'location', text });
        textsToEmbed.push(text);
    });

    // 7. Lore
    kb.worldLore.forEach(lore => {
        const text = formatLoreForEmbedding(lore);
        metadataList.push({ entityId: lore.id, entityType: 'lore', text });
        textsToEmbed.push(text);
    });

    // 8. Factions
    kb.discoveredFactions.forEach(faction => {
        const text = formatFactionForEmbedding(faction);
        metadataList.push({ entityId: faction.id, entityType: 'faction', text });
        textsToEmbed.push(text);
    });
    
    // 9. Important Items (High Rarity)
    kb.inventory.filter(i => i.rarity === 'Cực Phẩm' || i.rarity === 'Thần Thoại' || i.rarity === 'Chí Tôn').forEach(item => {
        const text = formatItemForEmbedding(item);
        metadataList.push({ entityId: item.id, entityType: 'item', text });
        textsToEmbed.push(text);
    });

    // 10. Skills
    kb.playerSkills.forEach(skill => {
        const text = formatSkillForEmbedding(skill);
        metadataList.push({ entityId: skill.id, entityType: 'skill', text });
        textsToEmbed.push(text);
    });

    // 11. Quests
    kb.allQuests.filter(q => q.status === 'active').forEach(quest => {
        const text = formatQuestForEmbedding(quest);
        metadataList.push({ entityId: quest.id, entityType: 'quest', text });
        textsToEmbed.push(text);
    });
    
    // 12. YeuThu
    kb.discoveredYeuThu.forEach(yt => {
        const text = formatYeuThuForEmbedding(yt);
        metadataList.push({ entityId: yt.id, entityType: 'yeuThu', text });
        textsToEmbed.push(text);
    });

    if (textsToEmbed.length === 0) {
        return { vectors: [], metadata: [] };
    }

    // Generate embeddings in batches if necessary (Gemini API has limits)
    const BATCH_SIZE = 50; // Conservative batch size
    const vectors: number[][] = [];
    
    for (let i = 0; i < textsToEmbed.length; i += BATCH_SIZE) {
        const batch = textsToEmbed.slice(i, i + BATCH_SIZE);
        try {
             const batchVectors = await generateEmbeddings(batch);
             vectors.push(...batchVectors);
        } catch (e) {
            console.error(`Failed to embed batch ${i/BATCH_SIZE}:`, e);
            // Push empty vectors or handle error gracefully to keep indices aligned
            // For now, filling with empty arrays to maintain alignment, though they won't be useful
            for(let j=0; j<batch.length; j++) vectors.push([]); 
        }
    }

    return {
        vectors,
        metadata: metadataList
    };
};

export const extractEntityContextsFromString = (text: string, kb: KnowledgeBase): string[] => {
    const contexts: string[] = [];
    const normalizedText = normalizeStringForComparison(text);
    
    const checkAndAdd = (name: string, contextGenerator: () => string) => {
        if (normalizedText.includes(normalizeStringForComparison(name))) {
            contexts.push(contextGenerator());
        }
    };

    kb.discoveredNPCs.forEach(npc => checkAndAdd(npc.name, () => formatPersonForEmbedding(npc)));
    kb.wives.forEach(wife => checkAndAdd(wife.name, () => formatPersonForEmbedding(wife)));
    kb.slaves.forEach(slave => checkAndAdd(slave.name, () => formatPersonForEmbedding(slave)));
    kb.prisoners.forEach(prisoner => checkAndAdd(prisoner.name, () => formatPersonForEmbedding(prisoner)));
    if (kb.master) checkAndAdd(kb.master.name, () => formatPersonForEmbedding(kb.master!));
    
    kb.discoveredLocations.forEach(loc => checkAndAdd(loc.name, () => formatLocationForEmbedding(loc)));
    kb.worldLore.forEach(lore => checkAndAdd(lore.title, () => formatLoreForEmbedding(lore)));
    kb.discoveredFactions.forEach(faction => checkAndAdd(faction.name, () => formatFactionForEmbedding(faction)));
    kb.discoveredYeuThu.forEach(yt => checkAndAdd(yt.name, () => formatYeuThuForEmbedding(yt)));

    // Only check for high-value items or specific quest items to reduce noise
    kb.inventory.filter(i => i.rarity !== 'Phổ Thông').forEach(item => checkAndAdd(item.name, () => formatItemForEmbedding(item)));
    
    kb.playerSkills.forEach(skill => checkAndAdd(skill.name, () => formatSkillForEmbedding(skill)));

    return contexts;
};
