// FIX: Add React import to resolve namespace errors.
import React, { useCallback, useState } from 'react';
// FIX: Add GameLocation to imports for the new handleTravelToLocation function
// FIX: Add Combatant to import from types.ts and remove the incorrect import from CombatScreen.
// FIX: Added UIState and StartingSkill to imports
import { KnowledgeBase, GameMessage, WorldSettings, PlayerActionInputType, ResponseLength, GameScreen, RealmBaseStatDefinition, TurnHistoryEntry, AuctionState, Item as ItemType, AuctionCommentaryEntry, FindLocationParams, Prisoner, Wife, Slave, CombatEndPayload, AuctionSlave, NPC, CombatDispositionMap, GameLocation, Skill, WorldLoreEntry, YeuThu, PlayerStats, AuctionItem, Combatant, OfflineCombatSkill, UIState, AiChoice, StartingSkill, PlayerSpecialStatus } from '../types';
// FIX: Add generateTravelEvent to imports
// FIX: Add generateMemoryFromNarration to imports
// FIX: Add judgeChallengeConsequences to imports
import { countTokens, getApiSettings as getGeminiApiSettings, handleCompanionInteraction, handlePrisonerInteraction, summarizeCompanionInteraction, summarizePrisonerInteraction, generateNonCombatDefeatConsequence, generateSlaveAuctionData, runSlaveAuctionTurn, runSlaveAuctioneerCall, generateVictoryConsequence, summarizeCombat, generateDefeatConsequence, generateCraftedItemViaAI, findLocationWithAI, generateNextTurn, generateTravelEvent, generateMemoryFromNarration, judgeChallengeConsequences } from '../services/geminiService';
import { useSetupActions } from './actions/useSetupActions';
import { useAuctionActions, useSlaveAuctionActions } from './actions/useAuctionActions';
// FIX: Corrected the import path for useMainGameLoop.
import { useMainGameLoop } from './actions/useMainGameLoop';
import { useCultivationActions } from './actions/useCultivationActions';
// FIX: Import calculatePrisonerValue to resolve usage error.
// FIX: Add processCoreMemoryAdd to imports
// FIX: Import performTagProcessing
import { performTagProcessing, addTurnHistoryEntryRaw, calculatePrisonerValue, calculateSlaveValue, calculateRealmBaseStats, calculateEffectiveStats, processCoreMemoryAdd } from '../utils/gameLogicUtils';
// FIX: Corrected typo in SUB_REALM_NAMES import
import { VIETNAMESE, INITIAL_KNOWLEDGE_BASE, DEFAULT_WORLD_SETTINGS, DEFAULT_PLAYER_STATS, SUB_REALM_NAMES, DEFAULT_TIERED_STATS } from '../constants'; // Import DEFAULT_PLAYER_STATS and SUB_REALM_NAMES
import * as GameTemplates from '../templates';

/**
 * Handles the logic for a character learning a skill from a "Ngọc Giản" (LinhKi item) offline.
 * @param kb Current KnowledgeBase.
 * @param targetPerson The character who will learn the skill.
 * @param itemName The name of the item being used.
 * @returns An object with the updated KB and a system message, or null if the action is not applicable.
 */
