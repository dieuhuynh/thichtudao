
import React, { useRef, useCallback, useMemo, useLayoutEffect, useState, useEffect } from 'react';
import { GameScreen, GameMessage, StyleSettings, StyleSettingProperty } from './../types';
import { VIETNAMESE } from './../constants';
import * as GameTemplates from '../templates'; // Import GameTemplates

// Import Layout Components
import GameHeader from './gameplay/layout/GameHeader';
import StoryLog from './gameplay/layout/StoryLog';
import PlayerInputArea from './gameplay/layout/PlayerInputArea';
import PaginationControls from './gameplay/PaginationControls';

// Import Panels & Modals
import OffCanvasPanel from './ui/OffCanvasPanel';
import CharacterSidePanel from './gameplay/CharacterSidePanel';
import QuestsSidePanel from './gameplay/QuestsSidePanel';
import WorldSidePanel from './gameplay/WorldSidePanel';
import DebugPanelDisplay from './gameplay/DebugPanelDisplay';
import MiniInfoPopover from './ui/MiniInfoPopover';

// Import Custom Hooks
import { usePlayerInput } from '../hooks/usePlayerInput';
import { usePopover } from '../hooks/usePopover';

// Import Utilities
import { parseAndHighlightText } from '../utils/textHighlighting';
import { useGame } from '../hooks/useGame'; // Using useGame to get context
import Button from './ui/Button'; // Import Button

const getBackgroundColorByTime = (timeOfDay: 'Sáng' | 'Chiều' | 'Đêm'): string => {
    switch (timeOfDay) {
        case 'Sáng':
            return 'bg-sky-950'; // A cool, dark blue for morning
        case 'Chiều':
            return 'bg-slate-900'; // A warmer, neutral dark gray for afternoon
        case 'Đêm':
            return 'bg-indigo-950'; // A very deep, dark blue/purple for night
        default:
            return 'bg-gray-900';
    }
};

