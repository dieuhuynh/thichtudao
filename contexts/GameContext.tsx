import React, { createContext, ReactNode, useRef, useState, useCallback, useEffect, useMemo } from 'react';
import * as jsonpatch from 'fast-json-patch';
import pako from 'pako';
import { GameScreen, KnowledgeBase, GameMessage, WorldSettings, PlayerStats, ApiConfig, SaveGameData, StorageType, SaveGameMeta, RealmBaseStatDefinition, TurnHistoryEntry, StyleSettings, PlayerActionInputType, EquipmentSlotId, Item as ItemType, NPC, GameLocation, ResponseLength, StorageSettings, FindLocationParams, Skill, Prisoner, Wife, Slave, CombatEndPayload, AuctionSlave, CombatDispositionMap, YeuThu, CombatMode, OfflineCombatSkill, OfflineCombatItem, Item, UIState } from '../types';
import { INITIAL_KNOWLEDGE_BASE, VIETNAMESE, APP_VERSION, MAX_AUTO_SAVE_SLOTS, TURNS_PER_PAGE, DEFAULT_TIERED_STATS, KEYFRAME_INTERVAL, EQUIPMENT_SLOTS_CONFIG, DEFAULT_WORLD_SETTINGS, DEFAULT_PLAYER_STATS, MAX_COMBAT_COMPANIONS } from '../constants';
import { saveGameToIndexedDB, loadGamesFromIndexedDB, loadSpecificGameFromIndexedDB, deleteGameFromIndexedDB, importGameToIndexedDB, resetDBConnection as resetIndexedDBConnection } from '../services/indexedDBService';
import * as GameTemplates from '../templates';
import { useAppInitialization } from '../hooks/useAppInitialization';
import { useGameNotifications, NotificationState } from '../hooks/useGameNotifications';
import { useGameData } from '../hooks/useGameData';
import { useGameActions } from '../hooks/useGameActions';
import { useGameplayModals, GameEntity, GameEntityType } from '../hooks/useGameplayModals';
import { useGameplayPanels } from '../hooks/useGameplayPanels';
import { calculateTotalPages, getMessagesForPage, performTagProcessing, handleLevelUps, progressNpcCultivation, calculateEffectiveStats, reconstructSnapshotsForExport, processCoreMemoryAdd } from '../utils/gameLogicUtils'; 
import { summarizeTurnHistory, getApiSettings as getGeminiApiSettings, countTokens, generateCraftedItemViaAI, generateDefeatConsequence, summarizePrisonerInteraction, summarizeCompanionInteraction, generateImageUnified } from '../services/geminiService'; 
import { uploadImageToCloudinary } from '../services/cloudinaryService';
import { isValidImageUrl } from '../utils/imageValidationUtils';

// ... (GameContextType interface remains the same)
export interface GameContextType {
    // State
    currentScreen: GameScreen;
    knowledgeBase: KnowledgeBase;
    gameMessages: GameMessage[];
    styleSettings: StyleSettings;
    storageSettings: StorageSettings;
    isInitialLoading: boolean;
    storageInitError: string | null;
    notification: NotificationState | null;
    apiError: string | null;
    isLoadingApi: boolean;
    isSummarizingNextPageTransition: boolean;
    isAutoPlaying: boolean;
    isSavingGame: boolean;
    isAutoSaving: boolean;
    isSummarizingOnLoad: boolean;
    isCraftingItem: boolean;
    isUploadingAvatar: boolean;
    isCultivating: boolean;
    isReaderMode: boolean; // From useGameplayPanels
    isCharPanelOpen: boolean; // From useGameplayPanels
    isQuestsPanelOpen: boolean; // From useGameplayPanels
    isWorldPanelOpen: boolean; // From useGameplayPanels
    showDebugPanel: boolean; // From useGameplayPanels
    isJourneyLogOpen: boolean; 
    rawAiResponsesLog: string[];
    sentPromptsLog: string[];
    sentEconomyPromptsLog: string[];
    receivedEconomyResponsesLog: string[];
    sentGeneralSubLocationPromptsLog: string[];
    receivedGeneralSubLocationResponsesLog: string[];
    latestPromptTokenCount: number | string | null;
    summarizationResponsesLog: string[];
    sentCraftingPromptsLog: string[];
    receivedCraftingResponsesLog: string[];
    sentNpcAvatarPromptsLog: string[];
    sentCultivationPromptsLog: string[];
    receivedCultivationResponsesLog: string[];
    prisonerInteractionLog: string[];
    companionInteractionLog: string[];
    sentPrisonerPromptsLog: string[];
    receivedPrisonerResponsesLog: string[];
    sentCompanionPromptsLog: string[];
    receivedCompanionResponsesLog: string[];
    retrievedRagContextLog: string[];
    // New log states
    sentCombatSummaryPromptsLog: string[];
    receivedCombatSummaryResponsesLog: string[];
    sentVictoryConsequencePromptsLog: string[];
    receivedVictoryConsequenceResponsesLog: string[];
    currentPageDisplay: number;
    totalPages: number;
    messageIdBeingEdited: string | null;
    selectedResponseLength: ResponseLength;
    apiSettingsReturnScreen: GameScreen;
    apiKeyDisplay: string | null; 
    uiState: UIState;
    avatarGenerationState: 'idle' | 'generating' | 'uploading';


    // New Context Strings for Prompts
    currentPageMessagesLog: string;
    previousPageSummaries: string[];
    lastNarrationFromPreviousPage?: string;

    // Modal State
    selectedEntity: { type: GameEntityType; entity: GameEntity } | null;
    isStyleSettingsModalOpen: boolean;
    isCompanionSelectionModalOpen: boolean; // NEW
    activeEconomyModal: {type: 'marketplace' | 'shopping_center', locationId: string} | null;
    activeSlaveMarketModal: {locationId: string} | null;

