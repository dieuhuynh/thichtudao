
// @FIX: Add React import to resolve namespace errors.
import React, { useState, useCallback } from 'react';
// @FIX: Added UIState to imports
import { KnowledgeBase, GameMessage, PlayerActionInputType, ResponseLength, GameScreen, FindLocationParams, UIState, StatusEffect } from '../../types';
import { VIETNAMESE, TURNS_PER_PAGE, AUTO_SAVE_INTERVAL_TURNS, MAX_AUTO_SAVE_SLOTS } from '../../constants';
import { generateNextTurn, summarizeTurnHistory, generateCityEconomy, generateGeneralSubLocations, findLocationWithAI, getApiSettings, summarizeChapter } from '../../services/geminiService';
import { generateEmbeddings } from '../../services/embeddingService';
import { performTagProcessing, addTurnHistoryEntryRaw, getMessagesForPage, calculateRealmBaseStats, calculateEffectiveStats, progressNpcCultivation, handleLevelUps, searchVectors, extractEntityContextsFromString, detectImplicitCombat } from '../../utils/gameLogicUtils';
// FIX: Import calculateWorldRealmBase directly to avoid re-export issues
import { calculateWorldRealmBase } from '../../utils/statsCalculationUtils';
import * as GameTemplates from '../../templates';