const GameplayScreen: React.FC = () => {
    const game = useGame(); // Get all props from context
    const storyLogRef = useRef<HTMLDivElement>(null);
    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [combatButtonCooldown, setCombatButtonCooldown] = useState(0);

    // Use custom hooks for UI state not needed globally
    const { isReaderMode, setIsReaderMode, isCharPanelOpen, setIsCharPanelOpen, isQuestsPanelOpen, setIsQuestsPanelOpen, isWorldPanelOpen, setIsWorldPanelOpen, showDebugPanel, setShowDebugPanel, setUiState, uiState } = useGame();
    const { popover, handleKeywordClick, closePopover } = usePopover();
    
    const {
        playerInput, setPlayerInput, currentActionType, setCurrentActionType,
        isActionTypeDropdownOpen, setIsActionTypeDropdownOpen,
        isResponseLengthDropdownOpen, setIsResponseLengthDropdownOpen, showAiSuggestions, setShowAiSuggestions,
        actionTypeDropdownRef, responseLengthDropdownRef, handleChoiceClick, handleSubmit
    } = usePlayerInput({
        onPlayerAction: game.handlePlayerAction,
        isLoading: game.isLoadingApi || game.isSummarizingNextPageTransition,
        isSummarizing: game.isSummarizingOnLoad || game.isSummarizingNextPageTransition,
        isCurrentlyActivePage: game.isCurrentlyActivePage,
        messageIdBeingEdited: game.messageIdBeingEdited,
        selectedResponseLength: game.selectedResponseLength,
        setSelectedResponseLength: game.setSelectedResponseLength,
    });

    const isLoadingUi = game.isLoadingApi || game.isUploadingAvatar;
    const isSummarizingUi = game.isSummarizingNextPageTransition || game.isSummarizingOnLoad;

    // Countdown effect for the combat button
    useEffect(() => {
        let timer: number | undefined;
        if (game.knowledgeBase.pendingCombat && !uiState.pendingCombatNoticeHidden) {
            setCombatButtonCooldown(7);
            timer = window.setInterval(() => {
                setCombatButtonCooldown(prev => {
                    if (prev <= 1) {
                        clearInterval(timer);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        } else {
            setCombatButtonCooldown(0); // Reset if combat is no longer pending or hidden
        }

        return () => {
            if (timer) {
                clearInterval(timer);
            }
        };
    }, [game.knowledgeBase.pendingCombat, uiState.pendingCombatNoticeHidden]);


    // Scroll management
    useLayoutEffect(() => {
        const storyLog = storyLogRef.current;
        if (storyLog && game.justLoadedGame.current) {
            storyLog.scrollTop = storyLog.scrollHeight;
            game.gameplayScrollPosition.current = storyLog.scrollTop;
            game.justLoadedGame.current = false;
        }
    }, [game.getMessagesForPage(game.currentPageDisplay), game.justLoadedGame, game.gameplayScrollPosition]);

    useLayoutEffect(() => {
        const storyLog = storyLogRef.current;
        if (storyLog && !game.justLoadedGame.current) {
            storyLog.scrollTop = game.gameplayScrollPosition.current;
        }
        return () => {
            if (storyLog) {
                game.gameplayScrollPosition.current = storyLog.scrollTop;
            }
        };
    }, []); // Empty dependency array runs this on mount and its cleanup on unmount.

    // NEW: Scroll handler and button logic
    const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        // Show button if scrolled up more than a certain threshold (e.g., 300px)
        const shouldShow = scrollHeight - scrollTop - clientHeight > 300;
        if (shouldShow !== showScrollToBottom) {
            setShowScrollToBottom(shouldShow);
        }
    }, [showScrollToBottom]);

    const scrollToBottom = useCallback(() => {
        storyLogRef.current?.scrollTo({
            top: storyLogRef.current.scrollHeight,
            behavior: 'smooth'
        });
    }, []);


    useEffect(() => {
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closePopover();
                game.setIsStyleSettingsModalOpen(false);
                game.closeModal();
                game.closeEconomyModal();
                game.closeSlaveMarketModal();
                if (game.messageIdBeingEdited) game.onCancelEditMessage();
            }
        };
        document.addEventListener('keydown', handleEsc);
        return () => document.removeEventListener('keydown', handleEsc);
    }, [closePopover, game]);
    
    // Correctly implemented style function for story messages
    const getDynamicMessageStyles = useCallback((msgType: GameMessage['type']): React.CSSProperties => {
        const styles: React.CSSProperties = {};
        let settingsToApply: StyleSettingProperty | undefined;

        switch (msgType) {
            case 'narration':
                settingsToApply = game.styleSettings.narration;
                break;
            case 'player_action':
                settingsToApply = game.styleSettings.playerAction;
                break;
            default:
                return {}; // No custom styles for system, error, etc.
        }

        if (settingsToApply) {
            if (settingsToApply.fontFamily && settingsToApply.fontFamily !== 'inherit') {
                styles.fontFamily = settingsToApply.fontFamily;
            }
            if (settingsToApply.fontSize && settingsToApply.fontSize !== 'inherit') {
                styles.fontSize = settingsToApply.fontSize;
            }
            if (settingsToApply.textColor) {
                styles.color = settingsToApply.textColor;
            }
            if (settingsToApply.backgroundColor) {
                styles.backgroundColor = settingsToApply.backgroundColor;
            }
        }

        return styles;
    }, [game.styleSettings]);
    
    // Correctly implemented style function for choice buttons
    const getChoiceButtonStyles = useCallback((): React.CSSProperties => {
        const styles: React.CSSProperties = {};
        const settingsToApply = game.styleSettings.choiceButton;
    
        if (settingsToApply) {
            if (settingsToApply.fontFamily && settingsToApply.fontFamily !== 'inherit') {
                styles.fontFamily = settingsToApply.fontFamily;
            }
            if (settingsToApply.fontSize && settingsToApply.fontSize !== 'inherit') {
                styles.fontSize = settingsToApply.fontSize;
            }
            if (settingsToApply.textColor) {
                styles.color = settingsToApply.textColor;
            }
            if (settingsToApply.backgroundColor && settingsToApply.backgroundColor !== 'transparent') {
                styles.backgroundColor = settingsToApply.backgroundColor;
            }
        }
        return styles;
    }, [game.styleSettings]);


    const gameTitleDisplay = game.knowledgeBase.manualSaveName || game.knowledgeBase.worldConfig?.saveGameName || game.knowledgeBase.worldConfig?.theme || "Role Play AI";

    const currentLocation = game.knowledgeBase.discoveredLocations.find(l => l.id === game.knowledgeBase.currentLocationId);
    
    const economySubLocations = useMemo(() => {
        if (!currentLocation) return [];
        return game.knowledgeBase.discoveredLocations.filter(loc =>
            loc.parentLocationId === currentLocation.id &&
            (Object.values(GameTemplates.EconomyLocationType).includes(loc.locationType as any))
        );
    }, [currentLocation, game.knowledgeBase.discoveredLocations]);


    return (
        <div className={`h-screen flex flex-col text-gray-100 relative p-2 sm:p-4 transition-colors duration-1000 ease-in-out ${getBackgroundColorByTime(game.knowledgeBase.worldDate.timeOfDay)}`}>
             {!isReaderMode && <GameHeader gameTitleDisplay={gameTitleDisplay} />}
            
            <div className={`flex-grow flex flex-col bg-gray-850 shadow-xl rounded-lg overflow-hidden relative min-h-0`}>
                <StoryLog 
                    storyLogRef={storyLogRef}
                    displayedMessages={game.getMessagesForPage(game.currentPageDisplay)}
                    isLoadingUi={isLoadingUi}
                    isSummarizingUi={isSummarizingUi}
                    isCurrentlyActivePage={game.isCurrentlyActivePage}
                    knowledgeBase={game.knowledgeBase}
                    styleSettings={game.styleSettings}
                    messageIdBeingEdited={game.messageIdBeingEdited}
                    currentEditText={""} // The parent context will handle the actual edit text state
                    setCurrentEditText={() => {}} // Parent handles
                    onStartEditMessage={game.onStartEditMessage}
                    onSaveEditedMessage={game.onSaveEditedMessage}
                    onCancelEditMessage={game.onCancelEditMessage}
                    parseAndHighlightText={(text) => parseAndHighlightText(text, game.knowledgeBase, game.styleSettings, handleKeywordClick)}
                    getDynamicMessageStyles={getDynamicMessageStyles}
                    onScroll={handleScroll}
                    onClick={() => setIsReaderMode(prev => !prev)}
                />
                 {showScrollToBottom && (
                    <Button
                        onClick={scrollToBottom}
                        variant="secondary"
                        className={`!p-2 !rounded-full absolute right-4 z-20 opacity-70 hover:opacity-100 transition-opacity ${
                            isReaderMode ? 'bottom-4' : 'bottom-40'
                        }`}
                        title="Cuộn xuống cuối"
                        aria-label="Cuộn xuống cuối"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                        </svg>
                    </Button>
                )}
                 {!isReaderMode && (
                    <div className="flex-shrink-0">
                       {economySubLocations.length > 0 && game.isCurrentlyActivePage && !game.knowledgeBase.pendingCombat && !game.knowledgeBase.postCombatState && (
                            <div className="p-2 border-t border-gray-700 bg-gray-800 flex flex-wrap gap-2 justify-center">
                                {economySubLocations.map(loc => {
                                    let buttonLabel = loc.name;
                                    let action = () => {};
                                    if (loc.locationType === GameTemplates.EconomyLocationType.MARKETPLACE) {
                                        buttonLabel = VIETNAMESE.openMarketplaceButton || loc.name;
                                        action = () => game.setActiveEconomyModal({ type: 'marketplace', locationId: loc.id });
                                    } else if (loc.locationType === GameTemplates.EconomyLocationType.SHOPPING_CENTER) {
                                        buttonLabel = VIETNAMESE.openShoppingCenterButton || loc.name;
                                        action = () => game.setActiveEconomyModal({ type: 'shopping_center', locationId: loc.id });
                                    } else if (loc.locationType === GameTemplates.EconomyLocationType.AUCTION_HOUSE) {
                                        buttonLabel = VIETNAMESE.openAuctionHouseButton || loc.name;
                                        action = () => game.handleStartAuction(loc.id);
                                    } else if (loc.locationType === GameTemplates.EconomyLocationType.SLAVE_MARKET) {
                                        buttonLabel = VIETNAMESE.openSlaveMarketButton || loc.name;
                                        action = () => game.setActiveSlaveMarketModal({ locationId: loc.id });
                                    } else if (loc.locationType === GameTemplates.EconomyLocationType.SLAVE_AUCTION) {
                                        buttonLabel = VIETNAMESE.openSlaveAuctionButton || loc.name;
                                        action = () => game.handleStartSlaveAuction(loc.id);
                                    }
                                    
                                    return (
                                        <Button
                                            key={loc.id}
                                            variant="secondary"
                                            size="sm"
                                            className="text-xs border-amber-500 text-amber-300 hover:bg-amber-700 hover:text-white"
                                            onClick={action}
                                            disabled={isLoadingUi || isSummarizingUi || !!game.messageIdBeingEdited}
                                        >
                                            {buttonLabel}
                                        </Button>
                                    );
                                })}
                            </div>
                        )}
                        
                        {game.knowledgeBase.pendingCombat && !uiState.pendingCombatNoticeHidden ? (
                            <div className="p-4 bg-red-900/50 border-t-2 border-red-500 flex flex-col items-center justify-center gap-4">
                                <p className="text-lg font-bold text-red-300 animate-pulse">{VIETNAMESE.pendingCombatNotice}</p>
                                <div className="flex gap-4">
                                    <Button 
                                        variant="danger" 
                                        size="lg"
                                        onClick={() => game.setCurrentScreen(GameScreen.Combat)}
                                        disabled={isSummarizingUi || combatButtonCooldown > 0}
                                    >
                                        {combatButtonCooldown > 0 ? `${VIETNAMESE.startCombatButton} (${combatButtonCooldown}s)` : VIETNAMESE.startCombatButton}
                                    </Button>
                                    <Button 
                                        variant="secondary" 
                                        size="lg"
                                        onClick={() => setUiState(prev => ({ ...prev, pendingCombatNoticeHidden: true }))}
                                        disabled={isSummarizingUi}
                                    >
                                        {VIETNAMESE.skipCombatButton}
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="relative">
                                    <PlayerInputArea 
                                        latestMessageWithChoices={[...game.getMessagesForPage(game.currentPageDisplay)].reverse().find(msg => msg.type === 'narration' && msg.choices && msg.choices.length > 0)}
                                        showAiSuggestions={showAiSuggestions} setShowAiSuggestions={setShowAiSuggestions}
                                        playerInput={playerInput} setPlayerInput={setPlayerInput}
                                        currentActionType={currentActionType} setCurrentActionType={setCurrentActionType}
                                        isActionTypeDropdownOpen={isActionTypeDropdownOpen} setIsActionTypeDropdownOpen={setIsActionTypeDropdownOpen}
                                        actionTypeDropdownRef={actionTypeDropdownRef}
                                        selectedResponseLength={game.selectedResponseLength}
                                        setSelectedResponseLength={game.setSelectedResponseLength}
                                        isResponseLengthDropdownOpen={isResponseLengthDropdownOpen} setIsResponseLengthDropdownOpen={setIsResponseLengthDropdownOpen}
                                        responseLengthDropdownRef={responseLengthDropdownRef}
                                        isLoadingUi={isLoadingUi}
                                        isSummarizingUi={isSummarizingUi}
                                        isCurrentlyActivePage={game.isCurrentlyActivePage}
                                        messageIdBeingEdited={game.messageIdBeingEdited}
                                        handleChoiceClick={handleChoiceClick}
                                        handleSubmit={handleSubmit}
                                        choiceButtonStyles={getChoiceButtonStyles()}
                                    />
                                    {game.knowledgeBase.pendingCombat && uiState.pendingCombatNoticeHidden && (
                                        <Button
                                            variant="danger"
                                            className="absolute bottom-full right-4 mb-2 !p-3 rounded-full shadow-lg animate-pulse border-2 border-red-400 z-50"
                                            onClick={() => setUiState(prev => ({ ...prev, pendingCombatNoticeHidden: false }))}
                                            title={VIETNAMESE.pendingCombatNotice}
                                            disabled={isSummarizingUi}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12.75 0l-1.5 1.5 1.5 1.5m3 0h-3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z" />
                                            </svg>
                                            <span className="sr-only">{VIETNAMESE.pendingCombatNotice}</span>
                                        </Button>
                                    )}
                                </div>
                                <PaginationControls
                                    currentPage={game.currentPageDisplay}
                                    totalPages={game.totalPages}
                                    onPrev={game.onGoToPrevPage}
                                    onNext={game.onGoToNextPage}
                                    onJump={game.onJumpToPage}
                                    isSummarizing={isSummarizingUi || game.isUploadingAvatar}
                                />
                            </>
                        )}
                    </div>
                 )}
            </div>

            {/* Side Panels */}
            <OffCanvasPanel isOpen={isCharPanelOpen} onClose={() => setIsCharPanelOpen(false)} title={VIETNAMESE.characterPanelTitle} position="right">
                <CharacterSidePanel knowledgeBase={game.knowledgeBase} onItemClick={(item) => game.openEntityModal('item', item)} onSkillClick={(skill) => game.openEntityModal('skill', skill)} onPlayerAvatarUploadRequest={game.onUpdatePlayerAvatar} isUploadingPlayerAvatar={game.isUploadingAvatar} />
            </OffCanvasPanel>
             <OffCanvasPanel isOpen={isQuestsPanelOpen} onClose={() => setIsQuestsPanelOpen(false)} title={VIETNAMESE.questsPanelTitle} position="right">
                <QuestsSidePanel quests={game.knowledgeBase.allQuests} onQuestClick={(quest) => game.openEntityModal('quest', quest)} knowledgeBase={game.knowledgeBase} />
            </OffCanvasPanel>
             <OffCanvasPanel isOpen={isWorldPanelOpen} onClose={() => setIsWorldPanelOpen(false)} title={VIETNAMESE.worldPanelTitle} position="right">
                <WorldSidePanel 
                    knowledgeBase={game.knowledgeBase} 
                    onNpcClick={(npc) => game.openEntityModal('npc', npc)} 
                    onYeuThuClick={(yt) => game.openEntityModal('yeuThu', yt)}
                    onLocationClick={(loc) => game.openEntityModal('location', loc)} 
                    onLoreClick={(lore) => game.openEntityModal('lore', lore)} 
                    onFactionClick={(fac) => game.openEntityModal('faction', fac)}
                    onCompanionClick={(comp) => game.openEntityModal('companion', comp)}
                />
            </OffCanvasPanel>
            
            {/* Popover & Debug */}
            <MiniInfoPopover isOpen={popover.isOpen} targetRect={popover.targetRect} entity={popover.entity} entityType={popover.entityType} onClose={closePopover} knowledgeBase={game.knowledgeBase} />
            
            {/* Debug Panel with click-outside overlay */}
            {!isReaderMode && showDebugPanel && (
                <>
                    <div 
                        className="fixed inset-0 z-40 bg-black/5" 
                        onClick={() => setShowDebugPanel(false)}
                        aria-hidden="true"
                    />
                    <DebugPanelDisplay 
                        kb={game.knowledgeBase} 
                        sentPromptsLog={game.sentPromptsLog} 
                        rawAiResponsesLog={game.rawAiResponsesLog} 
                        sentEconomyPromptsLog={game.sentEconomyPromptsLog} 
                        receivedEconomyResponsesLog={game.receivedEconomyResponsesLog} 
                        sentGeneralSubLocationPromptsLog={game.sentGeneralSubLocationPromptsLog} 
                        receivedGeneralSubLocationResponsesLog={game.receivedGeneralSubLocationResponsesLog} 
                        latestPromptTokenCount={game.latestPromptTokenCount} 
                        summarizationResponsesLog={game.summarizationResponsesLog} 
                        sentCraftingPromptsLog={game.sentCraftingPromptsLog} 
                        receivedCraftingResponsesLog={game.receivedCraftingResponsesLog} 
                        sentNpcAvatarPromptsLog={game.sentNpcAvatarPromptsLog} 
                        retrievedRagContextLog={game.retrievedRagContextLog}
                        currentPageDisplay={game.currentPageDisplay} 
                        totalPages={game.totalPages} 
                        isAutoPlaying={game.isAutoPlaying} 
                        onToggleAutoPlay={game.onToggleAutoPlay} 
                        onStartDebugCombat={game.onStartDebugCombat} 
                        onProcessDebugTags={game.handleProcessDebugTags} 
                        isLoading={isLoadingUi} 
                        sentCombatSummaryPromptsLog={game.sentCombatSummaryPromptsLog}
                        receivedCombatSummaryResponsesLog={game.receivedCombatSummaryResponsesLog}
                        sentVictoryConsequencePromptsLog={game.sentVictoryConsequencePromptsLog}
                        receivedVictoryConsequenceResponsesLog={game.receivedVictoryConsequenceResponsesLog}
                        onClose={() => setShowDebugPanel(false)}
                    />
                </>
            )}
        </div>
    );
};

export default GameplayScreen;