    // Actions
    setCurrentScreen: React.Dispatch<React.SetStateAction<GameScreen>>;
    setKnowledgeBase: React.Dispatch<React.SetStateAction<KnowledgeBase>>;
    setGameMessages: React.Dispatch<React.SetStateAction<GameMessage[]>>;
    setStyleSettings: (newSettings: StyleSettings) => void;
    setSelectedResponseLength: React.Dispatch<React.SetStateAction<ResponseLength>>;
    setApiKeyDisplay: React.Dispatch<React.SetStateAction<string | null>>;
    setRetrievedRagContextLog: React.Dispatch<React.SetStateAction<string[]>>;
    setIsReaderMode: React.Dispatch<React.SetStateAction<boolean>>; // From useGameplayPanels
    setIsCharPanelOpen: React.Dispatch<React.SetStateAction<boolean>>; // From useGameplayPanels
    setIsQuestsPanelOpen: React.Dispatch<React.SetStateAction<boolean>>; // From useGameplayPanels
    setIsWorldPanelOpen: React.Dispatch<React.SetStateAction<boolean>>; // From useGameplayPanels
    setShowDebugPanel: React.Dispatch<React.SetStateAction<boolean>>; // From useGameplayPanels
    setIsJourneyLogOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setCombatMode: (mode: CombatMode) => void;
    setUiState: React.Dispatch<React.SetStateAction<UIState>>;
    handleSetupComplete: (settings: WorldSettings, rawAvatarData?: string | null) => Promise<void>;
    handlePlayerAction: (action: string, isChoice: boolean, inputType: PlayerActionInputType, responseLength: ResponseLength) => Promise<void>;
    handleFindLocation: (params: FindLocationParams) => Promise<void>;
    handleTravelToLocation: (locationId: string) => Promise<void>;
    handleNonCombatDefeat: (kbStateAtDefeat: KnowledgeBase, fatalNarration: string) => Promise<void>;
    handlePrisonerAction: (prisoner: Prisoner, action: string) => Promise<void>;
    handleCompanionAction: (companion: Wife | Slave, action: string) => Promise<void>;
    handleExitPrisonerScreen: (log: string[]) => Promise<void>;
    handleExitCompanionScreen: (log: string[]) => Promise<void>;
    onQuit: () => void;
    onSaveGame: () => Promise<void>;
    onDownloadSaveFile: () => void;
    onLoadGame: (saveId: string) => Promise<void>;
    handleUpdateEquipment: (slotId: EquipmentSlotId, itemIdToEquip: string | null, previousItemIdInSlot: string | null) => void;
    handleCraftItem: (desiredCategory: GameTemplates.ItemCategoryValues, requirements: string, materialIds: string[]) => Promise<void>;
    handleBuyItem: (itemId: string, vendorId: string, quantity: number) => void;
    handleSellItem: (itemId: string, vendorId: string, sellPrice: number, quantity: number) => void;
    handleCombatEnd: (result: CombatEndPayload) => Promise<void>;
    onGoToNextPage: () => void;
    onGoToPrevPage: () => void;
    onJumpToPage: (page: number) => void;
    getMessagesForPage: (pageNumber: number) => GameMessage[];
    isCurrentlyActivePage: boolean;
    onRollbackTurn: () => void;
    onToggleAutoPlay: () => void;
    onStartEditMessage: (messageId: string) => void;
    onSaveEditedMessage: (messageId: string, newContent: string) => void;
    onCancelEditMessage: () => void;
    onUpdatePlayerAvatar: (newAvatarUrl: string) => void;
    onUpdateEntityAvatar: (entityType: 'npc' | 'yeuThu', entityId: string, newAvatarUrlOrData: string) => void;
    handleStartAuction: (locationId: string, playerItemIds?: string[]) => Promise<void>;
    handlePlayerAuctionAction: (itemId: string, bidAmount: number) => Promise<void>;
    handleAuctioneerCall: () => void;
    handleSkipAuctionItem: () => Promise<void>;
    handleStartCultivation: (type: 'skill' | 'method', duration: number, targetId?: string, partnerId?: string) => Promise<string[]>;
    handleExitCultivation: (cultivationLog: string[], totalDuration: { days: number; months: number; years: number; }) => Promise<void>;
    fetchSaveGamesForImportExport: () => Promise<SaveGameMeta[]>;
    loadSpecificGameDataForExport: (saveId: string) => Promise<SaveGameData | null>;
    handleImportGameData: (gameData: Omit<SaveGameData, 'id' | 'timestamp'> & { name: string; }) => Promise<void>;
    showNotification: (message: string, type: "success" | "error" | "info" | "warning") => void;
    onSettingsSaved: (newSettings: StorageSettings) => void;
    gameplayScrollPosition: React.MutableRefObject<number>;
    justLoadedGame: React.MutableRefObject<boolean>;
    convertPrisoner: (prisonerId: string, targetType: 'wife' | 'slave') => void;
    handleProcessDebugTags: (narration: string, tags: string) => Promise<void>;
    handleCreateCoreMemoryDebug: (entityNameOrId: string, text: string, strength: number) => void;
    handleCreateMemoryFromLastTurn: () => Promise<void>;
    updateLocationCoordinates: (locationId: string, x: number, y: number) => void;
    onStartDebugCombat: () => void;
    handleSetCombatCompanions: (ids: string[]) => void; 
    handleStartBreakthroughCombat: () => Promise<void>;
    handleSellPrisoner: (prisonerId: string, vendorId: string) => void;
    handleBuyPrisoner: (prisonerId: string, vendorId: string) => void;
    handleFreePerson: (personId: string, personType: 'prisoner' | 'slave' | 'wife') => void;
    handleStartChallenge: (target: NPC | Wife | Slave | Prisoner) => Promise<void>;
    applyMinigameReward: (amount: number) => void;
    onGenerateAndUploadEntityAvatar: (entityType: 'npc' | 'yeuThu', entityId: string, prompt: string) => Promise<void>;

    // Modal Actions
    openEntityModal: (type: GameEntityType, entity: GameEntity) => void;
    closeModal: () => void;
    closeEconomyModal: () => void;
    setIsStyleSettingsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setIsCompanionSelectionModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setActiveEconomyModal: React.Dispatch<React.SetStateAction<{type: 'marketplace' | 'shopping_center', locationId: string} | null>>;
    
    // New Slave Market/Auction Actions
    setActiveSlaveMarketModal: React.Dispatch<React.SetStateAction<{locationId: string} | null>>;
    closeSlaveMarketModal: () => void;
    handleBuySlave: (slave: Slave, vendorId: string) => void;
    handleSellSlave: (slaveId: string, vendorId: string) => void;
    renameSlave: (slaveId: string, newName: string) => void;
    handleStartSlaveAuction: (locationId: string, playerSlaveIds?: string[]) => Promise<void>;
    handlePlayerSlaveAuctionAction: (slaveId: string, bidAmount: number) => Promise<void>;
    handleSlaveAuctioneerCall: () => Promise<void>;
    handleSkipSlaveAuctionItem: () => Promise<void>;
}