interface UseMainGameLoopProps {
  knowledgeBase: KnowledgeBase;
  setKnowledgeBase: React.Dispatch<React.SetStateAction<KnowledgeBase>>;
  gameMessages: GameMessage[];
  setGameMessages: React.Dispatch<React.SetStateAction<GameMessage[]>>; // Added for pruning
  addMessageAndUpdateState: (newMessages: GameMessage[], newKnowledgeBase: KnowledgeBase, callback?: () => void) => void;
  setRawAiResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  logSentPromptCallback: (prompt: string) => void;
  setSummarizationResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  showNotification: (message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  currentPageDisplay: number;
  setCurrentPageDisplay: React.Dispatch<React.SetStateAction<number>>;
  isAutoPlaying: boolean;
  setIsAutoPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  executeSaveGame: (kbToSave: KnowledgeBase, messagesToSave: GameMessage[], saveName: string, existingId: string | null, isAuto: boolean) => Promise<string | null>;
  logNpcAvatarPromptCallback: (prompt: string) => void;
  setIsLoadingApi: React.Dispatch<React.SetStateAction<boolean>>;
  setApiErrorWithTimeout: (message: string | null) => void;
  resetApiError: () => void;
  setSentEconomyPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedEconomyResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  setSentGeneralSubLocationPromptsLog: React.Dispatch<React.SetStateAction<string[]>>;
  setReceivedGeneralSubLocationResponsesLog: React.Dispatch<React.SetStateAction<string[]>>;
  handleNonCombatDefeat: (kbStateAtDefeat: KnowledgeBase, fatalNarration: string) => Promise<void>;
  setRetrievedRagContextLog: React.Dispatch<React.SetStateAction<string[]>>;
  // Added from props
  currentPageMessagesLog: string;
  previousPageSummaries: string[];
  lastNarrationFromPreviousPage?: string;
  uiState: UIState;
  setUiState: React.Dispatch<React.SetStateAction<UIState>>;
}
// @FIX: Add an empty export to prevent "Variable declaration list cannot be empty" error in some bundlers.
export {};
export const useMainGameLoop = ({
  knowledgeBase,
  setKnowledgeBase, 
  gameMessages,
  setGameMessages, // Added for pruning
  addMessageAndUpdateState,
  setRawAiResponsesLog,
  logSentPromptCallback,
  setSummarizationResponsesLog,
  showNotification,
  currentPageDisplay,
  setCurrentPageDisplay,
  isAutoPlaying,
  setIsAutoPlaying,
  executeSaveGame,
  logNpcAvatarPromptCallback,
  setIsLoadingApi,
  setApiErrorWithTimeout,
  resetApiError,
  setSentEconomyPromptsLog,
  setReceivedEconomyResponsesLog,
  setSentGeneralSubLocationPromptsLog,
  setReceivedGeneralSubLocationResponsesLog,
  handleNonCombatDefeat,
  setRetrievedRagContextLog,
  currentPageMessagesLog, // Destructure new prop
  previousPageSummaries, // Destructure new prop
  lastNarrationFromPreviousPage, // Destructure new prop
  uiState, // Destructure UI state
  setUiState, // Destructure UI state setter
}: UseMainGameLoopProps) => {

    const [isSummarizingNextPageTransition, setIsSummarizingNextPageTransition] = useState<boolean>(false);

    const logSummarizationResponseCallback = useCallback((response: string) => {
        setSummarizationResponsesLog(prev => [response, ...prev].slice(0, 10));
    }, [setSummarizationResponsesLog]);

    const handlePlayerAction = useCallback(async (
        action: string, 
        isChoice: boolean,
        inputType: PlayerActionInputType,
        responseLength: ResponseLength
    ) => {
        setIsLoadingApi(true);
        resetApiError();
        
        // State AT THE START of this turn's processing cycle
        let knowledgeBaseAtActionStart = JSON.parse(JSON.stringify(knowledgeBase));
        const gameMessagesAtActionStart = [...gameMessages];
        const turnOfPlayerAction = knowledgeBase.playerStats.turn + 1;

        // --- PHASE 2 UPDATE: Update Short-Term Memory (User Turn) ---
        if (!knowledgeBaseAtActionStart.currentTurnLog) {
            knowledgeBaseAtActionStart.currentTurnLog = [];
        }
        knowledgeBaseAtActionStart.currentTurnLog.push({ role: 'user', text: action });
        // -----------------------------------------------------------

        // --- IMPLICIT COMBAT SKIP LOGIC ---
        // If the user types an action while pendingCombat is active, they are ignoring the fight.
        // We clear the combat state and let the story proceed.
        if (knowledgeBaseAtActionStart.pendingCombat) {
            console.log("[Implicit Skip] Clearing pending combat due to player action.");
            knowledgeBaseAtActionStart.pendingCombat = null;
            // Reset UI state so the notice appears fresh next time
            setUiState(prev => ({ ...prev, pendingCombatNoticeHidden: false }));
            // Update the main state immediately (though the local `knowledgeBaseAtActionStart` is used for prompt gen)
            setKnowledgeBase(prev => ({ ...prev, pendingCombat: null }));
        }
        // ----------------------------------

        const playerActionMessage: GameMessage = {
            id: Date.now().toString() + Math.random(),
            type: 'player_action',
            content: action,
            timestamp: Date.now(),
            isPlayerInput: true,
            turnNumber: turnOfPlayerAction 
        };
        
        // --- RAG CONTEXT RETRIEVAL (HYBRID STRATEGY) ---
        let retrievedContext: string | undefined = undefined;
        const contextChunks = new Set<string>();
        const apiSettings = getApiSettings();
        const ragTopK = apiSettings.ragTopK ?? 10;

        if (knowledgeBase.ragVectorStore && knowledgeBase.ragVectorStore.vectors.length > 0 && ragTopK > 0) {
            try {
                // Step 1 & 2: Explicitly extract and add context for mentioned entities
                const explicitContexts = extractEntityContextsFromString(action, knowledgeBase);
                explicitContexts.forEach(ctx => contextChunks.add(ctx));
                
                // Step 3: Perform semantic search for broader context
                const queryEmbedding = await generateEmbeddings([action]);
                if (queryEmbedding && queryEmbedding.length > 0) {
                    const searchResults = searchVectors(queryEmbedding[0], knowledgeBase.ragVectorStore, ragTopK);
                    searchResults.forEach(ctx => contextChunks.add(ctx));
                }
            } catch (e) {
                console.error("Failed to generate embeddings or search for RAG context:", e);
                showNotification("Lỗi khi truy xuất ký ức (RAG).", 'error');
            }
        }
        
        if (contextChunks.size > 0) {
            retrievedContext = Array.from(contextChunks).join('\n---\n');
            setRetrievedRagContextLog(prev => [retrievedContext!, ...prev].slice(0, 10));
        }
        // --- END RAG ---

        try {
            // Use knowledgeBaseAtActionStart (which has combat cleared if applicable)
            const { response, rawText } = await generateNextTurn(
                knowledgeBaseAtActionStart, 
                action,
                inputType,
                responseLength,
                currentPageMessagesLog,
                previousPageSummaries,
                lastNarrationFromPreviousPage,
                retrievedContext, // Pass combined context to generateNextTurn
                logSentPromptCallback
            );
            setRawAiResponsesLog(prev => [rawText, ...prev].slice(0,50));
            
            let currentTurnKb = JSON.parse(JSON.stringify(knowledgeBaseAtActionStart));

            const { 
                newKb: kbAfterTags, 
                systemMessagesFromTags, 
                turnIncrementedByTag,
                realmChangedByTag, 
            } = await performTagProcessing(currentTurnKb, response.tags, turnOfPlayerAction, setKnowledgeBase, logNpcAvatarPromptCallback); 
            
            let finalKbForThisTurn = kbAfterTags;
            let systemMessagesForThisTurn = [...systemMessagesFromTags];
            
            // --- PHASE 2 UPDATE: Update Short-Term Memory (AI Turn) & Accumulate ---
            if (!finalKbForThisTurn.currentTurnLog) {
                finalKbForThisTurn.currentTurnLog = [];
            }
            finalKbForThisTurn.currentTurnLog.push({ role: 'model', text: response.narration });
            
            // NOTE: Removed Sliding Window slicing. 
            // currentTurnLog will now accumulate until the page ends and is summarized.
            // -------------------------------------------------------------------
            
            const locationBefore = knowledgeBaseAtActionStart.currentLocationId;
            const locationAfter = finalKbForThisTurn.currentLocationId;

            // Check for first visit to a major location to generate its sub-locations
            if (locationAfter && locationAfter !== locationBefore) {
                const targetLocationIndex = finalKbForThisTurn.discoveredLocations.findIndex((l: { id: any; }) => l.id === locationAfter);
                if (targetLocationIndex > -1) {
                    const targetLocation = finalKbForThisTurn.discoveredLocations[targetLocationIndex];
                    const isFirstVisit = !targetLocation.visited && !targetLocation.parentLocationId;

                    if (isFirstVisit) {
                        finalKbForThisTurn.discoveredLocations[targetLocationIndex].visited = true;
                        systemMessagesForThisTurn.push({ id: `gen-details-notice-${Date.now()}`, type: 'system', content: `Đang tạo chi tiết cho ${targetLocation.name}...`, timestamp: Date.now(), turnNumber: turnOfPlayerAction });

                        const generationPromises = [];

                        // Always generate general sub-locations on first visit to a main location
                        generationPromises.push(
                            generateGeneralSubLocations(
                                targetLocation,
                                finalKbForThisTurn,
                            )
                        );
                        
                        // Generate economy only for specific location types
                         const eligibleForEconomy = [
                            GameTemplates.LocationType.TOWN,
                            GameTemplates.LocationType.CITY,
                            GameTemplates.LocationType.CAPITAL
                         ].includes(targetLocation.locationType as any);

                        if (eligibleForEconomy) {
                            generationPromises.push(
                                generateCityEconomy(
                                    targetLocation,
                                    finalKbForThisTurn
                                )
                            );
                        }
                        
                        // Await all generations and process their tags
                        const allResponses = await Promise.all(generationPromises);
                        for (const parsedResponse of allResponses) {
                             const { newKb: kbAfterSubGenTags, systemMessagesFromTags: subGenSystemMessages } = await performTagProcessing(
                                finalKbForThisTurn, 
                                parsedResponse.tags, 
                                finalKbForThisTurn.playerStats.turn, 
                                setKnowledgeBase, 
                                logNpcAvatarPromptCallback
                            );
                            finalKbForThisTurn = kbAfterSubGenTags;
                            systemMessagesForThisTurn.push(...subGenSystemMessages);
                        }
                    }
                }
            }
            
            let manualTurnIncrementMessage: GameMessage | null = null;
            
            if (turnIncrementedByTag) {
                if (finalKbForThisTurn.playerStats.turn < turnOfPlayerAction) {
                    finalKbForThisTurn.playerStats.turn = turnOfPlayerAction;
                    manualTurnIncrementMessage = {
                        id: 'manual-fix-turn-' + Date.now(), type: 'system', 
                        content: `Hệ thống: Lượt chơi đã được điều chỉnh thành ${finalKbForThisTurn.playerStats.turn} (do AI tag không hợp lệ).`, 
                        timestamp: Date.now(), turnNumber: turnOfPlayerAction 
                    };
                }
            } else {
                finalKbForThisTurn.playerStats.turn = turnOfPlayerAction;
            }

            // Time of Day Progression on Turn Advance
            if (finalKbForThisTurn.playerStats.turn > knowledgeBaseAtActionStart.playerStats.turn) {
                let { day, month, year, timeOfDay } = finalKbForThisTurn.worldDate;
                
                const turnsPassed = finalKbForThisTurn.playerStats.turn - knowledgeBaseAtActionStart.playerStats.turn;

                for (let i = 0; i < turnsPassed; i++) {
                    if (timeOfDay === 'Sáng') {
                        timeOfDay = 'Chiều';
                    } else if (timeOfDay === 'Chiều') {
                        timeOfDay = 'Đêm';
                    } else { // It was 'Đêm'
                        timeOfDay = 'Sáng';
                        day += 1;
                        if (day > 30) {
                            day = 1;
                            month += 1;
                            if (month > 12) {
                                month = 1;
                                year += 1;
                            }
                        }
                    }
                }
                finalKbForThisTurn.worldDate = { day, month, year, timeOfDay };
            }
            
            const npcProgressionResult = progressNpcCultivation(finalKbForThisTurn);
            finalKbForThisTurn = npcProgressionResult.updatedKb;
            systemMessagesForThisTurn.push(...npcProgressionResult.systemMessages);

            const effectsToExpire: string[] = [];
            if (finalKbForThisTurn.playerStats.activeStatusEffects) {
                finalKbForThisTurn.playerStats.activeStatusEffects = finalKbForThisTurn.playerStats.activeStatusEffects
                    .map(effect => {
                        if (effect.durationTurns > 0) {
                            effect.durationTurns -= 1;
                            if (effect.durationTurns === 0) {
                                effectsToExpire.push(effect.name);
                            }
                        }
                        return effect;
                    })
                    .filter(effect => effect.durationTurns !== 0); 
                
                effectsToExpire.forEach(effectName => {
                    systemMessagesForThisTurn.push({
                        id: `status-effect-expired-${effectName}-${Date.now()}`, type: 'system',
                        content: VIETNAMESE.statusEffectRemoved(effectName),
                        timestamp: Date.now(), turnNumber: finalKbForThisTurn.playerStats.turn 
                    });
                });
            }

            // Centralized Level Up Check
            const levelUpResult = handleLevelUps(finalKbForThisTurn);
            finalKbForThisTurn = levelUpResult.updatedKb;
            systemMessagesForThisTurn.push(...levelUpResult.systemMessages);

            // Final effective stats calculation after all changes
            finalKbForThisTurn.playerStats = calculateEffectiveStats(finalKbForThisTurn.playerStats, finalKbForThisTurn.equippedItems, finalKbForThisTurn.inventory);

            finalKbForThisTurn.turnHistory = addTurnHistoryEntryRaw(
                knowledgeBaseAtActionStart.turnHistory || [],
                knowledgeBaseAtActionStart,
                gameMessagesAtActionStart
            );
            
            // Defeat Check
            if (finalKbForThisTurn.playerStats.sinhLuc <= 0) {
                const defeatMessages: GameMessage[] = [playerActionMessage];
                defeatMessages.push({
                    id: 'defeat-narration-' + Date.now(),
                    type: 'narration',
                    content: response.narration, 
                    timestamp: Date.now(), 
                    choices: [],
                    turnNumber: finalKbForThisTurn.playerStats.turn
                });
                if (response.systemMessage) {
                    defeatMessages.push({
                        id: 'defeat-sysmsg-' + Date.now(),
                        type: 'system',
                        content: response.systemMessage, 
                        timestamp: Date.now(), 
                        turnNumber: finalKbForThisTurn.playerStats.turn
                    });
                }
                defeatMessages.push(...systemMessagesForThisTurn.map(m => ({...m, turnNumber: finalKbForThisTurn.playerStats.turn })));
                
                addMessageAndUpdateState(defeatMessages, finalKbForThisTurn);
                
                await handleNonCombatDefeat(finalKbForThisTurn, response.narration);
                return;
            }


            finalKbForThisTurn.autoSaveTurnCounter = (finalKbForThisTurn.autoSaveTurnCounter + 1);
            if (finalKbForThisTurn.autoSaveTurnCounter >= AUTO_SAVE_INTERVAL_TURNS) {
                finalKbForThisTurn.autoSaveTurnCounter = 0;
                const autoSaveSlot = finalKbForThisTurn.currentAutoSaveSlotIndex;
                const autoSaveName = `Auto Save Slot ${autoSaveSlot + 1}`;
                const existingAutoSaveId = finalKbForThisTurn.autoSaveSlotIds[autoSaveSlot];
                
                const messagesForAutoSave = [...gameMessagesAtActionStart, playerActionMessage, ...systemMessagesForThisTurn];
                 if (response.narration) {
                    messagesForAutoSave.push({
                        id: `narration-autosave-${Date.now()}`, type: 'narration', content: response.narration,
                        timestamp: Date.now(), choices: response.choices, turnNumber: finalKbForThisTurn.playerStats.turn
                    });
                }
                if (response.systemMessage) {
                    messagesForAutoSave.push({
                        id: `sysmsg-autosave-${Date.now()}`, type: 'system', content: response.systemMessage,
                        timestamp: Date.now(), turnNumber: finalKbForThisTurn.playerStats.turn
                    });
                }


                executeSaveGame(finalKbForThisTurn, messagesForAutoSave, autoSaveName, existingAutoSaveId, true)
                    .then(savedId => {
                        if (savedId) {
                            setKnowledgeBase(prevKb => { 
                                const newKbWithAutoSaveId = JSON.parse(JSON.stringify(prevKb));
                                newKbWithAutoSaveId.autoSaveSlotIds[autoSaveSlot] = savedId;
                                newKbWithAutoSaveId.currentAutoSaveSlotIndex = (autoSaveSlot + 1) % MAX_AUTO_SAVE_SLOTS;
                                return newKbWithAutoSaveId;
                            });
                        }
                    });
            }

            const newMessagesForThisCycle: GameMessage[] = [playerActionMessage];
            newMessagesForThisCycle.push({
                id: Date.now().toString() + Math.random(), type: 'narration', content: response.narration,
                timestamp: Date.now(), choices: response.choices, turnNumber: finalKbForThisTurn.playerStats.turn 
            });
            if (response.systemMessage) {
              newMessagesForThisCycle.push({
                id: Date.now().toString() + Math.random(), type: 'system', content: response.systemMessage,
                timestamp: Date.now(), turnNumber: finalKbForThisTurn.playerStats.turn
              });
            }
            systemMessagesForThisTurn.forEach(msg => msg.turnNumber = finalKbForThisTurn.playerStats.turn);
            newMessagesForThisCycle.push(...systemMessagesForThisTurn); 

            if (manualTurnIncrementMessage) { 
                manualTurnIncrementMessage.turnNumber = finalKbForThisTurn.playerStats.turn;
                newMessagesForThisCycle.push(manualTurnIncrementMessage);
            }
            
            const turnCompleted = finalKbForThisTurn.playerStats.turn; 
            const shouldSummarizeAndPaginateNow = 
                turnCompleted > 0 &&
                turnCompleted % TURNS_PER_PAGE === 0 &&
                turnCompleted > (finalKbForThisTurn.lastSummarizedTurn || 0);

            // --- REFACTORED PAGINATION LOGIC ---
            if (shouldSummarizeAndPaginateNow) {
                // Step 1: Display the final narration for the current page first.
                addMessageAndUpdateState(newMessagesForThisCycle, finalKbForThisTurn);
                setIsLoadingApi(false); // Temporarily unlock UI to show narration

                // Step 2: Begin the delayed, sequential pagination process.
                const startDelayedPagination = async () => {
                    try {
                        const allMessagesBeforePruning = [...gameMessagesAtActionStart, ...newMessagesForThisCycle];
                        let kbForSummary = JSON.parse(JSON.stringify(finalKbForThisTurn));
                        const pageToSummarize = Math.floor(turnCompleted / TURNS_PER_PAGE);

                        // Delay 1: Wait before showing spinner and flipping page
                        await new Promise(resolve => setTimeout(resolve, 5000));
                        setIsSummarizingNextPageTransition(true);

                        const newPageNumber = pageToSummarize + 1;
                        const nextPageStartTurn = turnCompleted + 1;
                        
                        if (!kbForSummary.currentPageHistory) kbForSummary.currentPageHistory = [1];
                        if (!kbForSummary.currentPageHistory.includes(nextPageStartTurn)) {
                            kbForSummary.currentPageHistory.push(nextPageStartTurn);
                        }
                        
                        setKnowledgeBase(kbForSummary);
                        setCurrentPageDisplay(newPageNumber);

                        // Delay 2: Wait before starting page summarization
                        await new Promise(resolve => setTimeout(resolve, 5000));

                        const startTurnOfSummaryPage = (pageToSummarize - 1) * TURNS_PER_PAGE + 1;
                        const endTurnOfSummaryPage = turnCompleted;
                        const actualMessagesToSummarize = allMessagesBeforePruning.filter(
                            msg => msg.turnNumber >= startTurnOfSummaryPage && msg.turnNumber <= endTurnOfSummaryPage
                        );
                        
                        const summaryResult = await summarizeTurnHistory(
                            actualMessagesToSummarize, kbForSummary.worldConfig!.theme, kbForSummary.worldConfig!.playerName,
                            kbForSummary.worldConfig!.genre, kbForSummary.worldConfig!.customGenreName,
                            logSentPromptCallback, logSummarizationResponseCallback
                        );
                        
                        let summary = summaryResult.processedSummary;
                        if (!kbForSummary.pageSummaries) kbForSummary.pageSummaries = {};
                        kbForSummary.pageSummaries[pageToSummarize] = summary;
                        kbForSummary.lastSummarizedTurn = turnCompleted;
                        
                        // NEW: Clear Short-term log as it is now summarized for this page
                        // The next turn will start accumulating a fresh log for the next page.
                        kbForSummary.currentTurnLog = [];

                        const isChapterEnd = pageToSummarize > 0 && pageToSummarize % 3 === 0;
                        if (isChapterEnd) {
                             // Delay 3: Wait before starting chapter summarization
                            await new Promise(resolve => setTimeout(resolve, 5000));

                            const summary1 = kbForSummary.pageSummaries[pageToSummarize - 2];
                            const summary2 = kbForSummary.pageSummaries[pageToSummarize - 1];
                            const summary3 = kbForSummary.pageSummaries[pageToSummarize];

                            if (summary1 && summary2 && summary3) {
                                const chapterNumber = pageToSummarize / 3;
                                const chapterSummary = await summarizeChapter([summary1, summary2, summary3], chapterNumber, logSentPromptCallback, logSummarizationResponseCallback);
                                kbForSummary.pageSummaries[pageToSummarize] = `CHAPTER_SUMMARY::${chapterSummary}`;
                                delete kbForSummary.pageSummaries[pageToSummarize - 1];
                                delete kbForSummary.pageSummaries[pageToSummarize - 2];
                            }
                        }
                        
                        const pageToDelete = newPageNumber - 3;
                        if (pageToDelete > 0) {
                            const startTurnToDelete = (pageToDelete - 1) * TURNS_PER_PAGE + 1;
                            const endTurnToDelete = pageToDelete * TURNS_PER_PAGE;
                            kbForSummary.turnHistory = kbForSummary.turnHistory.map((entry: { turnNumber: number; }) => {
                                if (entry.turnNumber >= startTurnToDelete && entry.turnNumber <= endTurnToDelete) {
                                    return { ...entry, gameMessagesSnapshot: [], gameMessagesDelta: undefined };
                                }
                                return entry;
                            });
                            const prunedMessages = allMessagesBeforePruning.filter(msg => msg.turnNumber > endTurnToDelete);
                            setGameMessages(prunedMessages);
                        }
                        
                        setKnowledgeBase(kbForSummary);

                    } catch (summaryError) {
                        console.error("Error during delayed pagination process:", summaryError);
                        showNotification(`Lỗi khi tóm tắt hoặc chuyển trang: ${summaryError instanceof Error ? summaryError.message : ''}`, 'error');
                    } finally {
                        setIsSummarizingNextPageTransition(false);
                    }
                };

                startDelayedPagination();
                return; // Exit the function as the async process will handle the rest
            
            } else {
                 // Normal turn, not a page transition
                addMessageAndUpdateState(newMessagesForThisCycle, finalKbForThisTurn);
                setIsLoadingApi(false);
            }

        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : String(err);
            setApiErrorWithTimeout(errorMsg);
            console.error(err);
            
            if (isAutoPlaying) {
                setIsAutoPlaying(false); 
                showNotification(VIETNAMESE.autoPlayStoppedOnError, 'warning');
            }
            setIsLoadingApi(false); // Ensure loading is stopped on error
            throw err; // Propagate error so UI can retain input
        }
    }, [
        knowledgeBase, gameMessages, currentPageDisplay, addMessageAndUpdateState, setKnowledgeBase,
        logSentPromptCallback, setRawAiResponsesLog, setApiErrorWithTimeout, showNotification,
        setCurrentPageDisplay, isAutoPlaying, setIsAutoPlaying, executeSaveGame,
        setSummarizationResponsesLog, setIsLoadingApi, logNpcAvatarPromptCallback, setSentEconomyPromptsLog, 
        setReceivedEconomyResponsesLog, setSentGeneralSubLocationPromptsLog, setReceivedGeneralSubLocationResponsesLog,
        resetApiError, logSummarizationResponseCallback, handleNonCombatDefeat, setRetrievedRagContextLog,
        setGameMessages, // Added missing dep
        currentPageMessagesLog, 
        previousPageSummaries, 
        lastNarrationFromPreviousPage,
        setUiState // Added missing dep
    ]);

        const handleFindLocation = useCallback(async (params: FindLocationParams) => {
            setIsLoadingApi(true);
            resetApiError();
            showNotification(VIETNAMESE.findingLocationMessage, 'info');
    
            try {
                const { response: { narration, tags } } = await findLocationWithAI(
                    knowledgeBase, 
                    params,
                    currentPageMessagesLog,
                    previousPageSummaries,
                    lastNarrationFromPreviousPage,
                    (prompt) => setSentGeneralSubLocationPromptsLog(prev => [prompt, ...prev].slice(0, 10))
                );
    
                const { newKb: kbAfterTags, systemMessagesFromTags } = await performTagProcessing(
                    knowledgeBase,
                    tags,
                    knowledgeBase.playerStats.turn, // This action doesn't advance the turn
                    setKnowledgeBase,
                    logNpcAvatarPromptCallback
                );
    
                const narrationMessage: GameMessage = {
                    id: 'find-location-narration-' + Date.now(),
                    type: 'system',
                    content: narration,
                    timestamp: Date.now(),
                    turnNumber: knowledgeBase.playerStats.turn
                };
    
                addMessageAndUpdateState([narrationMessage, ...systemMessagesFromTags], kbAfterTags);
    
            } catch (err) {
                const errorMsg = err instanceof Error ? err.message : String(err);
                setApiErrorWithTimeout(errorMsg);
                showNotification(VIETNAMESE.errorFindingLocation + `: ${errorMsg}`, 'error');
            } finally {
                setIsLoadingApi(false);
            }
    
        }, [
            knowledgeBase, 
            setIsLoadingApi, 
            resetApiError, 
            showNotification, 
            addMessageAndUpdateState, 
            setKnowledgeBase, 
            logNpcAvatarPromptCallback, 
            setSentGeneralSubLocationPromptsLog, 
            setApiErrorWithTimeout,
            currentPageMessagesLog, 
            previousPageSummaries, 
            lastNarrationFromPreviousPage
        ]);

    return {
        handlePlayerAction,
        isSummarizingNextPageTransition,
        handleFindLocation,
    };
};