const handleOfflineSkillLearning = (
    kb: KnowledgeBase,
    targetPerson: Prisoner | Wife | Slave,
    itemName: string
): { updatedKb: KnowledgeBase; systemMessage: GameMessage | null } | null => {
    
    const itemInInventory = kb.inventory.find(i => i.name === itemName);
    if (!itemInInventory || itemInInventory.category !== GameTemplates.ItemCategory.LINH_KI) {
        return null; // Not a skill slip, let AI handle it.
    }

    const skillSlip = itemInInventory as GameTemplates.LinhKiTemplate;
    if (!skillSlip.skillToLearnJSON) {
        return null; // Item is misconfigured, let AI handle it.
    }

    let startingSkill: StartingSkill;
    try {
        startingSkill = JSON.parse(skillSlip.skillToLearnJSON);
    } catch (e) {
        console.error("Failed to parse skillToLearnJSON:", e);
        return null; // Malformed JSON, let AI handle it.
    }

    // Create a full SkillTemplate from StartingSkill, adapted from skillTagProcessor
    const newSkill: Skill = {
        id: `skill-${(startingSkill.name || 'unknown').toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
        name: startingSkill.name!,
        description: startingSkill.description,
        skillType: startingSkill.skillType || GameTemplates.SkillType.KHAC,
        detailedEffect: startingSkill.specialEffects || startingSkill.description,
        manaCost: startingSkill.manaCost || 0,
        baseDamage: startingSkill.baseDamage || 0,
        damageMultiplier: startingSkill.damageMultiplier || 0,
        healingAmount: startingSkill.baseHealing || 0,
        healingMultiplier: startingSkill.healingMultiplier || 0,
        cooldown: startingSkill.cooldown || 0,
        currentCooldown: 0,
        proficiency: 0,
        maxProficiency: 100,
        proficiencyTier: "Sơ Nhập",
        congPhapDetails: startingSkill.congPhapDetails,
        linhKiDetails: startingSkill.linhKiDetails,
        professionDetails: startingSkill.professionDetails,
        camThuatDetails: startingSkill.camThuatDetails,
        thanThongDetails: startingSkill.thanThongDetails,
    };

    const newKb = JSON.parse(JSON.stringify(kb));

    // Find the target entity in the newKb to update it
    let targetEntityList: (Prisoner[] | Wife[] | Slave[]);
    if (targetPerson.entityType === 'prisoner') targetEntityList = newKb.prisoners;
    else if (targetPerson.entityType === 'wife') targetEntityList = newKb.wives;
    else targetEntityList = newKb.slaves;

    const targetIndex = targetEntityList.findIndex((p: any) => p.id === targetPerson.id);
    if (targetIndex === -1) {
        return null; // Should not happen
    }
    
    const targetToUpdate = targetEntityList[targetIndex];

    if (!targetToUpdate.skills) {
        targetToUpdate.skills = [];
    }

    // Check if skill is already known
    if (targetToUpdate.skills.some(s => s.name === newSkill.name)) {
        return {
            updatedKb: kb, // no change
            systemMessage: {
                id: `skill-learn-fail-duplicate-${Date.now()}`,
                type: 'system',
                content: `${targetToUpdate.name} đã biết kỹ năng "${newSkill.name}" rồi.`,
                timestamp: Date.now(),
                turnNumber: kb.playerStats.turn
            }
        };
    }
    
    targetToUpdate.skills.push(newSkill);
    
    // Consume item from player inventory
    const itemIndexInInventory = newKb.inventory.findIndex((i: ItemType) => i.id === skillSlip.id);
    if (itemIndexInInventory > -1) {
        newKb.inventory[itemIndexInInventory].quantity -= 1;
        if (newKb.inventory[itemIndexInInventory].quantity <= 0) {
            newKb.inventory.splice(itemIndexInInventory, 1);
        }
    }

    const systemMessage: GameMessage = {
        id: `skill-learn-offline-${Date.now()}`,
        type: 'system',
        content: `${targetToUpdate.name} đã dùng "${skillSlip.name}" và học được kỹ năng mới: ${newSkill.name}!`,
        timestamp: Date.now(),
        turnNumber: kb.playerStats.turn
    };

    return { updatedKb: newKb, systemMessage };
};

interface UseGameActionsProps {
  knowledgeBase: KnowledgeBase;
  setKnowledgeBase: React.Dispatch<React.SetStateAction<KnowledgeBase>>;
  gameMessages: GameMessage[];
  setGameMessages: React.Dispatch<React.SetStateAction<GameMessage[]>>; // Added for pruning
  addMessageAndUpdateState: (newMessages: GameMessage[], newKnowledgeBase: KnowledgeBase, callback?: () => void) => void;
  setRawAiResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentEconomyPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedEconomyResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentGeneralSubLocationPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedGeneralSubLocationResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setLatestPromptTokenCount: React.Dispatch<React.SetStateAction<number | null | string>>;
  setSummarizationResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  showNotification: (message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  setCurrentScreen: (screen: GameScreen) => void;
  currentPageDisplay: number;
  setCurrentPageDisplay: React.Dispatch<React.SetStateAction<number>>;
  isAutoPlaying: boolean;
  setIsAutoPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  executeSaveGame: (kbToSave: KnowledgeBase, messagesToSave: GameMessage[], saveName: string, existingId: string | null, isAuto: boolean) => Promise<string | null>;
  storageType: string; 
  firebaseUser: null; // FirebaseUser replaced with null
  logNpcAvatarPromptCallback: (prompt: string) => void;
  setApiErrorWithTimeout: (message: string | null) => void;
  resetApiError: () => void;
  isLoadingApi: boolean;
  setIsLoadingApi: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCultivating: React.Dispatch<React.SetStateAction<boolean>>;
  setSentCultivationPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedCultivationResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setCompanionInteractionLog: React.Dispatch<React.SetStateAction<string[]>>;
  setPrisonerInteractionLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentPrisonerPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedPrisonerResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentCompanionPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedCompanionResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setRetrievedRagContextLog: React.Dispatch<React.SetStateAction<string[]>>; // NEW
  onQuit: () => void;
  // New props for context
  currentPageMessagesLog: string;
  previousPageSummaries: string[];
  lastNarrationFromPreviousPage?: string;
  // New props for combat summary logs
  setSentCombatSummaryPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedCombatSummaryResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentVictoryConsequencePromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedVictoryConsequenceResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  uiState: UIState;
  setUiState: React.Dispatch<React.SetStateAction<UIState>>;
}

export const useGameActions = (props: UseGameActionsProps) => {
  const { 
      setSentPromptsLog, setLatestPromptTokenCount, setIsLoadingApi, isLoadingApi, gameMessages, 
      knowledgeBase, setKnowledgeBase, addMessageAndUpdateState, showNotification, 
      setCurrentScreen, currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage, 
      onQuit, logNpcAvatarPromptCallback, setRawAiResponsesLog, setApiErrorWithTimeout, 
      resetApiError, setSentEconomyPromptsLog, setReceivedEconomyResponsesLog, 
      setSentCombatSummaryPromptsLog, setReceivedCombatSummaryResponsesLog, 
      setSentVictoryConsequencePromptsLog, setReceivedVictoryConsequenceResponsesLog,
      setGameMessages, setPrisonerInteractionLog, setSentPrisonerPromptsLog, setReceivedPrisonerResponsesLog,
      setCompanionInteractionLog, setSentCompanionPromptsLog, setReceivedCompanionResponsesLog,
      uiState, setUiState
    } = props;

  // ... (keep existing logSentPromptCallback and handleSetupComplete)
  const logSentPromptCallback = useCallback((prompt: string) => {
    setSentPromptsLog(prev => [prompt, ...prev].slice(0, 10));
    const { model: currentModel } = getGeminiApiSettings();
    if (currentModel === 'gemini-2.5-flash-preview-04-17' || !currentModel.startsWith('gemini-1.5-flash')) { 
      setLatestPromptTokenCount('Đang tính...');
      countTokens(prompt)
        .then(count => setLatestPromptTokenCount(count))
        .catch(err => {
          console.warn("Could not count tokens for prompt:", err);
          setLatestPromptTokenCount('Lỗi');
        });
    } else {
       setLatestPromptTokenCount('N/A (model)');
    }
  }, [setSentPromptsLog, setLatestPromptTokenCount]);

  const { handleSetupComplete } = useSetupActions({
    ...props,
    setIsLoadingApi,
    logSentPromptCallback,
  });

  // ... (keep existing handleNonCombatDefeat, mainGameLoopActions, auctionActions, cultivationActions, handleTravelToLocation, handleCreateMemoryFromLastTurn, handlePrisonerAction, handleCompanionAction, handleExitPrisonerScreen, handleExitCompanionScreen, handleSuccession)
  const handleNonCombatDefeat = useCallback(async (kbStateAtDefeat: KnowledgeBase, fatalNarration?: string) => {
    // NEW CHECK: If player is already a prisoner or slave, prevent standard defeat.
    if (kbStateAtDefeat.playerStats.playerSpecialStatus) {
        showNotification("Bạn đã gục ngã nhưng số phận của bạn nằm trong tay chủ nhân.", "warning");
        const newKb = JSON.parse(JSON.stringify(kbStateAtDefeat));
        if (newKb.playerStats.sinhLuc <= 0) {
            newKb.playerStats.sinhLuc = 1; // Heal to 1 HP to prevent repeated triggers
        }
        const systemMessage: GameMessage = {
            id: `non-combat-defeat-prevented-${Date.now()}`,
            type: 'system',
            content: `Bạn đã gục ngã, nhưng vì đang là ${newKb.playerStats.playerSpecialStatus.type === 'prisoner' ? 'tù nhân' : 'nô lệ'}, bạn không thể chết. Số phận của bạn sẽ do ${newKb.playerStats.playerSpecialStatus.ownerName} quyết định.`,
            timestamp: Date.now(),
            turnNumber: newKb.playerStats.turn
        };
        addMessageAndUpdateState([systemMessage], newKb);
        setIsLoadingApi(false); // Reset loading state set by the caller
        return; // Exit early to avoid the defeat consequence prompt
    }

    setIsLoadingApi(true);
    resetApiError();
    showNotification("Bạn đã gục ngã! AI đang quyết định số phận của bạn...", 'warning');

    try {
        // @FIX: Corrected argument order to match service function signature.
        const { response, rawText } = await generateNonCombatDefeatConsequence(
            kbStateAtDefeat,
            currentPageMessagesLog,
            previousPageSummaries,
            fatalNarration || 'Bạn đã gục ngã do một sự kiện không rõ.',
            lastNarrationFromPreviousPage,
            (prompt) => setSentPromptsLog(prev => [prompt, ...prev].slice(0, 10))
        );
        setRawAiResponsesLog(prev => [rawText, ...prev].slice(0, 50));

        const {
            newKb: kbAfterTags,
            systemMessagesFromTags
        } = await performTagProcessing(
            kbStateAtDefeat, // We process tags based on the state *before* the consequence
            response.tags,
            kbStateAtDefeat.playerStats.turn + 1, // Consequence is the next turn
            setKnowledgeBase,
            logNpcAvatarPromptCallback
        );
        
        kbAfterTags.pendingCombat = null;

        const narrationMessage: GameMessage = {
            id: 'non-combat-defeat-narration-' + Date.now(),
            type: 'narration',
            content: response.narration,
            timestamp: Date.now(),
            choices: response.choices,
            turnNumber: kbAfterTags.playerStats.turn, // Use the turn from after tag processing
        };
        
        const finalMessages = [narrationMessage, ...systemMessagesFromTags];
        addMessageAndUpdateState(finalMessages, kbAfterTags);

    } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Lỗi khi xử lý hậu quả.";
        setApiErrorWithTimeout(errorMsg);
        onQuit(); // A drastic measure if consequence generation fails.
    } finally {
        setIsLoadingApi(false);
    }
  }, [addMessageAndUpdateState, showNotification, setIsLoadingApi, setApiErrorWithTimeout, setRawAiResponsesLog, setSentPromptsLog, resetApiError, onQuit, setKnowledgeBase, logNpcAvatarPromptCallback, currentPageMessagesLog, lastNarrationFromPreviousPage, previousPageSummaries]);
  
  const mainGameLoopActions = useMainGameLoop({
      ...props,
      setIsLoadingApi,
      logSentPromptCallback,
      handleNonCombatDefeat,
  });

  const auctionActions = useAuctionActions({
      ...props,
      isLoadingApi,
      setIsLoadingApi,
  });

  // FIX: Added instantiation of slaveAuctionActions
  const slaveAuctionActions = useSlaveAuctionActions({
      ...props,
      isLoadingApi,
      setIsLoadingApi,
  });

  const cultivationActions = useCultivationActions({
    ...props
  });
  
  const handleTravelToLocation = useCallback(async (locationId: string) => {
    if (isLoadingApi) return;
    
    const currentLocation = knowledgeBase.discoveredLocations.find(l => l.id === knowledgeBase.currentLocationId);
    const targetLocation = knowledgeBase.discoveredLocations.find(l => l.id === locationId);

    if (!currentLocation || !targetLocation) {
        showNotification("Lỗi: Không tìm thấy địa điểm hiện tại hoặc điểm đến.", 'error');
        return;
    }

    // --- RESTRICTION LOGIC ---
    const isChildOfCurrent = targetLocation.parentLocationId === currentLocation.id;
    const isParentOfCurrent = currentLocation.parentLocationId === targetLocation.id;
    const isConnected = currentLocation.connections?.some(c => c.targetLocationId === targetLocation.id) 
                        || targetLocation.connections?.some(c => c.targetLocationId === currentLocation.id); 

    if (!isChildOfCurrent && !isParentOfCurrent && !isConnected) {
        showNotification("Bạn không thể đi tắt! Hãy di chuyển theo các đường nối trên bản đồ.", "error");
        return;
    }
    
    setIsLoadingApi(true);
    resetApiError();
    
    const knowledgeBaseAtActionStart = JSON.parse(JSON.stringify(knowledgeBase));
    const gameMessagesAtActionStart = [...gameMessages];

    try {
        const { response, rawText } = await generateTravelEvent(
            knowledgeBase,
            currentLocation,
            targetLocation,
            (prompt) => setSentPromptsLog(prev => [prompt, ...prev].slice(0, 10))
        );
        setRawAiResponsesLog(prev => [rawText, ...prev].slice(0, 50));
        
        const turnNumberForMessages = knowledgeBase.playerStats.turn + 1; // Expected turn number

        const {
            newKb: kbAfterTags,
            systemMessagesFromTags,
            turnIncrementedByTag,
        } = await performTagProcessing(
            knowledgeBaseAtActionStart, // Process tags on state before action
            response.tags,
            turnNumberForMessages,
            setKnowledgeBase,
            logNpcAvatarPromptCallback
        );
        
        let finalKb = kbAfterTags;

        if (!turnIncrementedByTag) {
             finalKb.playerStats.turn = turnNumberForMessages; // Manually increment if tag didn't
        }
        
        // Add history entry for the state *before* this action
        finalKb.turnHistory = addTurnHistoryEntryRaw(
            knowledgeBaseAtActionStart.turnHistory || [],
            knowledgeBaseAtActionStart,
            gameMessagesAtActionStart
        );
        
        const narrationMessage: GameMessage = {
            id: `travel-narration-${Date.now()}`,
            type: 'narration',
            content: response.narration,
            timestamp: Date.now(),
            choices: response.choices,
            turnNumber: finalKb.playerStats.turn
        };
        
        const allMessages = [narrationMessage, ...systemMessagesFromTags];
        
        addMessageAndUpdateState(allMessages, finalKb);

    } catch(err) {
        const errorMsg = err instanceof Error ? err.message : "Lỗi khi di chuyển.";
        setApiErrorWithTimeout(errorMsg);
    } finally {
        setIsLoadingApi(false);
    }
}, [
    knowledgeBase, gameMessages, setIsLoadingApi, resetApiError, showNotification, 
    setSentPromptsLog, setRawAiResponsesLog, addMessageAndUpdateState,
    setKnowledgeBase, logNpcAvatarPromptCallback, setApiErrorWithTimeout
]);

  const handleCreateMemoryFromLastTurn = useCallback(async () => {
    setIsLoadingApi(true);
    resetApiError();
    try {
        const lastNarrationMessage = [...gameMessages].reverse().find(m => m.type === 'narration');
        if (!lastNarrationMessage) {
            throw new Error("Không tìm thấy lời kể nào ở lượt trước để tạo ký ức.");
        }
        
        const playerMemories = knowledgeBase.coreMemories.filter(m => m.entityId === 'player');

        const memoryData = await generateMemoryFromNarration(lastNarrationMessage.content, playerMemories);
        
        if (!memoryData) {
            throw new Error("AI không thể tạo ký ức từ sự kiện vừa rồi.");
        }

        const tagParams = {
            entityId: 'player',
            text: memoryData.text,
            strength: String(memoryData.strength)
        };
        
        // Use the existing tag processor to add the memory
        const { updatedKb, systemMessages } = processCoreMemoryAdd(knowledgeBase, tagParams, knowledgeBase.playerStats.turn);
        
        addMessageAndUpdateState(systemMessages, updatedKb);
        showNotification("Đã tạo ký ức cốt lõi mới thành công!", 'success');

    } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Lỗi khi tạo ký ức.";
        setApiErrorWithTimeout(errorMsg);
    } finally {
        setIsLoadingApi(false);
    }
  }, [knowledgeBase, gameMessages, setIsLoadingApi, resetApiError, addMessageAndUpdateState, showNotification, setApiErrorWithTimeout]);
  
  const handlePrisonerAction = useCallback(async (prisoner: Prisoner, action: string) => {
    // OFFLINE ACTION: Check for skill learning from a 'LinhKi' item
    const useItemPattern = /^Sử dụng vật phẩm "(.*?)"/i;
    const match = action.match(useItemPattern);

    if (match && match[1]) {
        const itemName = match[1];
        const result = handleOfflineSkillLearning(knowledgeBase, prisoner, itemName);
        if (result) {
            const { updatedKb, systemMessage } = result;
            if (systemMessage) {
                addMessageAndUpdateState([systemMessage], updatedKb);
            } else {
                setKnowledgeBase(updatedKb); // Should not happen with current logic, but safe
            }
            return; // Bypass AI call for this specific action
        }
    }

    if (isLoadingApi) return;
    setIsLoadingApi(true);
    props.resetApiError();
    try {
        const { response, rawText } = await handlePrisonerInteraction(
            knowledgeBase, 
            prisoner, 
            action,
            currentPageMessagesLog,
            previousPageSummaries,
            lastNarrationFromPreviousPage,
            undefined, // retrievedContext - can be added later
            (prompt) => props.setSentPrisonerPromptsLog(prev => [prompt, ...prev].slice(0, 20))
        );
        props.setReceivedPrisonerResponsesLog(prev => [rawText, ...prev].slice(0, 20));

        const { newKb } = await performTagProcessing(knowledgeBase, response.tags, knowledgeBase.playerStats.turn, setKnowledgeBase, props.logNpcAvatarPromptCallback);
        setKnowledgeBase(newKb);
        props.setPrisonerInteractionLog(prev => [...prev, response.narration]);
    } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Lỗi khi tương tác với tù nhân.";
        props.setApiErrorWithTimeout(errorMsg);
    } finally {
        setIsLoadingApi(false);
    }
  }, [knowledgeBase, setIsLoadingApi, props, currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage, setKnowledgeBase, addMessageAndUpdateState, showNotification]);

  const handleCompanionAction = useCallback(async (companion: Wife | Slave, action: string) => {
    // OFFLINE ACTION: Check for skill learning from a 'LinhKi' item
    const useItemPattern = /^Sử dụng vật phẩm "(.*?)"/i;
    const match = action.match(useItemPattern);

    if (match && match[1]) {
        const itemName = match[1];
        const result = handleOfflineSkillLearning(knowledgeBase, companion, itemName);
        if (result) {
            const { updatedKb, systemMessage } = result;
            if (systemMessage) {
                addMessageAndUpdateState([systemMessage], updatedKb);
            } else {
                setKnowledgeBase(updatedKb);
            }
            return; // Bypass AI call for this specific action
        }
    }

    if (isLoadingApi) return;
    setIsLoadingApi(true);
    props.resetApiError();
    try {
        const { response, rawText } = await handleCompanionInteraction(
            knowledgeBase, 
            companion, 
            action,
            currentPageMessagesLog,
            previousPageSummaries,
            lastNarrationFromPreviousPage,
            (prompt) => props.setSentCompanionPromptsLog(prev => [prompt, ...prev].slice(0, 20))
        );
        props.setReceivedCompanionResponsesLog(prev => [rawText, ...prev].slice(0, 20));

        const { newKb } = await performTagProcessing(knowledgeBase, response.tags, knowledgeBase.playerStats.turn, setKnowledgeBase, props.logNpcAvatarPromptCallback);
        setKnowledgeBase(newKb);
        props.setCompanionInteractionLog(prev => [...prev, response.narration]);
    } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Lỗi khi tương tác với bạn đồng hành.";
        props.setApiErrorWithTimeout(errorMsg);
    } finally {
        setIsLoadingApi(false);
    }
  }, [knowledgeBase, setIsLoadingApi, props, currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage]);

  const handleExitPrisonerScreen = useCallback(async (log: string[]) => {
      if (log.length > 0) {
          try {
            const summary = await summarizePrisonerInteraction(log);
            const summaryMessage: GameMessage = {
                id: 'prisoner-summary-' + Date.now(),
                type: 'narration',
                content: summary,
                timestamp: Date.now(),
                turnNumber: knowledgeBase.playerStats.turn,
            };
            addMessageAndUpdateState([summaryMessage], knowledgeBase);
          } catch(err) {
              console.error("Failed to summarize prisoner interactions:", err);
              showNotification("Lỗi tóm tắt tương tác với tù nhân.", 'error');
          }
      }
      props.setPrisonerInteractionLog([]);
      props.setSentPrisonerPromptsLog([]);
      props.setReceivedPrisonerResponsesLog([]);
      setCurrentScreen(GameScreen.Gameplay);
  }, [knowledgeBase, addMessageAndUpdateState, showNotification, setCurrentScreen, props]);

  const handleExitCompanionScreen = useCallback(async (log: string[]) => {
    if (log.length > 0) {
        try {
          const summary = await summarizeCompanionInteraction(log);
          const summaryMessage: GameMessage = {
              id: 'companion-summary-' + Date.now(),
              type: 'narration',
              content: summary,
              timestamp: Date.now(),
              turnNumber: knowledgeBase.playerStats.turn,
          };
          addMessageAndUpdateState([summaryMessage], knowledgeBase);
        } catch(err) {
            console.error("Failed to summarize companion interactions:", err);
            showNotification("Lỗi tóm tắt tương tác với bạn đồng hành.", 'error');
        }
    }
    props.setCompanionInteractionLog([]);
    props.setSentCompanionPromptsLog([]);
    props.setReceivedCompanionResponsesLog([]);
    setCurrentScreen(GameScreen.Gameplay);
}, [knowledgeBase, addMessageAndUpdateState, showNotification, setCurrentScreen, props]);

const handleSuccession = useCallback(async (kbToModify: KnowledgeBase) => {
    // Clear the hunted state for the new character
    kbToModify.huntedState = null;

    // Rule 3: Permadeath / Succession Logic - UPDATED FOR FRESH START
    const potentialSuccessors = [...kbToModify.discoveredNPCs];
    
    let successor: NPC;

    if (potentialSuccessors.length === 0) {
        // If no NPCs found, create a generic one.
        successor = {
            id: `successor-${Date.now()}`,
            name: 'Kẻ Kế Thừa Vô Danh',
            gender: 'Nam',
            race: 'Nhân Tộc',
            description: 'Một tu sĩ vô tình tìm thấy di vật của tiền bối.',
            affinity: 0,
            realm: 'Luyện Khí Nhất Trọng',
            tuChat: 'Trung Đẳng',
            stats: { ...DEFAULT_PLAYER_STATS, realm: 'Luyện Khí Nhất Trọng' },
            skills: [],
            personalityTraits: ['Bình thường'],
            title: 'Tu sĩ lang thang'
        };
    } else {
         // Randomly pick a successor from existing NPCs
        const successorIndex = Math.floor(Math.random() * potentialSuccessors.length);
        successor = potentialSuccessors[successorIndex];
        
        // Remove this NPC from the world list because they are becoming the player
        kbToModify.discoveredNPCs.splice(successorIndex, 1);
    }

    const oldMcName = kbToModify.worldConfig?.playerName || "Người đi trước";
    
    // 1. Create a Lore Entry about the fallen hero
    const deathLore: WorldLoreEntry = {
        id: `lore-death-${Date.now()}`,
        title: `Sự Ra Đi Của ${oldMcName}`,
        content: `${oldMcName} đã ngã xuống trên con đường tu tiên đầy chông gai. Câu chuyện của họ đã kết thúc, nhưng thế giới vẫn tiếp diễn. ${successor.name} đã xuất hiện và tiếp bước hành trình.`
    };
    kbToModify.worldLore.push(deathLore);

    // 2. Update World Config with new identity
    if(kbToModify.worldConfig) {
        kbToModify.worldConfig.playerName = successor.name;
        kbToModify.worldConfig.playerGender = (successor.gender as any) || 'Nam';
        kbToModify.worldConfig.playerRace = successor.race || 'Nhân Tộc';
        kbToModify.worldConfig.playerPersonality = (successor.personalityTraits || []).join(', ');
        kbToModify.worldConfig.playerBackstory = `Vốn là ${successor.title || 'một tu sĩ'} tên là ${successor.name}. ${successor.description}. Sau khi ${oldMcName} chết, số phận đã đẩy đưa bạn bước lên vũ đài chính.`;
        kbToModify.worldConfig.playerAvatarUrl = successor.avatarUrl;
    }
    // Update avatar data as well
    kbToModify.playerAvatarData = successor.avatarUrl;

    // 3. Reset Player Stats to match the Successor
    kbToModify.playerStats = {
        ...DEFAULT_PLAYER_STATS,
        realm: successor.realm || 'Phàm Nhân',
        // Use successor stats if available, otherwise defaults
        sinhLuc: successor.stats?.sinhLuc || 100,
        maxSinhLuc: successor.stats?.maxSinhLuc || 100,
        linhLuc: successor.stats?.linhLuc || 50,
        maxLinhLuc: successor.stats?.maxLinhLuc || 50,
        sucTanCong: successor.stats?.sucTanCong || 10,
        kinhNghiem: 0, 
        
        // Reset meta-stats
        defeatCount: 0, 
        currency: successor.stats?.currency || Math.floor(Math.random() * 100), // Start with NPC's money or small amount
        
        // Copy traits
        spiritualRoot: successor.spiritualRoot || "Phàm Căn",
        specialPhysique: successor.specialPhysique || "Phàm Thể",
        tuChat: successor.tuChat || "Trung Đẳng",
        
        // Keep time moving forward
        turn: kbToModify.playerStats.turn, 
        
        // Reset status
        activeStatusEffects: [],
        playerSpecialStatus: null,
        professions: [] // Reset professions for now
    };
    
    // 4. Reset Skills & Inventory to give a fresh start feeling
    // Transfer any skills the NPC explicitly had
    kbToModify.playerSkills = successor.skills || [];
    kbToModify.inventory = []; // Clear old inventory (Fresh start)
    kbToModify.equippedItems = { // Clear equipment
        mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null 
    };
    
    // 5. Reset Relationships (Crucial for "Fresh Perspective")
    // Reset affinity of all remaining NPCs to 0 (Stranger) unless logic dictates otherwise.
    // For simplicity and "freshness", we reset all to 0/Stranger.
    kbToModify.discoveredNPCs.forEach(npc => {
        npc.affinity = 0;
        npc.relationshipToPlayer = 'Người lạ';
    });
    
    // 6. Clear Old Memories
    kbToModify.coreMemories = kbToModify.coreMemories.filter(m => m.entityId !== 'player');

    const successionMessage: GameMessage = {
        id: `succession-${Date.now()}`,
        type: 'system',
        content: `\n*** LUÂN HỒI CHUYỂN KIẾP ***\n${oldMcName} đã chết sau quá nhiều lần thất bại. Bánh xe vận mệnh đã chọn ${successor.name} làm nhân vật chính mới.\nBạn bắt đầu một cuộc đời mới với thân phận, chỉ số và các mối quan hệ hoàn toàn mới.`,
        timestamp: Date.now(),
        turnNumber: kbToModify.playerStats.turn
    };

    return successionMessage;

}, []);

const handleCombatEnd = useCallback(async (result: CombatEndPayload) => {
    setIsLoadingApi(true);
    resetApiError();
    
    let systemMessages: GameMessage[] = [];
    
    let workingKb = JSON.parse(JSON.stringify(knowledgeBase)) as KnowledgeBase;

    // Special handling for defeat while being hunted
    if (result.outcome === 'defeat' && workingKb.huntedState?.isActive) {
        showNotification("Bạn đã bị hành quyết! Luân hồi chuyển kiếp...", 'error');

        // The handleSuccession function will perform all the necessary resets.
        const successionMsg = await handleSuccession(workingKb); 
        
        const executionMessage: GameMessage = {
            id: `hunted-execution-${Date.now()}`,
            type: 'system',
            content: `Bạn đã bị đánh bại trong khi bị truy nã. Bạn bị áp giải đến trước mặt một thế lực tối cao và bị phán quyết tử hình. Cuộc đời này của bạn đã kết thúc.`,
            timestamp: Date.now(),
            turnNumber: workingKb.playerStats.turn
        };

        addMessageAndUpdateState([executionMessage, successionMsg], workingKb);
        setCurrentScreen(GameScreen.Gameplay);
        setIsLoadingApi(false);
        return; // Stop further processing.
    }
    
    // Dungeon Boss Fight Logic
    if (workingKb.pendingCombat?.isDungeonBossFight) {
        if (result.outcome === 'defeat') {
            const successionMsg = await handleSuccession(workingKb);
            systemMessages.push(successionMsg);
            systemMessages.push({
                id: `dungeon-fail-${Date.now()}`,
                type: 'system',
                content: `Bạn đã gục ngã trước trùm cuối. Bí cảnh sụp đổ và bạn đã bỏ mạng tại đây...`,
                timestamp: Date.now(),
                turnNumber: workingKb.playerStats.turn
            });
            workingKb.dungeonCrawlState = null; // Also clear dungeon state
            addMessageAndUpdateState(systemMessages, workingKb);
            setCurrentScreen(GameScreen.Gameplay);
            setIsLoadingApi(false);
            return;
        } else if (result.outcome === 'victory') {
            if (workingKb.dungeonCrawlState) {
                workingKb.dungeonCrawlState.stage = 'report';
                workingKb.dungeonCrawlState.objective = 'Báo cáo lại cho lãnh đội về kết quả cuộc thám hiểm.';
            }
            workingKb.playerStats = result.finalPlayerState;
            if (result.finalInventory) workingKb.inventory = result.finalInventory;
            workingKb.pendingCombat = null;
            workingKb.postCombatState = null;

            const summaryMessage: GameMessage = {
                id: `dungeon-boss-victory-${Date.now()}`,
                type: 'system',
                content: `Bạn đã đánh bại trùm cuối của hầm ngục! Hãy nhanh chóng thoát ra ngoài và báo cáo cho lãnh đội.`,
                timestamp: Date.now(),
                turnNumber: workingKb.playerStats.turn
            };
            
            addMessageAndUpdateState([summaryMessage], workingKb);
            setCurrentScreen(GameScreen.Gameplay);
            setIsLoadingApi(false);
            return;
        }
    }
    
    workingKb.playerStats = result.finalPlayerState;

    if (result.finalAlliesStatus) {
        result.finalAlliesStatus.forEach(status => {
            const wife = workingKb.wives.find((w: Wife) => w.id === status.id);
            if (wife) { if (!wife.stats) wife.stats = {}; wife.stats.sinhLuc = status.hp; wife.stats.linhLuc = status.mp; return; }

            const slave = workingKb.slaves.find((s: Slave) => s.id === status.id);
            if (slave) { if (!slave.stats) slave.stats = {}; slave.stats.sinhLuc = status.hp; slave.stats.linhLuc = status.mp; return; }
            
            const prisoner = workingKb.prisoners.find((p: Prisoner) => p.id === status.id);
            if (prisoner) { if (!prisoner.stats) prisoner.stats = {}; prisoner.stats.sinhLuc = status.hp; prisoner.stats.linhLuc = status.mp; return; }

            const npc = workingKb.discoveredNPCs.find((n: NPC) => n.id === status.id);
            if (npc) { if (!npc.stats) npc.stats = {}; npc.stats.sinhLuc = status.hp; npc.stats.linhLuc = status.mp; return; }
        });
    }

    if (result.finalOpponentsStatus) {
        result.finalOpponentsStatus.forEach(status => {
            const npc = workingKb.discoveredNPCs.find((n: NPC) => n.id === status.id);
            if (npc) { if (!npc.stats) npc.stats = {}; npc.stats.sinhLuc = status.hp; npc.stats.linhLuc = status.mp; }
            
            const yeuThu = workingKb.discoveredYeuThu.find((y: YeuThu) => y.id === status.id);
            if (yeuThu) { if (!yeuThu.stats) yeuThu.stats = {}; yeuThu.stats.sinhLuc = status.hp; yeuThu.stats.linhLuc = status.mp; }
        });
    }

    if (result.finalInventory) {
        workingKb.inventory = result.finalInventory;
    }
    workingKb.pendingCombat = null;
    workingKb.postCombatState = null;

    const hasTribulationBoss = result.opponentIds.some(id => {
        const npc = knowledgeBase.discoveredNPCs.find(n => n.id === id); 
        if (!npc) return false;
        const name = npc.name.normalize("NFC");
        return name.includes("Lôi Kiếp") || name.includes("Thiên Kiếp") || name.includes("Hóa Thân"); 
    });

    const wasBreakthroughCombat = knowledgeBase.pendingBreakthrough || hasTribulationBoss;

    if (wasBreakthroughCombat) {
        const opponentIdsToDelete = result.opponentIds;
        workingKb.discoveredNPCs = workingKb.discoveredNPCs.filter((npc: NPC) => !opponentIdsToDelete.includes(npc.id));

        workingKb.pendingBreakthrough = null;
        workingKb.playerStats.hieuUngBinhCanh = false;

        if (result.outcome === 'victory') {
            const playerRealmBeforeBreakthrough = knowledgeBase.playerStats.realm;
            let progressionList = workingKb.realmProgressionList || [];
            
            if (progressionList.length === 0 && workingKb.worldConfig?.raceCultivationSystems) {
                const playerRace = workingKb.worldConfig.playerRace || 'Nhân Tộc';
                const raceSystem = workingKb.worldConfig.raceCultivationSystems.find(s => s.raceName === playerRace);
                if (raceSystem) {
                    progressionList = raceSystem.realmSystem.split(' - ').map(s => s.trim()).filter(Boolean);
                    workingKb.realmProgressionList = progressionList;
                }
            }

            const sortedRealms = [...progressionList].sort((a, b) => b.length - a.length);
            const matchedMainRealm = sortedRealms.find(r => playerRealmBeforeBreakthrough.startsWith(r));
            const mainRealmIndex = progressionList.indexOf(matchedMainRealm || '');

            if (mainRealmIndex !== -1 && mainRealmIndex < progressionList.length - 1) {
                const nextMainRealmName = progressionList[mainRealmIndex + 1];
                workingKb.playerStats.realm = `${nextMainRealmName} ${SUB_REALM_NAMES[0]}`;
                workingKb.playerStats.kinhNghiem = 0;
                
                const lifespanBonus = 100 * Math.pow(1.5, mainRealmIndex);
                if(workingKb.playerStats.maxThoNguyen) workingKb.playerStats.maxThoNguyen += lifespanBonus;
                if(workingKb.playerStats.thoNguyen) workingKb.playerStats.thoNguyen += lifespanBonus;
                
                const newBaseStats = calculateRealmBaseStats(workingKb.playerStats.realm, progressionList, workingKb.currentRealmBaseStats);
                workingKb.playerStats = { ...workingKb.playerStats, ...newBaseStats };
                
                workingKb.playerStats = calculateEffectiveStats(workingKb.playerStats, workingKb.equippedItems, workingKb.inventory);
                
                workingKb.playerStats.sinhLuc = workingKb.playerStats.maxSinhLuc;
                workingKb.playerStats.linhLuc = workingKb.playerStats.maxLinhLuc;

                systemMessages.push({ id: `breakthrough-success-${Date.now()}`, type: 'system', content: `Chúc mừng bạn đã độ kiếp thành công, từ ${playerRealmBeforeBreakthrough} đột phá đến ${workingKb.playerStats.realm}!`, timestamp: Date.now(), turnNumber: workingKb.playerStats.turn });
                systemMessages.push({ id: `lifespan-bonus-${Date.now()}`, type: 'system', content: `Thọ nguyên tăng thêm ${Math.floor(lifespanBonus)} năm!`, timestamp: Date.now(), turnNumber: workingKb.playerStats.turn });
                
                showNotification("Đột phá thành công!", 'success');
            } else {
                 showNotification("Đã chiến thắng nhưng không tìm thấy cảnh giới tiếp theo! (Lỗi dữ liệu hệ thống tu luyện)", 'warning');
            }
            addMessageAndUpdateState(systemMessages, workingKb);
            setCurrentScreen(GameScreen.Gameplay);
            setIsLoadingApi(false);

        } else { // Defeat in breakthrough combat
            addMessageAndUpdateState([], workingKb);
            setCurrentScreen(GameScreen.Gameplay);
            setIsLoadingApi(false);
            showNotification("Độ kiếp thất bại! Cảnh giới đang bất ổn...", 'warning');

            setTimeout(() => {
                setKnowledgeBase(prevKb => {
                    const kbAfterRealmDrop = JSON.parse(JSON.stringify(prevKb));
                    const realmBefore = kbAfterRealmDrop.playerStats.realm;
                
                    let mainRealmName = "";
                    let subRealmName = "";
                    const realmProgressionList = kbAfterRealmDrop.realmProgressionList;
                    const sortedMainRealms = [...realmProgressionList].sort((a: string, b: string) => b.length - a.length);
                
                    for (const r of sortedMainRealms) {
                        if (realmBefore.startsWith(r)) {
                            mainRealmName = r;
                            subRealmName = realmBefore.substring(r.length).trim();
                            break;
                        }
                    }
                
                    let realmHasBeenDropped = false;
                    let newRealm = realmBefore;
                
                    if (mainRealmName && subRealmName) {
                        const currentSubRealmIndex = SUB_REALM_NAMES.indexOf(subRealmName as any);
                
                        if (currentSubRealmIndex > 0) { 
                            const prevSubRealmName = SUB_REALM_NAMES[currentSubRealmIndex - 1];
                            newRealm = `${mainRealmName} ${prevSubRealmName}`;
                            kbAfterRealmDrop.playerStats.realm = newRealm;
                            realmHasBeenDropped = true;
                        }
                    }
                
                    kbAfterRealmDrop.playerStats.kinhNghiem = 0;
                
                    if (realmHasBeenDropped) {
                        const newBaseStats = calculateRealmBaseStats(newRealm, kbAfterRealmDrop.realmProgressionList, kbAfterRealmDrop.currentRealmBaseStats);
                        kbAfterRealmDrop.playerStats = { ...kbAfterRealmDrop.playerStats, ...newBaseStats };
                
                        kbAfterRealmDrop.playerStats = calculateEffectiveStats(kbAfterRealmDrop.playerStats, kbAfterRealmDrop.equippedItems, kbAfterRealmDrop.inventory);
                
                        showNotification(`Cảnh giới của bạn đã bị lùi từ ${realmBefore} xuống ${newRealm}!`, 'error');
                        addMessageAndUpdateState([
                            { id: `breakthrough-fail-${Date.now()}`, type: 'system', content: `Độ kiếp thất bại! Cảnh giới của bạn bị lùi từ ${realmBefore} xuống ${newRealm} và kinh nghiệm bị xóa sạch.`, timestamp: Date.now(), turnNumber: kbAfterRealmDrop.playerStats.turn }
                        ], kbAfterRealmDrop);
                
                    } else {
                        showNotification(`Độ kiếp thất bại! May mắn là cảnh giới của bạn không bị lùi, nhưng kinh nghiệm đã bị xóa sạch!`, 'warning');
                        addMessageAndUpdateState([
                            { id: `breakthrough-fail-nodrop-${Date.now()}`, type: 'system', content: `Độ kiếp thất bại! May mắn là cảnh giới của bạn không bị lùi, nhưng kinh nghiệm đã bị xóa sạch.`, timestamp: Date.now(), turnNumber: kbAfterRealmDrop.playerStats.turn }
                        ], kbAfterRealmDrop);
                    }
                    
                    return kbAfterRealmDrop;
                });

                setTimeout(() => {
                    setKnowledgeBase(prevKb => {
                        const kbAfterHpChange = JSON.parse(JSON.stringify(prevKb));
                        const hpBonus = Math.floor(kbAfterHpChange.playerStats.baseMaxSinhLuc * 0.05);
                        kbAfterHpChange.playerStats.baseMaxSinhLuc += hpBonus;
                        
                        kbAfterHpChange.playerStats = calculateEffectiveStats(kbAfterHpChange.playerStats, kbAfterHpChange.equippedItems, kbAfterHpChange.inventory);
                        
                        kbAfterHpChange.playerStats.sinhLuc = Math.floor(kbAfterHpChange.playerStats.maxSinhLuc * 0.05);

                        showNotification(`Lôi kiếp tôi thể! Sinh Lực tối đa vĩnh viễn tăng ${hpBonus} điểm!`, 'success');
                         addMessageAndUpdateState([
                            { id: `hp-bonus-${Date.now()}`, type: 'system', content: `Tuy nhiên, nhờ được lôi kiếp tôi luyện, Sinh Lực tối đa của bạn vĩnh viễn tăng ${hpBonus} điểm! Bạn đang trong trạng thái suy yếu.`, timestamp: Date.now(), turnNumber: kbAfterHpChange.playerStats.turn }
                         ], kbAfterHpChange);
                        
                        return kbAfterHpChange;
                    });
                }, 2000);

            }, 2000);
        }
        return;
    }
    
    if (result.outcome === 'defeat') {
        const lostCurrency = Math.floor(workingKb.playerStats.currency / 2);
        workingKb.playerStats.currency -= lostCurrency;
        systemMessages.push({
            id: `defeat-penalty-${Date.now()}`,
            type: 'system',
            content: `Thất bại trong chiến đấu! Bạn đã bị cướp/mất ${lostCurrency} tiền tệ.`,
            timestamp: Date.now(),
            turnNumber: workingKb.playerStats.turn
        });

        workingKb.playerStats.defeatCount = (workingKb.playerStats.defeatCount || 0) + 1;
        
        if (workingKb.playerStats.defeatCount > 10) {
             const successionMsg = await handleSuccession(workingKb);
             systemMessages.push(successionMsg);
        }
    }
    
    try {
        const summary = await summarizeCombat(
            result.summary.split('\n'),
            result.outcome,
            (prompt) => setSentCombatSummaryPromptsLog(prev => [prompt, ...prev].slice(0, 10))
        );
        setReceivedCombatSummaryResponsesLog(prev => [summary, ...prev].slice(0, 10));

        let consequenceNarration = "";
        let consequenceTags: string[] = [];
        let consequenceChoices: AiChoice[] = [];

        if (result.outcome === 'victory') {
             const { response, rawText } = await generateVictoryConsequence(
                workingKb,
                result,
                currentPageMessagesLog,
                previousPageSummaries,
                lastNarrationFromPreviousPage,
                (prompt) => setSentVictoryConsequencePromptsLog(prev => [prompt, ...prev].slice(0, 10))
             );
             setReceivedVictoryConsequenceResponsesLog(prev => [rawText, ...prev].slice(0, 10));
             consequenceNarration = response.narration;
             consequenceTags = response.tags;
             consequenceChoices = response.choices;

        } else if (result.outcome === 'defeat') {
             const { response, rawText } = await generateDefeatConsequence(
                workingKb,
                result,
                currentPageMessagesLog,
                previousPageSummaries,
                lastNarrationFromPreviousPage,
                (prompt) => setSentVictoryConsequencePromptsLog(prev => [prompt, ...prev].slice(0, 10))
             );
             setReceivedVictoryConsequenceResponsesLog(prev => [rawText, ...prev].slice(0, 10));
             consequenceNarration = response.narration;
             consequenceTags = response.tags;
             consequenceChoices = response.choices;
        }
        
        if (consequenceTags.length > 0) {
             const { newKb, systemMessagesFromTags } = await performTagProcessing(
                workingKb,
                consequenceTags,
                workingKb.playerStats.turn,
                setKnowledgeBase,
                logNpcAvatarPromptCallback
             );
             workingKb = newKb;
             systemMessages.push(...systemMessagesFromTags);
        }

        const combinedContent = consequenceNarration 
            ? `*Tóm tắt trận chiến:*\n${summary}\n\n*Hậu quả:*\n${consequenceNarration}`
            : `*Tóm tắt trận chiến:*\n${summary}`;

        const summaryMessage: GameMessage = {
            id: 'combat-summary-' + Date.now(),
            type: 'narration',
            content: combinedContent,
            timestamp: Date.now(),
            turnNumber: workingKb.playerStats.turn,
            choices: consequenceChoices
        };
        
        const allMessages = [summaryMessage, ...systemMessages];
        addMessageAndUpdateState(allMessages, workingKb);
        
        setCurrentScreen(GameScreen.Gameplay);

    } catch (error) {
        console.error("Error generating post-combat summary:", error);
        const errorMsg = `Lỗi tạo tóm tắt sau trận chiến: ${error instanceof Error ? error.message : String(error)}`;
        setApiErrorWithTimeout(errorMsg);

        addMessageAndUpdateState(systemMessages, workingKb);
        setCurrentScreen(GameScreen.Gameplay);
    } finally {
        setIsLoadingApi(false);
    }
}, [
    knowledgeBase, currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage,
    addMessageAndUpdateState, handleNonCombatDefeat, setIsLoadingApi, resetApiError,
    setSentCombatSummaryPromptsLog, setReceivedCombatSummaryResponsesLog,
    setSentVictoryConsequencePromptsLog, setReceivedVictoryConsequenceResponsesLog,
    setKnowledgeBase, logNpcAvatarPromptCallback, setCurrentScreen, setApiErrorWithTimeout, showNotification, handleSuccession
]);


    const handleBuySlave = useCallback((slave: Slave, vendorId: string) => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb)) as KnowledgeBase;
            const vendor = newKb.discoveredNPCs.find((n: NPC) => n.id === vendorId);
            if (!vendor) return prevKb;

            const price = slave.value || 0;
            if (newKb.playerStats.currency < price) {
                showNotification(VIETNAMESE.notEnoughMoney, 'error');
                return prevKb;
            }

            newKb.playerStats.currency -= price;

            const { value, ...newSlaveForCollection } = slave;
            newKb.slaves.push(newSlaveForCollection as Slave);

            if (vendor.slavesForSale) {
                vendor.slavesForSale = vendor.slavesForSale.filter((s: Slave) => s.id !== slave.id);
            }
            
            showNotification(`Bạn đã mua nô lệ ${slave.name} với giá ${price.toLocaleString()}.`, 'success');
            return newKb;
        });
    }, [setKnowledgeBase, showNotification]);
    
    const handleBuyPrisoner = useCallback((prisonerId: string, vendorId: string) => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb)) as KnowledgeBase;
            const vendor = newKb.discoveredNPCs.find((n: NPC) => n.id === vendorId);
            if (!vendor || !vendor.prisonersForSale) {
                 showNotification("Lỗi: Không tìm thấy thương nhân hoặc thương nhân không bán tù nhân.", 'error');
                return prevKb;
            }

            const prisonerIndex = vendor.prisonersForSale.findIndex(p => p.id === prisonerId);
            if (prisonerIndex === -1) {
                showNotification("Lỗi: Không tìm thấy tù nhân trong danh sách bán.", 'error');
                return prevKb;
            }

            const prisonerToBuy = vendor.prisonersForSale[prisonerIndex];
            const price = (prisonerToBuy as any).value || 0;

            if (newKb.playerStats.currency < price) {
                showNotification(VIETNAMESE.notEnoughMoney, 'error');
                return prevKb;
            }

            newKb.playerStats.currency -= price;
            vendor.prisonersForSale.splice(prisonerIndex, 1);
            newKb.prisoners.push(prisonerToBuy);
            
            showNotification(`Bạn đã mua tù nhân ${prisonerToBuy.name} với giá ${price.toLocaleString()}.`, 'success');
            return newKb;
        });
    }, [setKnowledgeBase, showNotification]);

    const handleSellPrisoner = useCallback((prisonerId: string, vendorId: string) => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb)) as KnowledgeBase;
            
            const prisonerIndex = newKb.prisoners.findIndex(p => p.id === prisonerId);
            if (prisonerIndex === -1) {
                showNotification("Không tìm thấy tù nhân để bán.", "error");
                return prevKb;
            }

            const prisonerToSell = newKb.prisoners[prisonerIndex];
            
            const prisonerRaceSystem = newKb.worldConfig?.raceCultivationSystems.find(rs => rs.raceName === prisonerToSell.race)?.realmSystem || newKb.realmProgressionList.join(' - ');
            const prisonerRealmProgression = prisonerRaceSystem.split(' - ').map(s => s.trim());
            const calculatedValue = calculatePrisonerValue(prisonerToSell, prisonerRealmProgression);
            const sellPrice = Math.floor(calculatedValue * 0.8);

            const vendor = newKb.discoveredNPCs.find(n => n.id === vendorId);
            if (!vendor) {
                showNotification(`Không tìm thấy thương nhân với ID ${vendorId}.`, "error");
                return prevKb;
            }

            newKb.prisoners.splice(prisonerIndex, 1);
            
            newKb.playerStats.currency += sellPrice;

            if (!vendor.slavesForSale) {
                vendor.slavesForSale = [];
            }
            
            const { resistance, ...restOfPrisoner } = prisonerToSell as any;

            const slaveForResale: Slave = {
                ...restOfPrisoner,
                id: `slave-sold-${restOfPrisoner.name.replace(/\s/g, '-')}-${Date.now()}`,
                entityType: 'slave',
                value: calculatedValue,
                obedience: Math.min(100, (restOfPrisoner.obedience || 0) + 20),
                willpower: Math.max(0, (restOfPrisoner.willpower || 0) - 20),
                skills: restOfPrisoner.skills || [],
                equippedItems: restOfPrisoner.equippedItems || { mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null },
            };

            vendor.slavesForSale.push(slaveForResale);

            showNotification(`Bạn đã bán tù nhân ${prisonerToSell.name} với giá ${sellPrice.toLocaleString()}.`, 'success');
            return newKb;
        });
    }, [setKnowledgeBase, showNotification]);

    const handleSellSlave = useCallback((slaveId: string, vendorId: string) => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb)) as KnowledgeBase;
            
            const slaveIndex = newKb.slaves.findIndex(s => s.id === slaveId);
            if (slaveIndex === -1) {
                showNotification("Không tìm thấy nô lệ để bán.", "error");
                return prevKb;
            }

            const slaveToSell = newKb.slaves[slaveIndex];
            const slaveRaceSystem = newKb.worldConfig?.raceCultivationSystems.find(rs => rs.raceName === slaveToSell.race)?.realmSystem || newKb.realmProgressionList.join(' - ');
            const slaveRealmProgression = slaveRaceSystem.split(' - ').map(s => s.trim());
            const calculatedValue = calculateSlaveValue(slaveToSell, slaveRealmProgression);
            const sellPrice = Math.floor(calculatedValue * 0.8);

            const vendor = newKb.discoveredNPCs.find(n => n.id === vendorId);
            if (!vendor) {
                showNotification(`Không tìm thấy thương nhân với ID ${vendorId}.`, "error");
                return prevKb;
            }

            newKb.slaves.splice(slaveIndex, 1);
            newKb.playerStats.currency += sellPrice;

            if (!vendor.slavesForSale) {
                vendor.slavesForSale = [];
            }
            const slaveForResale = {...slaveToSell, value: calculatedValue};
            vendor.slavesForSale.push(slaveForResale);

            showNotification(`Bạn đã bán nô lệ ${slaveToSell.name} với giá ${sellPrice.toLocaleString()}.`, 'success');
            return newKb;
        });
    }, [setKnowledgeBase, showNotification]);

    const handleStartSlaveAuction = slaveAuctionActions.handleStartSlaveAuction;
    const handlePlayerSlaveAuctionAction = slaveAuctionActions.handlePlayerSlaveAuctionAction;
    const handleSlaveAuctioneerCall = slaveAuctionActions.handleSlaveAuctioneerCall;
    const handleSkipSlaveAuctionItem = slaveAuctionActions.handleSkipSlaveAuctionItem;

    const handleStartBreakthroughCombat = useCallback(async () => {
        setIsLoadingApi(true);
        
        const pStats = knowledgeBase.playerStats;
        const numAllies = knowledgeBase.combatCompanionIds ? knowledgeBase.combatCompanionIds.length : 0;
        const totalBosses = 1 + numAllies; // 1 base + 1 per ally

        const newOpponents: NPC[] = [];
        const newOpponentIds: string[] = [];

        for (let i = 0; i < totalBosses; i++) {
            const bossStats: Partial<PlayerStats> = {
                sinhLuc: Math.floor(pStats.maxSinhLuc * 1.3),
                maxSinhLuc: Math.floor(pStats.maxSinhLuc * 1.3),
                linhLuc: Math.floor(pStats.maxLinhLuc * 2),
                maxLinhLuc: Math.floor(pStats.maxLinhLuc * 2),
                sucTanCong: Math.floor(pStats.sucTanCong * 1.2),
            };

            const lightningSkill = GameTemplates.COMBAT_MODE_SKILLS.find(s => s.name === 'combat Lôi Long Giáng Thế') 
                || GameTemplates.COMBAT_MODE_SKILLS.find(s => s.name === 'combat Lạc Lôi Thuật');
            
            const bossSkills: Skill[] = [];
            if (lightningSkill) {
                bossSkills.push({
                    id: `boss-skill-${i}-${Date.now()}`,
                    name: lightningSkill.name,
                    description: lightningSkill.description,
                    skillType: GameTemplates.SkillType.LINH_KI,
                    manaCost: lightningSkill.mpCost,
                    baseDamage: lightningSkill.effect.basePower || 50,
                    cooldown: 2,
                    currentCooldown: 0,
                    proficiency: 100,
                    maxProficiency: 100,
                    proficiencyTier: 'Viên Mãn',
                    detailedEffect: JSON.stringify(lightningSkill.effect),
                    effect: lightningSkill.effect,
                    damageMultiplier: 0,
                    healingAmount: 0,
                    healingMultiplier: 0,
                });
            } else {
                bossSkills.push({
                    id: `boss-skill-fallback-${i}-${Date.now()}`,
                    name: "combat Lôi Kích",
                    description: "Tấn công bằng sấm sét.",
                    skillType: GameTemplates.SkillType.LINH_KI,
                    manaCost: 10,
                    baseDamage: 50,
                    cooldown: 1,
                    currentCooldown: 0,
                    proficiency: 100,
                    maxProficiency: 100,
                    proficiencyTier: 'Viên Mãn',
                    detailedEffect: "Gây sát thương lôi hệ",
                    effect: { type: 'DAMAGE_HP', basePower: 50, element: 'thunder', target: 'single_enemy' },
                    damageMultiplier: 0,
                    healingAmount: 0,
                    healingMultiplier: 0,
                });
            }

            const bossId = `tribulation-boss-${i}-${Date.now()}`;
            const suffix = i === 0 ? "(Chủ)" : `(Ảnh ${i})`;
            
            const boss: NPC = {
                id: bossId,
                name: `Lôi Kiếp Hóa Thân ${suffix}`,
                gender: "Khác",
                race: "Thiên Đạo",
                description: `Sự phẫn nộ của trời đất ngưng tụ thành hình người, tương ứng với chấp niệm của ${i === 0 ? 'bạn' : 'đồng minh'}.`,
                affinity: -100,
                realm: "Thiên Kiếp",
                tuChat: "Thần Phẩm",
                stats: bossStats,
                skills: bossSkills,
                personalityTraits: ["Hủy Diệt", "Vô Tình"],
                relationshipToPlayer: "Thử Thách Sinh Tử",
                avatarUrl: "https://res.cloudinary.com/dropcqgvd/image/upload/v1750815171/190.png"
            };

            newOpponents.push(boss);
            newOpponentIds.push(bossId);
        }

        setKnowledgeBase(prev => {
            const newKb = JSON.parse(JSON.stringify(prev));
            newKb.discoveredNPCs.push(...newOpponents);
            newKb.pendingCombat = {
                opponentIds: newOpponentIds,
                surrenderedNpcIds: []
            };
            newKb.pendingBreakthrough = {
                targetRealm: "Next Level", 
                requirements: "Victory"
            };
            newKb.playerStats.isInCombat = true; 
            return newKb;
        });

        showNotification(`Thiên kiếp giáng lâm! ${totalBosses} Lôi Kiếp Hóa Thân đã xuất hiện!`, "warning");
        setCurrentScreen(GameScreen.Combat);
        setIsLoadingApi(false);

    }, [knowledgeBase.playerStats, knowledgeBase.combatCompanionIds, setKnowledgeBase, setCurrentScreen, setIsLoadingApi, showNotification]);

    const handleFreePerson = useCallback(async (personId: string, personType: 'prisoner' | 'slave' | 'wife') => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb));
            let personArray: (Prisoner[] | Slave[] | Wife[]);
            let personIndex = -1;
            
            if (personType === 'prisoner') {
                personArray = newKb.prisoners;
                personIndex = newKb.prisoners.findIndex((p: { id: string; }) => p.id === personId);
            } else if (personType === 'slave') {
                personArray = newKb.slaves;
                personIndex = newKb.slaves.findIndex((s: { id: string; }) => s.id === personId);
            } else {
                 personArray = newKb.wives;
                 personIndex = newKb.wives.findIndex((w: { id: string; }) => w.id === personId);
            }
            
            if (personIndex === -1) {
                showNotification("Không tìm thấy người để trả tự do.", "error");
                return prevKb;
            }
            
            const [freedPerson] = personArray.splice(personIndex, 1) as any[];
            
            const { entityType, willpower, obedience, resistance, equippedItems, skills, ...baseNpcData } = freedPerson;
            const newNpc: NPC = {
                ...baseNpcData,
                relationshipToPlayer: 'Người quen cũ',
                affinity: Math.max(freedPerson.affinity, 10),
                locationId: newKb.currentLocationId,
                skills: skills || [],
            };
            
            newKb.discoveredNPCs.push(newNpc);
            
            if (newKb.combatCompanionIds) {
                newKb.combatCompanionIds = newKb.combatCompanionIds.filter((id: string) => id !== personId);
            }
            
            const message = `Bạn đã trả tự do cho ${newNpc.name}. Khuôn mặt họ thoáng chút ngỡ ngàng, rồi cúi đầu thật sâu trước bạn. "Đa tạ ân nhân tái tạo." Nói rồi, họ quay lưng, hòa vào dòng người, bắt đầu một cuộc đời mới.`;
            
            addMessageAndUpdateState(
                [{ id: `freed-${newNpc.id}`, type: 'system', content: message, timestamp: Date.now(), turnNumber: newKb.playerStats.turn }],
                newKb
            );
            
            showNotification(`${newNpc.name} đã được tự do.`, "success");
            
            return newKb;
        });
    }, [setKnowledgeBase, showNotification, addMessageAndUpdateState]);
    
    const onStartDebugCombat = useCallback(() => {
        showNotification("Đang tạo trận chiến thử...", 'info');
        setKnowledgeBase(prev => {
            const newKb = JSON.parse(JSON.stringify(prev)) as KnowledgeBase;

            const combatLocationId = 'debug-combat-location';
            // Ensure the debug location exists
            if (!newKb.discoveredLocations.some(l => l.id === combatLocationId)) {
                newKb.discoveredLocations.push({
                    id: combatLocationId,
                    name: "Bãi đất hoang",
                    description: "Một bãi đất trống thích hợp để tỉ thí.",
                    visited: true
                });
            }
            newKb.currentLocationId = combatLocationId;

            // --- HELPER: Random Skill Picker ---
            const pickRandomSkills = (count: number, idPrefix: string): Skill[] => {
                const allSkills = GameTemplates.COMBAT_MODE_SKILLS;
                // Fisher-Yates shuffle for randomness
                const shuffled = [...allSkills];
                for (let i = shuffled.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                }
                
                const selectedTemplates = shuffled.slice(0, count);
                
                return selectedTemplates.map(template => ({
                    id: `${idPrefix}-${template.name.replace(/\s/g, '-')}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                    name: template.name,
                    description: template.description,
                    skillType: GameTemplates.SkillType.LINH_KI, // Assuming most are combat skills
                    manaCost: template.mpCost,
                    baseDamage: template.effect.type === 'DAMAGE_HP' ? (template.effect.basePower || 0) : 0,
                    healingAmount: template.effect.type === 'HEAL_HP' ? (template.effect.basePower || 0) : 0,
                    damageMultiplier: 0,
                    healingMultiplier: 0,
                    cooldown: 0, // Basic offline cooldown
                    currentCooldown: 0,
                    proficiency: 50, // Average proficiency
                    maxProficiency: 100,
                    proficiencyTier: 'Sơ Nhập',
                    detailedEffect: JSON.stringify(template.effect),
                    effect: template.effect
                }));
            };

            // --- HELPER: Create Random Stats ---
            const createRandomStats = (realm: string): Partial<PlayerStats> => {
                // Base stats for "Luyện Khí" roughly
                const hpBase = 2000 + Math.floor(Math.random() * 2000); // 2000 - 4000
                const mpBase = 1000 + Math.floor(Math.random() * 1000);
                const atkBase = 20 + Math.floor(Math.random() * 30);    // 20 - 50
                
                return {
                    ...DEFAULT_PLAYER_STATS,
                    sinhLuc: hpBase,
                    maxSinhLuc: hpBase,
                    linhLuc: mpBase,
                    maxLinhLuc: mpBase,
                    sucTanCong: atkBase,
                    realm: realm,
                };
            };

            // --- 1. PLAYER SETUP ---
            // Give player 4 random skills + Phoenix Tears
            const playerSkills = pickRandomSkills(4, 'player');
            newKb.playerSkills = playerSkills;

            // Give player Phoenix Tears (useful for testing revive/heal)
            const phoenixItemTemplate = GameTemplates.COMBAT_MODE_ITEMS.find(i => i.name === 'combat Phượng Hoàng Lệ');
            if (phoenixItemTemplate) {
                const existingItem = newKb.inventory.find(i => i.name === phoenixItemTemplate.name);
                if (existingItem) {
                    existingItem.quantity = 10;
                } else {
                    newKb.inventory.push({
                        id: `debug-item-phoenix-${Date.now()}`,
                        name: phoenixItemTemplate.name,
                        description: phoenixItemTemplate.description,
                        category: GameTemplates.ItemCategory.POTION,
                        quantity: 10,
                        rarity: GameTemplates.ItemRarity.QUY_BAU,
                        effect: phoenixItemTemplate.effect,
                        value: 100,
                    } as any);
                }
            }
            
            // Update Player Stats for Combat
            const playerCombatStats = createRandomStats("Luyện Khí Đỉnh Phong");
            newKb.playerStats.sinhLuc = playerCombatStats.sinhLuc!;
            newKb.playerStats.maxSinhLuc = playerCombatStats.maxSinhLuc!;
            newKb.playerStats.linhLuc = playerCombatStats.linhLuc!;
            newKb.playerStats.maxLinhLuc = playerCombatStats.maxLinhLuc!;
            newKb.playerStats.sucTanCong = playerCombatStats.sucTanCong!;


            // --- 2. ENEMY SETUP ---
            const enemyCount = Math.floor(Math.random() * 3) + 1; // 1 to 3 enemies
            const enemyPrefixes = ["Hắc Phong", "Bạch Cốt", "Huyết Ma", "Âm Sát", "Độc Long"];
            const enemyRoles = ["Đao Khách", "Kiếm Sĩ", "Pháp Sư", "Sát Thủ", "Cuồng Chiến"];
            const enemyIds: string[] = [];

            for (let i = 1; i <= enemyCount; i++) {
                const prefix = enemyPrefixes[Math.floor(Math.random() * enemyPrefixes.length)];
                const role = enemyRoles[Math.floor(Math.random() * enemyRoles.length)];
                const name = `${prefix} ${role} ${i}`;
                
                const enemyId = `debug-enemy-${i}-${Date.now()}`;
                const skills = pickRandomSkills(3, `enemy${i}`); // 3 skills per enemy
                const stats = createRandomStats("Trúc Cơ Sơ Kỳ");

                const enemy: NPC = {
                    id: enemyId,
                    name: name,
                    gender: Math.random() > 0.5 ? "Nam" : "Nữ",
                    race: "Nhân Tộc",
                    description: "Một kẻ địch nguy hiểm xuất hiện trong trận chiến thử nghiệm.",
                    affinity: -100,
                    realm: stats.realm!,
                    tuChat: "Trung Đẳng",
                    stats: stats,
                    skills: skills,
                    personalityTraits: ["Hung hãn", "Tham lam"],
                    locationId: combatLocationId,
                };
                newKb.discoveredNPCs.push(enemy);
                enemyIds.push(enemyId);
            }

            // --- 3. ALLY SETUP ---
            const allyCount = Math.floor(Math.random() * 3); // 0 to 2 allies
            const allyNames = ["Tiểu Lan", "Lão Trương", "Mộ Dung", "Lý Tầm Hoan", "Kiều Phong"];
            const allyIds: string[] = [];

            for (let i = 1; i <= allyCount; i++) {
                const name = allyNames[Math.floor(Math.random() * allyNames.length)] + ` ${i}`;
                const allyId = `debug-ally-${i}-${Date.now()}`;
                const skills = pickRandomSkills(3, `ally${i}`);
                const stats = createRandomStats("Luyện Khí Hậu Kỳ");

                const ally: NPC = {
                    id: allyId,
                    name: name,
                    gender: Math.random() > 0.5 ? "Nam" : "Nữ",
                    race: "Nhân Tộc",
                    description: "Một người bạn đồng hành đáng tin cậy.",
                    affinity: 80,
                    realm: stats.realm!,
                    tuChat: "Thượng Đẳng",
                    stats: stats,
                    skills: skills,
                    personalityTraits: ["Trung thành", "Dũng cảm"],
                    locationId: combatLocationId,
                };
                newKb.discoveredNPCs.push(ally);
                allyIds.push(allyId);
            }
            
            // Set allies
            newKb.combatCompanionIds = allyIds;

            // --- 4. SET COMBAT STATE ---
            newKb.combatMode = 'offline';
            newKb.playerStats.isInCombat = true;
            newKb.pendingCombat = {
                opponentIds: enemyIds,
                surrenderedNpcIds: []
            };
            
            return newKb;
        });
    
        setTimeout(() => {
            setCurrentScreen(GameScreen.Combat);
        }, 50);
    
    }, [setKnowledgeBase, setCurrentScreen, showNotification]);

  // FIX: Implemented the missing handleStartChallenge function.
  const handleStartChallenge = useCallback(async (target: NPC | Wife | Slave | Prisoner) => {
    if (isLoadingApi) return;
    setIsLoadingApi(true);
    resetApiError();
    showNotification(`Bạn đang khiêu chiến ${target.name}...`, 'info');

    try {
        const response = await judgeChallengeConsequences(
            knowledgeBase,
            target,
            (prompt) => setSentPromptsLog(prev => [prompt, ...prev].slice(0, 10))
        );
        
        const { newKb, systemMessagesFromTags } = await performTagProcessing(
            knowledgeBase,
            response.tags,
            knowledgeBase.playerStats.turn,
            setKnowledgeBase,
            logNpcAvatarPromptCallback
        );
        
        addMessageAndUpdateState(systemMessagesFromTags, newKb, () => {
            // If pendingCombat is set by the tags, switch to the combat screen
            if (newKb.pendingCombat) {
                setCurrentScreen(GameScreen.Combat);
            }
        });

    } catch (e) {
        const errorMsg = e instanceof Error ? e.message : "Lỗi khi xử lý khiêu chiến.";
        setApiErrorWithTimeout(errorMsg);
    } finally {
        setIsLoadingApi(false);
    }
  }, [knowledgeBase, isLoadingApi, setIsLoadingApi, resetApiError, showNotification, setSentPromptsLog, addMessageAndUpdateState, setCurrentScreen, setApiErrorWithTimeout, setKnowledgeBase, logNpcAvatarPromptCallback]);
  
  const handlePlayerAction = useCallback(async (action: string, isChoice: boolean, inputType: PlayerActionInputType, responseLength: ResponseLength) => {
    const kb = knowledgeBase;
    const turn = kb.playerStats.turn + 1;

    // Condition 1: Dungeon Crawl Timeout -> Hunted State
    const playerInDungeon = kb.dungeonCrawlState?.isActive && (kb.currentLocationId === kb.dungeonCrawlState.dungeonLocationId || kb.discoveredLocations.find(l => l.id === kb.currentLocationId)?.parentLocationId === kb.dungeonCrawlState.dungeonLocationId);

    if (kb.dungeonCrawlState?.isActive && !playerInDungeon && turn > kb.dungeonCrawlState.startTurn + 100) {
        setIsLoadingApi(true);
        resetApiError();
        showNotification("Thế giới rung chuyển! Thảm họa đã ập đến...", 'error');

        let newKb = JSON.parse(JSON.stringify(kb));
        const dungeonName = newKb.dungeonCrawlState.dungeonName;
        newKb.dungeonCrawlState = null;
        
        newKb.huntedState = {
            isActive: true,
            reason: `Bị đổ tội là nguyên nhân khiến thảm họa từ ${dungeonName} được giải phóng.`,
            lastAttackTurn: turn
        };
        
        newKb.discoveredFactions.forEach((f: any) => f.playerReputation = -100);
        
        const lore: WorldLoreEntry = {
            id: `lore-catastrophe-${Date.now()}`,
            title: `Thảm Họa Từ ${dungeonName}`,
            content: `Một luồng ma khí ngút trời bốc lên từ ${dungeonName}, nhuộm đen cả một vùng trời. Một thảm họa đã được giải phóng! Vì ${newKb.worldConfig?.playerName} đã biết về bí cảnh nhưng không tham gia ngăn chặn, mọi tội lỗi đều đổ lên đầu họ.`
        };
        newKb.worldLore.push(lore);

        const systemMessage: GameMessage = {
            id: `catastrophe-${Date.now()}`,
            type: 'system',
            content: `*** BÁO ĐỘNG TOÀN THẾ GIỚI ***\n${lore.content}\nGiờ đây, bạn là kẻ thù của tất cả các phe phái!`,
            timestamp: Date.now(),
            turnNumber: turn
        };
        
        newKb.playerStats.turn = turn;
        addMessageAndUpdateState([systemMessage], newKb);
        setIsLoadingApi(false);
        return; // Override player action
    }

    // Condition 2: Hunted State Periodic Attack
    if (kb.huntedState?.isActive && turn > kb.huntedState.lastAttackTurn + 2) {
        setIsLoadingApi(true);
        resetApiError();

        let newKb = JSON.parse(JSON.stringify(kb));
        newKb.huntedState.lastAttackTurn = turn;
        
        const attacker1Name = "Sát Thủ Phe Phái";
        const attacker2Name = "Truy Nã Giả";
        // Create simple attacker tags
        const attackerTag1 = `[NPC: name="${attacker1Name}", description="Một kẻ được cử đi truy sát bạn, ánh mắt sắc lẹm.", realm="${kb.playerStats.realm}", affinity=-100]`;
        const attackerTag2 = `[NPC: name="${attacker2Name}", description="Một kẻ đeo mặt nạ, lẳng lặng rút vũ khí.", realm="${kb.playerStats.realm}", affinity=-100]`;
        const combatTag = `[BEGIN_COMBAT: opponentIds="${attacker1Name},${attacker2Name}"]`;
        
        const allTags = [attackerTag1, attackerTag2, combatTag];

        const narration = `Bạn đang đi thì cảm thấy sát khí ập đến! Hai bóng đen lao ra từ trong bóng tối, mục tiêu chính là bạn! "Kẻ bị truy nã, nộp mạng đi!"`;
        const narrationMessage: GameMessage = {
            id: `hunted-attack-${Date.now()}`,
            type: 'narration',
            content: narration,
            timestamp: Date.now(),
            turnNumber: turn
        };
        
        newKb.playerStats.turn = turn;

        const { newKb: kbAfterTags, systemMessagesFromTags } = await performTagProcessing(
            newKb, allTags, turn, setKnowledgeBase, logNpcAvatarPromptCallback
        );
        
        addMessageAndUpdateState([narrationMessage, ...systemMessagesFromTags], kbAfterTags, () => {
            setCurrentScreen(GameScreen.Combat);
        });

        setIsLoadingApi(false);
        return; // Override player action
    }
    
    // If no special conditions, fall back to the original game loop action
    return mainGameLoopActions.handlePlayerAction(action, isChoice, inputType, responseLength);
  }, [knowledgeBase, gameMessages, mainGameLoopActions, setIsLoadingApi, resetApiError, showNotification, addMessageAndUpdateState, setKnowledgeBase, logNpcAvatarPromptCallback, setCurrentScreen]);


  return {
    // FIX: Corrected access to properties on mainGameLoopActions which is an object.
    isSummarizingNextPageTransition: mainGameLoopActions.isSummarizingNextPageTransition,
    handleSetupComplete,
    handlePlayerAction, // Return the new wrapper function
    handleFindLocation: mainGameLoopActions.handleFindLocation,
    handleNonCombatDefeat,
    handleCombatEnd,
    handlePrisonerAction,
    handleCompanionAction,
    handleExitPrisonerScreen,
    handleExitCompanionScreen,
    handleTravelToLocation,
    ...auctionActions,
    ...slaveAuctionActions,
    ...cultivationActions,
    handleBuySlave,
    handleSellSlave,
    resetApiError: props.resetApiError,
    // FIX: Add missing functions to the return object.
    handleBuyPrisoner,
    handleSellPrisoner,
    // FIX: Add missing function to the return object to satisfy the context type.
    handleCreateMemoryFromLastTurn,
    handleStartBreakthroughCombat,
    handleFreePerson,
    onStartDebugCombat,
    // FIX: Added missing handleStartChallenge function to the return object.
    handleStartChallenge,
  };
};