export const GameContext = createContext<GameContextType | null>(null);

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const gameplayScrollPosition = useRef(0);
    const justLoadedGame = useRef(false);
    
    const { storageSettings, styleSettings, setStorageSettings, setStyleSettings, isInitialLoading, storageInitError } = useAppInitialization();
    const { notification, showNotification } = useGameNotifications();
    const gameData = useGameData();
    const {
        knowledgeBase, setKnowledgeBase, gameMessages, setGameMessages,
        addMessageAndUpdateState, resetGameData, currentPageDisplay, setCurrentPageDisplay,
        totalPages, getMessagesForPage: getMessagesForPageFromHook,
        messageIdBeingEdited, setMessageIdBeingEdited,
        selectedResponseLength, setSelectedResponseLength,
        prisonerInteractionLog, setPrisonerInteractionLog,
        companionInteractionLog, setCompanionInteractionLog,
        retrievedRagContextLog, setRetrievedRagContextLog,
        apiKeyDisplay, setApiKeyDisplay,
        sentCombatSummaryPromptsLog, setSentCombatSummaryPromptsLog,
        receivedCombatSummaryResponsesLog, setReceivedCombatSummaryResponsesLog,
        sentVictoryConsequencePromptsLog, setSentVictoryConsequencePromptsLog,
        receivedVictoryConsequenceResponsesLog, setReceivedVictoryConsequenceResponsesLog,
        sentCraftingPromptsLog, setSentCraftingPromptsLog,
        receivedCraftingResponsesLog, setReceivedCraftingResponsesLog
    } = gameData;
    const { 
        selectedEntity, isStyleSettingsModalOpen, activeEconomyModal, activeSlaveMarketModal, isCompanionSelectionModalOpen,
        openEntityModal, closeModal, closeEconomyModal, closeSlaveMarketModal,
        setIsStyleSettingsModalOpen, setActiveEconomyModal, setActiveSlaveMarketModal, setIsCompanionSelectionModalOpen
    } = useGameplayModals();
    const {
        isReaderMode, setIsReaderMode, isCharPanelOpen, setIsCharPanelOpen, isQuestsPanelOpen, setIsQuestsPanelOpen,
        isWorldPanelOpen, setIsWorldPanelOpen, showDebugPanel, setShowDebugPanel
    } = useGameplayPanels();
    
    const [currentScreen, _setCurrentScreen] = useState<GameScreen>(GameScreen.Initial);
    const [apiSettingsReturnScreen, setApiSettingsReturnScreen] = useState<GameScreen>(GameScreen.Initial);
    const [sentNpcAvatarPromptsLog, setSentNpcAvatarPromptsLog] = useState<string[]>([]);
    const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
    const [isSavingGame, setIsSavingGame] = useState<boolean>(false);
    const [isAutoSaving, setIsAutoSaving] = useState<boolean>(false);
    const [isSummarizingOnLoad, setIsSummarizingOnLoad] = useState<boolean>(false);
    const [isCraftingItem, setIsCraftingItem] = useState<boolean>(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
    const [isCultivating, setIsCultivating] = useState<boolean>(false);
    const [isLoadingApi, setIsLoadingApi] = useState<boolean>(false);
    const [isJourneyLogOpen, setIsJourneyLogOpen] = useState(false);
    const [uiState, setUiState] = useState<UIState>({ pendingCombatNoticeHidden: false, isChallengeModalOpen: false });
    const [avatarGenerationState, setAvatarGenerationState] = useState<'idle' | 'generating' | 'uploading'>('idle');

    
    const setCurrentScreen = useCallback((screenOrUpdater: React.SetStateAction<GameScreen>) => {
        _setCurrentScreen(prevScreen => {
            const nextScreen = typeof screenOrUpdater === 'function' ? screenOrUpdater(prevScreen) : screenOrUpdater;
            if (nextScreen === GameScreen.ApiSettings) {
                setApiSettingsReturnScreen(prevScreen);
            }
            return nextScreen;
        });
    }, []);

    const [apiError, setApiError] = useState<string | null>(null);
    const apiErrorTimer = useRef<number | undefined>(undefined);

    const resetApiError = useCallback(() => {
        if (apiErrorTimer.current) clearTimeout(apiErrorTimer.current);
        setApiError(null);
    }, []);

    const setApiErrorWithTimeout = useCallback((message: string | null) => {
        resetApiError();
        setApiError(message);
        if (message) {
            apiErrorTimer.current = window.setTimeout(() => setApiError(null), 7000);
        }
    }, [resetApiError]);

    const onQuit = useCallback(() => {
        resetGameData();
        setCurrentScreen(GameScreen.Initial);
        setIsAutoPlaying(false);
      }, [resetGameData, setCurrentScreen, setIsAutoPlaying]);

    const lastPageNumberForPrompt = totalPages - 1;

    const lastNarrationFromPreviousPage: string | undefined = useMemo(() => {
        if (lastPageNumberForPrompt > 0) {
            const messagesOfLastPage = getMessagesForPageFromHook(lastPageNumberForPrompt);
            return [...messagesOfLastPage].reverse().find(msg => msg.type === 'narration')?.content;
        }
        return undefined;
    }, [lastPageNumberForPrompt, getMessagesForPageFromHook]);

    const previousPageSummariesContent: string[] = useMemo(() => {
        if (!knowledgeBase.pageSummaries) return [];
        
        const summaryKeys = Object.keys(knowledgeBase.pageSummaries)
                                .map(Number)
                                .sort((a, b) => a - b);
    
        const relevantKeys = summaryKeys.filter(key => key < totalPages);
        
        return relevantKeys.map(key => {
            const summaryText = knowledgeBase.pageSummaries![key];
            const isChapter = summaryText.startsWith('CHAPTER_SUMMARY::');
            if (isChapter) {
                const content = summaryText.replace('CHAPTER_SUMMARY::', '');
                const chapterNumber = key / 3;
                return `Tóm Tắt Chương ${chapterNumber}: ${content}`;
            } else {
                return `${VIETNAMESE.pageSummaryTitle(key)}: ${summaryText}`;
            }
        });
    }, [knowledgeBase.pageSummaries, totalPages]);
    
    const currentPageMessagesLog = useMemo(() => {
        const messagesForCurrentPagePrompt = getMessagesForPageFromHook(totalPages);
        return messagesForCurrentPagePrompt
            .map(msg => {
                if (msg.type === 'player_action') {
                    const prefix = `${knowledgeBase.worldConfig?.playerName || 'Người chơi'} ${msg.isPlayerInput ? 'đã làm' : 'đã chọn'}: `;
                    return prefix + msg.content;
                }
                if (msg.type === 'narration') {
                    const prefix = "AI kể: ";
                    return prefix + msg.content;
                }
                if (msg.type === 'system') {
                    const contentLower = msg.content.toLowerCase();
                    const isExcluded = 
                        contentLower.includes("tóm tắt") || 
                        contentLower.includes("trang") ||
                        contentLower.startsWith("nhận được:") ||
                        contentLower.startsWith("học được kỹ năng mới:") ||
                        contentLower.startsWith("bạn đã gặp npc mới:");
                    
                    if (!isExcluded) {
                        return `Hệ thống: ${msg.content}`;
                    }
                }
                return null; 
            })
            .filter(Boolean) 
            .join("\n---\n");
    }, [totalPages, knowledgeBase, getMessagesForPageFromHook, gameMessages]);

    const executeSaveGame = useCallback(async (kbToSave: KnowledgeBase, messagesToSave: GameMessage[], saveName: string, existingId: string | null, isAuto: boolean): Promise<string | null> => {
        if (isAuto) setIsAutoSaving(true); else setIsSavingGame(true);
        try {
            const idForLocal = typeof existingId === 'string' ? parseInt(existingId, 10) : existingId;
            const newSaveId = await saveGameToIndexedDB(kbToSave, messagesToSave, saveName, isNaN(idForLocal as number) ? existingId : idForLocal);
            if (!isAuto) showNotification(VIETNAMESE.gameSavedSuccess + ` ("${saveName}")`, 'success');
            return newSaveId;
        } catch (e) {
            const errorMsg = VIETNAMESE.errorSavingGame + (e instanceof Error ? `: ${e.message}` : '');
            if (!isAuto) showNotification(errorMsg, 'error'); else console.error(VIETNAMESE.autoSaveError(saveName), errorMsg);
            return null;
        } finally {
            if (isAuto) setIsAutoSaving(false); else setIsSavingGame(false);
        }
    }, [showNotification]);

    const onSaveGame = useCallback(async () => {
        if (isSavingGame) return;
        const saveName = knowledgeBase.manualSaveName || knowledgeBase.worldConfig?.saveGameName || "DaoDoAI-Save";
        await executeSaveGame(knowledgeBase, gameMessages, saveName, knowledgeBase.manualSaveId, false);
    }, [isSavingGame, knowledgeBase, gameMessages, executeSaveGame]);

    const onDownloadSaveFile = useCallback(() => {
        showNotification("Đang chuẩn bị file lưu...", 'info');
        try {
            const fullGameData: SaveGameData = {
                id: knowledgeBase.manualSaveId || undefined,
                name: knowledgeBase.manualSaveName || knowledgeBase.worldConfig?.saveGameName || "DaoDoAI-Save",
                timestamp: new Date().toISOString(),
                knowledgeBase: knowledgeBase,
                gameMessages: gameMessages,
                appVersion: APP_VERSION,
            };

            const reconstructedData = reconstructSnapshotsForExport(fullGameData);

            const jsonString = JSON.stringify(reconstructedData);
            const compressed = pako.gzip(jsonString);
            const blob = new Blob([compressed], { type: 'application/gzip' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            
            let safeName = (reconstructedData.name || 'daodoai-save').replace(/[^a-z0-9_-\s]/gi, '').replace(/\s+/g, '-').toLowerCase();
            link.download = `${safeName}.sav.gz`;
            link.href = url;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showNotification("Đã tải file lưu thành công!", "success");
        } catch (e) {
            console.error("Error creating save file for download:", e);
            showNotification(`Lỗi khi tạo file lưu: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
        }
    }, [knowledgeBase, gameMessages, showNotification]);

    const onLoadGame = useCallback(async (saveId: string) => {
        try {
            const loadedData = await loadSpecificGameFromIndexedDB(saveId);
            if (loadedData) {
                setKnowledgeBase(loadedData.knowledgeBase);
                setGameMessages(loadedData.gameMessages);
                setCurrentPageDisplay(calculateTotalPages(loadedData.knowledgeBase));
                setCurrentScreen(GameScreen.Gameplay);
                showNotification(VIETNAMESE.gameLoadedSuccess, 'success');
            } else {
                showNotification("Không thể tải file lưu.", "error");
            }
        } catch (e) {
            console.error(e);
            showNotification(VIETNAMESE.errorLoadingGame, "error");
        }
    }, [setKnowledgeBase, setGameMessages, setCurrentPageDisplay, setCurrentScreen, showNotification]);

    const logNpcAvatarPromptCallback = useCallback((prompt: string) => {
        setSentNpcAvatarPromptsLog(prev => [prompt, ...prev].slice(0, 10));
    }, []);
    
    const onGenerateAndUploadEntityAvatar = useCallback(async (entityType: 'npc' | 'yeuThu', entityId: string, prompt: string) => {
        setAvatarGenerationState('generating');
        resetApiError();
        try {
            const base64Data = await generateImageUnified(prompt);
            if (!base64Data) {
                setAvatarGenerationState('idle');
                return;
            }

            setAvatarGenerationState('uploading');
            let finalUrl = `data:image/png;base64,${base64Data}`; // Fallback

            const entityList = entityType === 'npc' ? knowledgeBase.discoveredNPCs : knowledgeBase.discoveredYeuThu;
            const entity = entityList.find(e => e.id === entityId);
            if (!entity) {
                throw new Error("Không tìm thấy thực thể để tải lên ảnh đại diện.");
            }

            try {
                let uploadType: 'npc_male' | 'npc_female' | 'yeu_thu';
                if (entityType === 'yeuThu') {
                    uploadType = 'yeu_thu';
                } else {
                    uploadType = (entity as NPC).gender === 'Nữ' ? 'npc_female' : 'npc_male';
                }
                finalUrl = await uploadImageToCloudinary(base64Data, uploadType, `${entityType}_${entityId}`);
            } catch (uploadError) {
                console.error(`Tải lên Cloudinary thất bại cho ${entityType} ${entityId}, sử dụng base64 fallback.`, uploadError);
                showNotification("Tải ảnh lên Cloudinary thất bại, sử dụng ảnh tạm thời.", 'warning');
            }
            
            setKnowledgeBase(prevKb => {
                const newKb = JSON.parse(JSON.stringify(prevKb));
                const targetList = entityType === 'npc' ? newKb.discoveredNPCs : newKb.discoveredYeuThu;
                const entityIndex = targetList.findIndex((e: NPC | YeuThu) => e.id === entityId);
                if (entityIndex > -1) {
                    targetList[entityIndex].avatarUrl = finalUrl;
                }
                return newKb;
            });
            showNotification(VIETNAMESE.avatarUploadSuccess, 'success');

        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            setApiErrorWithTimeout(errorMsg);
        } finally {
            setAvatarGenerationState('idle');
        }
    }, [knowledgeBase.discoveredNPCs, knowledgeBase.discoveredYeuThu, setKnowledgeBase, showNotification, resetApiError, setApiErrorWithTimeout]);


    const onGoToPrevPage = useCallback(() => {
        setCurrentPageDisplay(prev => Math.max(1, prev - 1));
    }, []);

    const onGoToNextPage = useCallback(() => {
        setCurrentPageDisplay(prev => Math.min(totalPages, prev + 1));
    }, [totalPages]);
    
    const onJumpToPage = useCallback((page: number) => {
        const pageNum = Math.max(1, Math.min(totalPages, page));
        setCurrentPageDisplay(pageNum);
    }, [totalPages]);
    
    const onRollbackTurn = useCallback(() => {
        setIsLoadingApi(false);
        setIsAutoPlaying(false);
        
        const history = knowledgeBase.turnHistory;
        if (!history || history.length <= 1) {
            showNotification(VIETNAMESE.cannotRollbackFurther, 'warning');
            return;
        }

        const newHistory = history.slice(0, -1);
        const lastTurnState = newHistory[newHistory.length - 1];
        
        if (!lastTurnState) {
            showNotification("Lỗi: Không tìm thấy trạng thái lịch sử để quay về.", 'error');
            return;
        }
    
        const kbToRestore = lastTurnState.knowledgeBaseSnapshot;
        const messagesToRestore = lastTurnState.gameMessagesSnapshot;
        
        setGameMessages(messagesToRestore || []);
        setKnowledgeBase(kbToRestore || INITIAL_KNOWLEDGE_BASE);
    
        const newTotalPages = kbToRestore ? calculateTotalPages(kbToRestore) : 1;
        setCurrentPageDisplay(newTotalPages);
    
        showNotification(VIETNAMESE.rollbackSuccess, 'success');

    }, [knowledgeBase, setKnowledgeBase, setGameMessages, showNotification, setCurrentPageDisplay, setIsLoadingApi, setIsAutoPlaying]);
    
    const handleProcessDebugTags = useCallback(async (narration: string, tags: string) => {
        setIsLoadingApi(true);
        try {
            const tagArray = tags.split('\n').map(t => t.trim()).filter(t => t);
            if (tagArray.length === 0 && !narration.trim()) {
                showNotification("Vui lòng nhập tag hoặc lời kể để xử lý.", 'warning');
                setIsLoadingApi(false);
                return;
            }
            const turnForMessages = knowledgeBase.playerStats.turn;
    
            const {
                newKb: kbAfterTags,
                systemMessagesFromTags,
            } = await performTagProcessing(
                knowledgeBase,
                tagArray,
                turnForMessages,
                setKnowledgeBase,
                logNpcAvatarPromptCallback
            );
    
            let finalKb = kbAfterTags;
            const levelUpResult = handleLevelUps(finalKb);
            finalKb = levelUpResult.updatedKb;
            const finalSystemMessages = [...systemMessagesFromTags, ...levelUpResult.systemMessages];
    
            finalKb.playerStats = calculateEffectiveStats(finalKb.playerStats, finalKb.equippedItems, finalKb.inventory);
    
            if (finalKb.playerStats.sinhLuc <= 0) {
                await gameActions.handleNonCombatDefeat(finalKb, narration || 'Bạn đã bị gục ngã do một sự kiện không rõ.');
                return;
            }
    
            const newMessages: GameMessage[] = [];
            if (narration.trim()) {
                newMessages.push({
                    id: `debug-narration-${Date.now()}`,
                    type: 'narration',
                    content: narration.trim(),
                    timestamp: Date.now(),
                    turnNumber: turnForMessages
                });
            }
            newMessages.push(...finalSystemMessages);
    
            addMessageAndUpdateState(newMessages, finalKb);
            showNotification("Debug tags đã được xử lý.", "success");
            
    
        } catch (error) {
            console.error("Error processing debug tags:", error);
            showNotification(`Lỗi xử lý debug tags: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error');
        } finally {
            setIsLoadingApi(false);
        }
    }, [knowledgeBase, setIsLoadingApi, showNotification, addMessageAndUpdateState, setKnowledgeBase, logNpcAvatarPromptCallback]);

    const handleCreateCoreMemoryDebug = useCallback((entityNameOrId: string, text: string, strength: number) => {
        if (!text.trim() || isNaN(strength) || strength < 0 || strength > 100) {
            showNotification("Vui lòng nhập nội dung và độ mạnh hợp lệ (0-100).", 'error');
            return;
        }

        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb));
            let entityId = 'player';
            let entityName = 'Nhân vật chính';

            if (entityNameOrId.toLowerCase() !== 'player') {
                const allEntities = [
                    ...newKb.discoveredNPCs,
                    ...newKb.wives,
                    ...newKb.slaves,
                    ...newKb.prisoners,
                ];
                if (newKb.master) allEntities.push(newKb.master);
                
                const foundEntity = allEntities.find((e: any) => e.name === entityNameOrId || e.id === entityNameOrId);
                if (foundEntity) {
                    entityId = foundEntity.id;
                    entityName = foundEntity.name;
                } else {
                    showNotification(`Không tìm thấy thực thể với tên hoặc ID: "${entityNameOrId}"`, 'error');
                    return prevKb; // Return original state
                }
            }

            const tagParams = {
                entityId: entityId,
                text: text,
                strength: String(strength)
            };
            
            const { updatedKb, systemMessages } = processCoreMemoryAdd(newKb, tagParams, newKb.playerStats.turn);
            
            if(systemMessages.length > 0) {
                addMessageAndUpdateState(systemMessages, updatedKb);
            } else {
                 setKnowledgeBase(updatedKb);
            }
            
            showNotification(`Đã tạo ký ức cho "${entityName}" thành công!`, 'success');
            
            return updatedKb;
        });
    }, [setKnowledgeBase, showNotification, addMessageAndUpdateState]);


    const onUpdatePlayerAvatar = useCallback(async (newAvatarDataOrUrl: string) => {
        setIsUploadingAvatar(true);
        try {
            let finalUrl = newAvatarDataOrUrl;
            if (newAvatarDataOrUrl.startsWith('data:image')) {
                const base64Data = newAvatarDataOrUrl.split(',')[1];
                const playerNameSlug = knowledgeBase.worldConfig?.playerName?.replace(/\s+/g, '_').toLowerCase() || `player_${Date.now()}`;
                finalUrl = await uploadImageToCloudinary(base64Data, 'player', `player_${playerNameSlug}`);
            }
            
            setKnowledgeBase(prevKb => {
                const newKb = JSON.parse(JSON.stringify(prevKb));
                if (newKb.worldConfig) {
                    newKb.worldConfig.playerAvatarUrl = finalUrl;
                }
                newKb.playerAvatarData = finalUrl;
                return newKb;
            });
            showNotification(VIETNAMESE.avatarUploadSuccess, 'success');
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            showNotification(`${VIETNAMESE.avatarUploadError} ${errorMsg}`, 'error');
        } finally {
            setIsUploadingAvatar(false);
        }
    }, [knowledgeBase.worldConfig?.playerName, setKnowledgeBase, showNotification]);

    const onUpdateEntityAvatar = useCallback(async (entityType: 'npc' | 'yeuThu', entityId: string, newAvatarDataOrUrl: string) => {
        setIsUploadingAvatar(true);
        try {
            let finalUrl = newAvatarDataOrUrl;

            const entityList = entityType === 'npc' ? knowledgeBase.discoveredNPCs : knowledgeBase.discoveredYeuThu;
            const entity = entityList.find(e => e.id === entityId);
            if (!entity) {
                throw new Error("Entity not found.");
            }

            if (newAvatarDataOrUrl.startsWith('data:image')) {
                const base64Data = newAvatarDataOrUrl.split(',')[1];
                let uploadType: 'npc_male' | 'npc_female' | 'yeu_thu';
                if (entityType === 'yeuThu') {
                    uploadType = 'yeu_thu';
                } else {
                    uploadType = (entity as NPC).gender === 'Nữ' ? 'npc_female' : 'npc_male';
                }
                finalUrl = await uploadImageToCloudinary(base64Data, uploadType, `${entityType}_${entityId}`);
            } else if (newAvatarDataOrUrl === '') {
                finalUrl = ''; 
            }


            setKnowledgeBase(prevKb => {
                const newKb = JSON.parse(JSON.stringify(prevKb));
                const targetList = entityType === 'npc' ? newKb.discoveredNPCs : newKb.discoveredYeuThu;
                const entityIndex = targetList.findIndex((e: NPC | YeuThu) => e.id === entityId);
                if (entityIndex > -1) {
                    targetList[entityIndex].avatarUrl = finalUrl;
                }
                return newKb;
            });

            showNotification(VIETNAMESE.avatarUploadSuccess, 'success');
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            showNotification(`${VIETNAMESE.avatarUploadError} ${errorMsg}`, 'error');
        } finally {
            setIsUploadingAvatar(false);
        }
    }, [knowledgeBase.discoveredNPCs, knowledgeBase.discoveredYeuThu, setKnowledgeBase, showNotification]);

    const setCombatMode = useCallback((mode: CombatMode) => {
        setKnowledgeBase(prev => ({
            ...prev,
            combatMode: mode,
        }));
        showNotification(`Chế độ chiến đấu đã đổi thành: ${mode === 'online' ? 'Online (Vui)' : 'Offline (Không vui)'}`, 'info');
    }, [setKnowledgeBase, showNotification]);

    const handleBuyItem = useCallback((itemId: string, vendorId: string, quantity: number = 1) => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb)) as KnowledgeBase;
            const vendor = newKb.discoveredNPCs.find(n => n.id === vendorId);
            if (!vendor || !vendor.shopInventory) {
                console.warn(`Vendor with ID ${vendorId} or their inventory not found.`);
                return prevKb;
            }

            const itemIndexInShop = vendor.shopInventory.findIndex(i => i.id === itemId);
            if (itemIndexInShop === -1) {
                console.warn(`Item with ID ${itemId} not found in vendor ${vendor.name}'s inventory.`);
                return prevKb;
            }
            
            const itemInShop = vendor.shopInventory[itemIndexInShop];
            const price = itemInShop.value || 0;
            const totalPrice = price * quantity;

            if (newKb.playerStats.currency < totalPrice) {
                showNotification(VIETNAMESE.notEnoughMoney, 'error');
                return prevKb;
            }

            if (itemInShop.quantity < quantity) {
                showNotification(`Cửa hàng không đủ số lượng "${itemInShop.name}".`, 'warning');
                return prevKb;
            }
            newKb.playerStats.currency -= totalPrice;

            const existingPlayerItemIndex = newKb.inventory.findIndex(i => i.name === itemInShop.name && i.stackable !== false);
            if (existingPlayerItemIndex > -1) {
                newKb.inventory[existingPlayerItemIndex].quantity += quantity;
            } else {
                const newItemForPlayer = { ...itemInShop, id: `item-${itemInShop.name.replace(/\s+/g, '-')}-${Date.now()}`, quantity: quantity };
                newKb.inventory.push(newItemForPlayer);
            }
            
            itemInShop.quantity -= quantity;
            if (itemInShop.quantity <= 0) {
                vendor.shopInventory.splice(itemIndexInShop, 1);
            }

            const currencyName = newKb.worldConfig?.currencyName || "Tiền";
            showNotification(VIETNAMESE.itemBought(itemInShop.name, totalPrice, currencyName), 'success');

            return newKb;
        });
    }, [setKnowledgeBase, showNotification]);

    const handleSellItem = useCallback((itemId: string, vendorId: string, sellPrice: number, quantity: number = 1) => {
        setKnowledgeBase(prevKb => {
            const newKb = JSON.parse(JSON.stringify(prevKb)) as KnowledgeBase;
            
            const itemIndexInInventory = newKb.inventory.findIndex(i => i.id === itemId);
            if (itemIndexInInventory === -1) { return prevKb; }
            
            const itemToSell = newKb.inventory[itemIndexInInventory];
            if (itemToSell.quantity < quantity) {
                showNotification(`Bạn không có đủ số lượng "${itemToSell.name}" để bán.`, 'warning');
                return prevKb;
            }
            
            const vendor = newKb.discoveredNPCs.find(n => n.id === vendorId);
            if (!vendor) { return prevKb; }

            const totalPrice = sellPrice * quantity;
            newKb.playerStats.currency += totalPrice;

            itemToSell.quantity -= quantity;
            if (itemToSell.quantity <= 0) {
                newKb.inventory.splice(itemIndexInInventory, 1);
            }

            if (!vendor.shopInventory) vendor.shopInventory = [];
            const existingVendorItemIndex = vendor.shopInventory.findIndex(i => i.name === itemToSell.name);
            if (existingVendorItemIndex > -1) {
                vendor.shopInventory[existingVendorItemIndex].quantity += quantity;
            } else {
                const newItemForVendor = { ...itemToSell, id: `item-${itemToSell.name.replace(/\s+/g, '-')}-${Date.now()}`, quantity: quantity };
                vendor.shopInventory.push(newItemForVendor);
            }
            
            const currencyName = newKb.worldConfig?.currencyName || "Tiền";
            showNotification(VIETNAMESE.itemSold(itemToSell.name, totalPrice, currencyName), 'success');

            return newKb;
        });
    }, [setKnowledgeBase, showNotification]);

    const handleSetCombatCompanions = useCallback((ids: string[]) => {
        setKnowledgeBase(prev => ({
            ...prev,
            combatCompanionIds: ids
        }));
        showNotification(`Đã cập nhật đội hình chiến đấu (${ids.length}/${MAX_COMBAT_COMPANIONS}).`, 'success');
    }, [setKnowledgeBase, showNotification]);
    
    const applyMinigameReward = useCallback((amount: number) => {
        if (isNaN(amount) || amount <= 0) return;
        
        setKnowledgeBase(prev => {
            const currentCurrency = isNaN(prev.playerStats.currency) ? 0 : prev.playerStats.currency;
            
            const newState = {
                ...prev,
                playerStats: {
                    ...prev.playerStats,
                    currency: currentCurrency + amount,
                },
            };
            return newState;
        });
    
        const currencyName = knowledgeBase.worldConfig?.currencyName || "Tiền";
        showNotification(`Bạn đã nhận được tổng cộng ${amount.toLocaleString()} ${currencyName} từ mini-game!`, 'success');
    
    }, [setKnowledgeBase, showNotification, knowledgeBase.worldConfig?.currencyName]);

    const gameActions = useGameActions({
        knowledgeBase, setKnowledgeBase, gameMessages, setGameMessages, addMessageAndUpdateState, setRawAiResponsesLog: gameData.setRawAiResponsesLog, setSentPromptsLog: gameData.setSentPromptsLog, setSentEconomyPromptsLog: gameData.setSentEconomyPromptsLog, setReceivedEconomyResponsesLog: gameData.setReceivedEconomyResponsesLog, setSentGeneralSubLocationPromptsLog: gameData.setSentGeneralSubLocationPromptsLog, setReceivedGeneralSubLocationResponsesLog: gameData.setReceivedGeneralSubLocationResponsesLog, setLatestPromptTokenCount: gameData.setLatestPromptTokenCount, setSummarizationResponsesLog: gameData.setSummarizationResponsesLog, showNotification, setCurrentScreen, currentPageDisplay, setCurrentPageDisplay, isAutoPlaying, setIsAutoPlaying, executeSaveGame, storageType: storageSettings.storageType, firebaseUser: null, logNpcAvatarPromptCallback, setApiErrorWithTimeout, resetApiError, isLoadingApi, setIsLoadingApi, setIsCultivating, setSentCultivationPromptsLog: gameData.setSentCultivationPromptsLog, setReceivedCultivationResponsesLog: gameData.setReceivedCultivationResponsesLog, setCompanionInteractionLog, setPrisonerInteractionLog, setSentPrisonerPromptsLog: gameData.setSentPrisonerPromptsLog, setReceivedPrisonerResponsesLog: gameData.receivedPrisonerResponsesLog, setSentCompanionPromptsLog: gameData.setSentCompanionPromptsLog, setReceivedCompanionResponsesLog: gameData.receivedCompanionResponsesLog, setRetrievedRagContextLog, onQuit, currentPageMessagesLog, previousPageSummaries: previousPageSummariesContent, lastNarrationFromPreviousPage, setSentCombatSummaryPromptsLog, setReceivedCombatSummaryResponsesLog, setSentVictoryConsequencePromptsLog, setReceivedVictoryConsequenceResponsesLog, uiState, setUiState,
    });
    
    const { isSummarizingNextPageTransition, ...otherGameActions } = gameActions;

    const handleUpdateEquipment = useCallback((slotId: EquipmentSlotId, itemIdToEquip: string | null, previousItemIdInSlot: string | null) => {
        setKnowledgeBase(prev => {
            const newKb = { ...prev };
            newKb.equippedItems = { ...newKb.equippedItems, [slotId]: itemIdToEquip };
            newKb.playerStats = calculateEffectiveStats(newKb.playerStats, newKb.equippedItems, newKb.inventory);
            return newKb;
        });
    }, [setKnowledgeBase]);

    const handleCraftItem = useCallback(async (desiredCategory: GameTemplates.ItemCategoryValues, requirements: string, materialIds: string[]) => {
        setIsCraftingItem(true);
        try {
            const materials = knowledgeBase.inventory.filter(i => materialIds.includes(i.id));
            const materialsForPrompt = materials.map(m => ({
                name: m.name,
                description: m.description,
                category: m.category,
                materialType: (m as any).materialDetails?.type
            }));
            
            const { response, rawText } = await generateCraftedItemViaAI(
                desiredCategory, requirements, materialsForPrompt, knowledgeBase.playerStats, knowledgeBase.worldConfig,
                currentPageMessagesLog, previousPageSummariesContent, lastNarrationFromPreviousPage,
                (prompt) => setSentCraftingPromptsLog(prev => [prompt, ...prev].slice(0, 10))
            );
            setReceivedCraftingResponsesLog(prev => [rawText, ...prev].slice(0, 10));

            const { newKb, systemMessagesFromTags } = await performTagProcessing(knowledgeBase, response.tags, knowledgeBase.playerStats.turn, setKnowledgeBase, logNpcAvatarPromptCallback);
            
            const kbWithConsumedMaterials = JSON.parse(JSON.stringify(newKb)) as KnowledgeBase;
            materialIds.forEach(id => {
                const index = kbWithConsumedMaterials.inventory.findIndex(i => i.id === id);
                if(index > -1) kbWithConsumedMaterials.inventory.splice(index, 1);
            });
            
            addMessageAndUpdateState(systemMessagesFromTags, kbWithConsumedMaterials);
            
            if (response.narration) {
                 showNotification(response.narration, 'info');
            }
            showNotification("Luyện chế hoàn tất!", 'success');

        } catch (e) {
            console.error(e);
            showNotification("Lỗi luyện chế: " + (e instanceof Error ? e.message : String(e)), 'error');
        } finally {
            setIsCraftingItem(false);
        }
    }, [knowledgeBase, currentPageMessagesLog, previousPageSummariesContent, lastNarrationFromPreviousPage, setSentCraftingPromptsLog, setReceivedCraftingResponsesLog, setKnowledgeBase, logNpcAvatarPromptCallback, addMessageAndUpdateState, showNotification]);

    const handleToggleAutoPlay = useCallback(() => {
        setIsAutoPlaying(prev => !prev);
        showNotification(!isAutoPlaying ? VIETNAMESE.autoPlayEnabledNotification : VIETNAMESE.autoPlayDisabledNotification, 'info');
    }, [isAutoPlaying, showNotification]);

    const updateLocationCoordinates = useCallback((locationId: string, x: number, y: number) => {
        setKnowledgeBase(prev => {
            const newKb = { ...prev };
            const locIndex = newKb.discoveredLocations.findIndex(l => l.id === locationId);
            if (locIndex > -1) {
                const newLocs = [...newKb.discoveredLocations];
                newLocs[locIndex] = { ...newLocs[locIndex], mapX: x, mapY: y };
                newKb.discoveredLocations = newLocs;
            }
            return newKb;
        });
    }, [setKnowledgeBase]);

    const onStartEditMessage = useCallback((messageId: string) => {
        setMessageIdBeingEdited(messageId);
    }, [setMessageIdBeingEdited]);

    const onSaveEditedMessage = useCallback((messageId: string, newContent: string) => {
        setGameMessages(prev => prev.map(msg => msg.id === messageId ? { ...msg, content: newContent } : msg));
        setMessageIdBeingEdited(null);
        showNotification(VIETNAMESE.messageEditedSuccess, 'success');
    }, [setGameMessages, setMessageIdBeingEdited, showNotification]);

    const onCancelEditMessage = useCallback(() => {
        setMessageIdBeingEdited(null);
    }, [setMessageIdBeingEdited]);

    const contextValue: GameContextType = {
        currentScreen, knowledgeBase, gameMessages, styleSettings, storageSettings, isInitialLoading, storageInitError, notification, apiError, isLoadingApi, isSummarizingNextPageTransition, isAutoPlaying, isSavingGame, isAutoSaving, isSummarizingOnLoad, isCraftingItem, isUploadingAvatar, isCultivating, isReaderMode, isCharPanelOpen, isQuestsPanelOpen, isWorldPanelOpen, showDebugPanel, isJourneyLogOpen, rawAiResponsesLog: gameData.rawAiResponsesLog, sentPromptsLog: gameData.sentPromptsLog, sentEconomyPromptsLog: gameData.sentEconomyPromptsLog, receivedEconomyResponsesLog: gameData.receivedEconomyResponsesLog, sentGeneralSubLocationPromptsLog: gameData.sentGeneralSubLocationPromptsLog, receivedGeneralSubLocationResponsesLog: gameData.receivedGeneralSubLocationResponsesLog, latestPromptTokenCount: gameData.latestPromptTokenCount, summarizationResponsesLog: gameData.summarizationResponsesLog, sentCraftingPromptsLog, receivedCraftingResponsesLog, sentNpcAvatarPromptsLog: sentNpcAvatarPromptsLog, sentCultivationPromptsLog: gameData.sentCultivationPromptsLog, receivedCultivationResponsesLog: gameData.receivedCultivationResponsesLog, prisonerInteractionLog, companionInteractionLog, sentPrisonerPromptsLog: gameData.sentPrisonerPromptsLog, receivedPrisonerResponsesLog: gameData.receivedPrisonerResponsesLog, sentCompanionPromptsLog: gameData.setSentCompanionPromptsLog, receivedCompanionResponsesLog: gameData.receivedCompanionResponsesLog, retrievedRagContextLog, sentCombatSummaryPromptsLog, receivedCombatSummaryResponsesLog, sentVictoryConsequencePromptsLog, receivedVictoryConsequenceResponsesLog, currentPageDisplay, totalPages, messageIdBeingEdited, selectedResponseLength, apiSettingsReturnScreen, apiKeyDisplay, uiState, avatarGenerationState, currentPageMessagesLog, previousPageSummaries: previousPageSummariesContent, lastNarrationFromPreviousPage, selectedEntity, isStyleSettingsModalOpen, isCompanionSelectionModalOpen, activeEconomyModal, activeSlaveMarketModal, setCurrentScreen, setKnowledgeBase, setGameMessages, setStyleSettings, setSelectedResponseLength, setApiKeyDisplay, setRetrievedRagContextLog, setIsReaderMode, setIsCharPanelOpen, setIsQuestsPanelOpen, setIsWorldPanelOpen, setShowDebugPanel, setIsJourneyLogOpen, setCombatMode, setUiState, 
        ...otherGameActions,
        onGenerateAndUploadEntityAvatar,
        onQuit, onSaveGame, onDownloadSaveFile, onLoadGame, handleUpdateEquipment, handleCraftItem, handleBuyItem, handleSellItem, getMessagesForPage: getMessagesForPageFromHook, isCurrentlyActivePage: currentPageDisplay === totalPages, onToggleAutoPlay: handleToggleAutoPlay, onStartEditMessage, onSaveEditedMessage, onCancelEditMessage, onUpdatePlayerAvatar, onUpdateEntityAvatar, fetchSaveGamesForImportExport: () => loadGamesFromIndexedDB(), loadSpecificGameDataForExport: (saveId) => loadSpecificGameFromIndexedDB(saveId), handleImportGameData: (data) => importGameToIndexedDB(data).then(() => { showNotification(VIETNAMESE.dataImportedSuccess, 'success')}), showNotification, onSettingsSaved: setStorageSettings, gameplayScrollPosition, justLoadedGame, handleProcessDebugTags, handleCreateCoreMemoryDebug, updateLocationCoordinates, handleSetCombatCompanions, openEntityModal, closeModal, closeEconomyModal, setIsStyleSettingsModalOpen, setIsCompanionSelectionModalOpen, setActiveEconomyModal, setActiveSlaveMarketModal, closeSlaveMarketModal,
        renameSlave: (slaveId, newName) => {
            setKnowledgeBase(prev => {
                const newKb = { ...prev };
                const slave = newKb.slaves.find(s => s.id === slaveId);
                if (slave) {
                    slave.name = newName;
                }
                return newKb;
            });
        },
        convertPrisoner: (prisonerId, targetType) => {
            setKnowledgeBase(prev => {
                const newKb = JSON.parse(JSON.stringify(prev));
                const prisonerIndex = newKb.prisoners.findIndex((p: Prisoner) => p.id === prisonerId);
                if (prisonerIndex === -1) {
                    showNotification(VIETNAMESE.prisonerConversionError, 'error');
                    return prev;
                }
                const [prisoner] = newKb.prisoners.splice(prisonerIndex, 1);
                
                const { resistance, ...baseData } = prisoner;
                
                if (targetType === 'wife') {
                    const newWife: Wife = {
                        ...baseData,
                        entityType: 'wife',
                        willpower: 100,
                        obedience: 100,
                        skills: [],
                        equippedItems: { mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null },
                    };
                    newKb.wives.push(newWife);
                } else { // slave
                    const newSlave: Slave = {
                         ...baseData,
                        entityType: 'slave',
                        willpower: Math.min(baseData.willpower + 20, 100),
                        obedience: 100,
                        skills: [],
                        equippedItems: { mainWeapon: null, offHandWeapon: null, head: null, body: null, hands: null, legs: null, artifact: null, pet: null, accessory1: null, accessory2: null },
                    };
                    newKb.slaves.push(newSlave);
                }

                showNotification(VIETNAMESE.prisonerConverted(prisoner.name, targetType), 'success');
                return newKb;
            });
        },
        onGoToNextPage,
        onGoToPrevPage,
        onJumpToPage,
        onRollbackTurn,
        applyMinigameReward,
    };

    return (
        <GameContext.Provider value={contextValue}>
            {children}
        </GameContext.Provider>
    );
};