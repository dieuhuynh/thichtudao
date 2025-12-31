// FIX: Add React import to resolve namespace errors.
import React from 'react';
import { KnowledgeBase, GameMessage, VectorMetadata, BatchSummaryRequestItem } from './../types';
import { parseTagValue } from './parseTagValue'; 
import { processPlayerStatsInit, processStatsUpdate, processRemoveBinhCanhEffect, processBecomeSpecialStatus, processPlayerSpecialStatusUpdate, processBecomeFree } from './tagProcessors/statsTagProcessor';
import { processItemAcquired, processItemConsumed, processItemUpdate, processShopItem } from './tagProcessors/itemTagProcessor';
import { processSkillLearned, processSkillUpdate } from './tagProcessors/skillTagProcessor';
import { 
    processQuestAssigned, 
    processQuestUpdated, 
    processQuestCompleted, 
    processQuestFailed,   
    processObjectiveUpdate 
} from './tagProcessors/questTagProcessor';
import { 
    processNpc, 
    processNpcUpdate, 
    processNpcRemove 
} from './tagProcessors/npcTagProcessor';
import { 
    processYeuThu, 
    processYeuThuAppear,
    processYeuThuRemove 
} from './tagProcessors/yeuThuTagProcessor';
import { 
    processMainLocation, 
    processSubLocation, 
    processLocationUpdate, 
    processLocationChange 
} from './tagProcessors/locationTagProcessor';
import { 
    processFactionDiscovered, 
    processFactionUpdate, 
    processFactionRemove 
} from './tagProcessors/factionTagProcessor';
import { 
    processWorldLoreAdd, 
    processWorldLoreUpdate 
} from './tagProcessors/worldLoreTagProcessor';
import { processSetCombatStatus, processBeginCombat } from './tagProcessors/combatTagProcessor';
import { 
    processCompanionAdd, 
    processCompanionLeave, 
    processCompanionStatsUpdate 
} from './tagProcessors/companionTagProcessor';
import { processMessage, processRealmList } from './tagProcessors/systemInfoTagProcessor';
import { processStatusEffectApply, processStatusEffectRemove } from './tagProcessors/statusEffectTagProcessor';
import { processProfessionLearned } from './tagProcessors/professionTagProcessor';
import { processAuctionItem, processNpcBid, processAuctionNpc } from './tagProcessors/auctionTagProcessor';
import { processChangeTime } from './tagProcessors/timeTagProcessor';
import { processPrisonerAdd, processWifeAdd, processSlaveAdd, processWifeUpdate, processSlaveUpdate, processPrisonerUpdate, processWifeRemove, processSlaveRemove, processPrisonerRemove } from './tagProcessors/companionAndPrisonerTagProcessor';
import { processMasterUpdate } from './tagProcessors/masterTagProcessor';
import { processSlaveForSale, processAuctionSlave, processPrisonerForSale } from './tagProcessors/slaveTagProcessor';
import { generateEmbeddings } from './../services/embeddingService';
import { processBeginDungeonCrawl, processProgressDungeonStage, processEndDungeonCrawl } from './tagProcessors/dungeonTagProcessor';
import { processBecomeFugitive } from './tagProcessors/fugitiveTagProcessor';
import { processCoreMemoryAdd } from './tagProcessors/memoryTagProcessor';
import { processMainQuestSetup, processProgressMainQuest } from './tagProcessors/mainQuestTagProcessor';
import { processUnlockMilestone } from './tagProcessors/milestoneTagProcessor';
import { processRelationshipUpdate } from './tagProcessors/relationshipTagProcessor';
import { generateBatchDescriptionSummaries } from '../services/geminiService';


export { parseTagValue }; 

const addOrUpdateVectorMetadata = (
    metadataQueue: VectorMetadata[],
    newMetadata: VectorMetadata
) => {
    const existingIndex = metadataQueue.findIndex(m => m.entityId === newMetadata.entityId);
    if (existingIndex > -1) {
        metadataQueue[existingIndex] = newMetadata;
    } else {
        metadataQueue.push(newMetadata);
    }
};

export const performTagProcessing = async (
    currentKb: KnowledgeBase, 
    tagBatch: string[], 
    turnForSystemMessages: number,
    setKnowledgeBaseDirectly: React.Dispatch<React.SetStateAction<KnowledgeBase>>, 
    logNpcAvatarPromptCallback?: (prompt: string) => void 
): Promise<{ 
    newKb: KnowledgeBase;
    turnIncrementedByTag: boolean;
    systemMessagesFromTags: GameMessage[];
    realmChangedByTag: boolean;
    appliedBinhCanhViaTag: boolean;
    removedBinhCanhViaTag: boolean;
    affinityChanges: { name: string, delta: number }[];
}> => {
    let workingKb: KnowledgeBase = JSON.parse(JSON.stringify(currentKb));
    let turnIncrementedByAnyTag = false;
    const allSystemMessages: GameMessage[] = [];
    let realmChangedByAnyTag = false;
    let removedBinhCanhByAnyTag = false;
    const metadataToVectorize: VectorMetadata[] = [];
    const affinityChanges: { name: string, delta: number }[] = [];
    const summaryQueue: BatchSummaryRequestItem[] = [];

    // Count YEUTHU_APPEAR tags before processing to provide context for group encounters
    const yeuThuAppearCount = tagBatch.filter(tag => tag.trim().toUpperCase().startsWith('[YEUTHU_APPEAR')).length;

    for (const originalTag of tagBatch) { 
        const mainMatch = originalTag.match(/\[(.*?)(?::\s*(.*))?\]$/s);
        if (!mainMatch || !mainMatch[1]) {
             console.warn(`Malformed tag structure: ${originalTag}`);
             continue; 
        }
        const tagName = mainMatch[1].trim().toUpperCase();
        const rawTagParameterString = mainMatch[2] ? mainMatch[2].trim() : '';
        
        let tempCleanedParams = rawTagParameterString.replace(/\\\\"/g, '\\"').replace(/\\\\'/g, "\\'"); 
        tempCleanedParams = tempCleanedParams.replace(/\\"/g, '"').replace(/\\'/g, "'"); 
        const cleanedTagParameterString = tempCleanedParams;
        
        let tagParams: Record<string, string> = {};
         if (cleanedTagParameterString) {
            if (tagName === 'MESSAGE' && !cleanedTagParameterString.includes('=')) {
                tagParams = { message: cleanedTagParameterString.replace(/^"|"$/g, '') };
            } else {
                tagParams = parseTagValue(cleanedTagParameterString);
            }
        }

        try {
            switch (tagName) {
                case 'BECOME_FUGITIVE': {
                    const { updatedKb, systemMessages } = processBecomeFugitive(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'RELATIONSHIP_UPDATE': {
                    const { updatedKb, systemMessages, updatedVectorMetadata } = processRelationshipUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    break;
                }
                case 'UNLOCK_MILESTONE': {
                    const { updatedKb, systemMessages } = processUnlockMilestone(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'MAIN_QUEST_SETUP': {
                    const { updatedKb, systemMessages } = processMainQuestSetup(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'PROGRESS_MAIN_QUEST': {
                    const { updatedKb, systemMessages } = processProgressMainQuest(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'CORE_MEMORY_ADD': {
                    const { updatedKb, systemMessages } = processCoreMemoryAdd(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'BEGIN_DUNGEON_CRAWL': {
                    const { updatedKb, systemMessages } = processBeginDungeonCrawl(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'PROGRESS_DUNGEON_STAGE': {
                    const { updatedKb, systemMessages } = processProgressDungeonStage(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'END_DUNGEON_CRAWL': {
                    const { updatedKb, systemMessages } = processEndDungeonCrawl(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                 case 'ITEM_UPDATE': {
                    const { updatedKb, systemMessages, updatedVectorMetadata } = processItemUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    break;
                }
                case 'SKILL_UPDATE': { 
                    const { updatedKb, systemMessages, updatedVectorMetadata } = processSkillUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    break;
                }
                 case 'NPC_UPDATE': {
                    const result = await processNpcUpdate(workingKb, tagParams, turnForSystemMessages, setKnowledgeBaseDirectly, logNpcAvatarPromptCallback, summaryQueue);
                    workingKb = result.updatedKb;
                    allSystemMessages.push(...result.systemMessages);
                    if (result.updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, result.updatedVectorMetadata);
                    if (result.affinityChange) affinityChanges.push(result.affinityChange);
                    break;
                }
                case 'WIFE_UPDATE': {
                    const { updatedKb, systemMessages, updatedVectorMetadata, affinityChange } = await processWifeUpdate(workingKb, tagParams, turnForSystemMessages, summaryQueue);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    if (affinityChange) affinityChanges.push(affinityChange);
                    break;
                }
                case 'SLAVE_UPDATE': {
                    const { updatedKb, systemMessages, updatedVectorMetadata, affinityChange } = await processSlaveUpdate(workingKb, tagParams, turnForSystemMessages, summaryQueue);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    if (affinityChange) affinityChanges.push(affinityChange);
                    break;
                }
                case 'PRISONER_UPDATE': {
                    const { updatedKb, systemMessages, updatedVectorMetadata, affinityChange } = await processPrisonerUpdate(workingKb, tagParams, turnForSystemMessages, summaryQueue);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    if (affinityChange) affinityChanges.push(affinityChange);
                    break;
                }
                case 'LOCATION_UPDATE': { 
                    const { updatedKb, systemMessages, updatedVectorMetadata } = processLocationUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    break;
                }
                case 'WORLD_LORE_UPDATE': { 
                    const { updatedKb, systemMessages, updatedVectorMetadata } = processWorldLoreUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    break;
                }
                case 'FACTION_UPDATE': { 
                    const { updatedKb, systemMessages, updatedVectorMetadata } = processFactionUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    break;
                }
                case 'SLAVE_FOR_SALE': {
                    const { updatedKb, systemMessages } = processSlaveForSale(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'PRISONER_FOR_SALE': {
                    const { updatedKb, systemMessages } = processPrisonerForSale(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'AUCTION_SLAVE': {
                    const { updatedKb, systemMessages } = processAuctionSlave(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'MASTER_UPDATE': {
                    const { updatedKb, systemMessages, updatedVectorMetadata, affinityChange } = await processMasterUpdate(workingKb, tagParams, turnForSystemMessages, summaryQueue);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (updatedVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, updatedVectorMetadata);
                    if (affinityChange) affinityChanges.push(affinityChange);
                    break;
                }
                case 'CHANGE_TIME': {
                    const { updatedKb, systemMessages } = processChangeTime(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'PLAYER_STATS_INIT': {
                    const { updatedKb, systemMessages, realmChanged, turnIncremented } = processPlayerStatsInit(workingKb, tagParams);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (realmChanged) realmChangedByAnyTag = true;
                    if (turnIncremented) turnIncrementedByAnyTag = true;
                    break;
                }
                case 'STATS_UPDATE': {
                    const { updatedKb, systemMessages, realmChanged, turnIncremented, removedBinhCanh } = processStatsUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (realmChanged) realmChangedByAnyTag = true;
                    if (turnIncremented) turnIncrementedByAnyTag = true;
                    if (removedBinhCanh) removedBinhCanhByAnyTag = true;
                    break;
                }
                case 'BECOMEPRISONER':
                case 'BECOMESLAVE': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processBecomeSpecialStatus(workingKb, tagParams, tagName as 'BECOMEPRISONER' | 'BECOMESLAVE', turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'PLAYER_SPECIAL_STATUS_UPDATE': {
                    const { updatedKb, systemMessages } = processPlayerSpecialStatusUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'BECOMEFREE': {
                    const { updatedKb, systemMessages } = processBecomeFree(workingKb, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'ITEM_ACQUIRED': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processItemAcquired(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'SHOP_ITEM': {
                    const { updatedKb, systemMessages } = processShopItem(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'ITEM_CONSUMED': {
                    const { updatedKb, systemMessages } = processItemConsumed(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'SKILL_LEARNED': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processSkillLearned(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'PROFESSION_LEARNED': {
                    const { updatedKb, systemMessages } = processProfessionLearned(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'QUEST_ASSIGNED': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processQuestAssigned(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'QUEST_UPDATED': {
                    const { updatedKb, systemMessages } = processQuestUpdated(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'QUEST_COMPLETED': {
                    const { updatedKb, systemMessages } = processQuestCompleted(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'QUEST_FAILED': {
                    const { updatedKb, systemMessages } = processQuestFailed(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'OBJECTIVE_UPDATE': {
                    const { updatedKb, systemMessages } = processObjectiveUpdate(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'NPC': { 
                    const result = await processNpc(workingKb, tagParams, turnForSystemMessages, setKnowledgeBaseDirectly, logNpcAvatarPromptCallback); 
                    workingKb = result.updatedKb;
                    allSystemMessages.push(...result.systemMessages);
                    if (result.newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, result.newVectorMetadata);
                    break;
                }
                case 'YEUTHU': {
                    const result = await processYeuThu(workingKb, tagParams, turnForSystemMessages, setKnowledgeBaseDirectly, logNpcAvatarPromptCallback); 
                    workingKb = result.updatedKb;
                    allSystemMessages.push(...result.systemMessages);
                    if (result.newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, result.newVectorMetadata);
                    break;
                }
                case 'YEUTHU_APPEAR': {
                    const result = await processYeuThuAppear(workingKb, tagParams, turnForSystemMessages, setKnowledgeBaseDirectly, logNpcAvatarPromptCallback, { groupSize: yeuThuAppearCount });
                    workingKb = result.updatedKb;
                    allSystemMessages.push(...result.systemMessages);
                    if (result.newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, result.newVectorMetadata);
                    break;
                }
                case 'MAINLOCATION': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processMainLocation(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'SUBLOCATION': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processSubLocation(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'LOCATION_CHANGE': {
                    const { updatedKb, systemMessages } = await processLocationChange(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'WORLD_LORE_ADD': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processWorldLoreAdd(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'FACTION_DISCOVERED': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processFactionDiscovered(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                 case 'FACTION_REMOVE': { 
                    const { updatedKb, systemMessages } = processFactionRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'NPC_REMOVE': {
                    const { updatedKb, systemMessages } = processNpcRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'YEUTHU_REMOVE': {
                    const { updatedKb, systemMessages } = processYeuThuRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'SET_COMBAT_STATUS': {
                    const { updatedKb } = processSetCombatStatus(workingKb, tagParams);
                    workingKb = updatedKb;
                    break;
                }
                case 'BEGIN_COMBAT': {
                    const { updatedKb, systemMessages } = processBeginCombat(workingKb, tagParams);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'COMPANION_JOIN':
                case 'COMPANION_ADD': {
                    const { updatedKb, systemMessages } = processCompanionAdd(workingKb, tagParams);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'COMPANION_LEAVE': {
                    const { updatedKb, systemMessages } = processCompanionLeave(workingKb, tagParams);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'COMPANION_STATS_UPDATE': {
                    const { updatedKb, systemMessages } = processCompanionStatsUpdate(workingKb, tagParams);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                 case 'PRISONER_ADD': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processPrisonerAdd(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'WIFE_ADD': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processWifeAdd(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'SLAVE_ADD': {
                    const { updatedKb, systemMessages, newVectorMetadata } = processSlaveAdd(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (newVectorMetadata) addOrUpdateVectorMetadata(metadataToVectorize, newVectorMetadata);
                    break;
                }
                case 'WIFE_REMOVE': {
                    const { updatedKb, systemMessages } = processWifeRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'SLAVE_REMOVE': {
                    const { updatedKb, systemMessages } = processSlaveRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'PRISONER_REMOVE': {
                    const { updatedKb, systemMessages } = processPrisonerRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'MESSAGE': {
                    const msg = processMessage(tagParams, turnForSystemMessages);
                    if (msg) allSystemMessages.push(msg);
                    break;
                }
                 case 'REALM_LIST': {
                    const { updatedKb } = processRealmList(workingKb, tagParams);
                    workingKb = updatedKb;
                    break;
                }
                case 'REMOVE_BINH_CANH_EFFECT': {
                    const { updatedKb, systemMessages, removedBinhCanh } = processRemoveBinhCanhEffect(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    if (removedBinhCanh) removedBinhCanhByAnyTag = true;
                    break;
                }
                case 'STATUS_EFFECT_APPLY': {
                    const { updatedKb, systemMessages } = processStatusEffectApply(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'STATUS_EFFECT_REMOVE': {
                    const { updatedKb, systemMessages } = processStatusEffectRemove(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'AUCTION_ITEM': {
                    const { updatedKb, systemMessages } = processAuctionItem(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                 case 'AUCTION_NPC': {
                    const { updatedKb, systemMessages } = processAuctionNpc(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                case 'NPC_BID': {
                    const { updatedKb, systemMessages } = processNpcBid(workingKb, tagParams, turnForSystemMessages);
                    workingKb = updatedKb;
                    allSystemMessages.push(...systemMessages);
                    break;
                }
                default:
                    if (!tagName.startsWith("GENERATED_") && tagName !== "CHOICE") {
                         // Ignored
                    }
            }
        } catch (error) {
             console.error(`Error processing tag "${tagName}":`, error, "Original tag:", originalTag, "Params:", tagParams);
        }
    } 

    // --- BATCH PROCESSING: THE SECRETARY ---
    if (summaryQueue.length > 0) {
        try {
            // Call the Secretary AI to summarize all changes in one go
            const summaries = await generateBatchDescriptionSummaries(summaryQueue);

            // Distribute summaries back to entities
            summaries.forEach(item => {
                let targetEntity: any = undefined;
                
                // Search in appropriate list based on type (for optimization) or just search all
                if (workingKb.master && workingKb.master.id === item.id) {
                    targetEntity = workingKb.master;
                } else {
                     targetEntity = [
                         ...workingKb.discoveredNPCs,
                         ...workingKb.wives,
                         ...workingKb.slaves,
                         ...workingKb.prisoners
                     ].find(e => e.id === item.id);
                }

                if (targetEntity) {
                    if (!targetEntity.history) targetEntity.history = [];
                    targetEntity.history.push(`[Lượt ${turnForSystemMessages}] ${item.summary}`);
                }
            });

        } catch (batchError) {
            console.error("Batch summary failed:", batchError);
            // Fail-safe: Append generic update message or raw diff if AI fails
            summaryQueue.forEach(req => {
                let targetEntity: any = undefined;
                 if (workingKb.master && workingKb.master.id === req.id) {
                    targetEntity = workingKb.master;
                } else {
                    targetEntity = [
                         ...workingKb.discoveredNPCs,
                         ...workingKb.wives,
                         ...workingKb.slaves,
                         ...workingKb.prisoners
                     ].find(e => e.id === req.id);
                }

                if (targetEntity) {
                     if (!targetEntity.history) targetEntity.history = [];
                     // Simple fallback logic
                     const delta = req.newDesc.length > req.oldDesc.length 
                        ? req.newDesc.substring(req.oldDesc.length).trim() 
                        : "Thông tin đã được cập nhật.";
                     targetEntity.history.push(`[Lượt ${turnForSystemMessages}] (Cập nhật tự động) ${delta.substring(0, 50)}...`);
                }
            });
        }
    }


    if (metadataToVectorize.length > 0) {
        try {
            console.log(`[RAG Update] Bắt đầu vector hóa ${metadataToVectorize.length} thực thể...`);
            const textChunks = metadataToVectorize.map(m => m.text);
            const newVectors = await generateEmbeddings(textChunks);
            
            if (!workingKb.ragVectorStore) {
                workingKb.ragVectorStore = { vectors: [], metadata: [] };
            }

            metadataToVectorize.forEach((metadata, index) => {
                const newVector = newVectors[index];
                if (!newVector) return;

                const existingIndex = workingKb.ragVectorStore!.metadata.findIndex(m => m.entityId === metadata.entityId);
                if (existingIndex > -1) {
                    workingKb.ragVectorStore!.vectors[existingIndex] = newVector;
                    workingKb.ragVectorStore!.metadata[existingIndex] = metadata;
                } else {
                    workingKb.ragVectorStore!.vectors.push(newVector);
                    workingKb.ragVectorStore!.metadata.push(metadata);
                }
            });
            
            console.log(`[RAG Update] Vector hóa hoàn tất.`);
        } catch (embeddingError) {
            console.error("Failed to update RAG VectorStore during tag processing:", embeddingError);
        }
    }

    return { 
        newKb: workingKb, 
        turnIncrementedByTag: turnIncrementedByAnyTag, 
        systemMessagesFromTags: allSystemMessages, 
        realmChangedByTag: realmChangedByAnyTag, 
        appliedBinhCanhViaTag: false, 
        removedBinhCanhViaTag: removedBinhCanhByAnyTag,
        affinityChanges
    };
};