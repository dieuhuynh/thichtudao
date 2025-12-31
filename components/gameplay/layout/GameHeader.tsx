import React, { useState, useRef, useEffect } from 'react';
import { GameScreen } from '../../../types';
import Button from '../../ui/Button';
import { VIETNAMESE } from '../../../constants';
import { useGame } from '../../../hooks/useGame';

interface GameHeaderProps {
  gameTitleDisplay: string;
}

const GameHeader: React.FC<GameHeaderProps> = ({ gameTitleDisplay }) => {
    const game = useGame();
    const { 
        apiKeyDisplay, setCurrentScreen, isSummarizingNextPageTransition, 
        isLoadingApi, isUploadingAvatar, isSavingGame, knowledgeBase, 
        onQuit, onRollbackTurn, onSaveGame, 
        isCharPanelOpen, setIsCharPanelOpen, 
        isQuestsPanelOpen, setIsQuestsPanelOpen, 
        isWorldPanelOpen, setIsWorldPanelOpen, 
        showDebugPanel, setShowDebugPanel, 
        setIsStyleSettingsModalOpen,
        setIsCompanionSelectionModalOpen // NEW
    } = game;

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const menuButtonClass = "w-full !justify-start";

    const isSummarizingUi = isSummarizingNextPageTransition || game.isSummarizingOnLoad;
    const isLoadingUi = isLoadingApi || isUploadingAvatar;
    const isPlayerRestricted = !!knowledgeBase.playerStats.playerSpecialStatus;
    const currentLocation = knowledgeBase.discoveredLocations.find(l => l.id === knowledgeBase.currentLocationId);
    const isLocationSafe = !!currentLocation?.isSafeZone;
    const isSaveDisabled = isSavingGame || isLoadingUi || isSummarizingUi;
    const isStopButtonDisabled = isSummarizingUi || (!isLoadingUi && !(knowledgeBase.turnHistory && knowledgeBase.turnHistory.length > 1));

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [menuRef]);

    const handleMenuAction = (action: () => void) => {
        return () => {
            action();
            setIsMenuOpen(false);
        };
    };

  return (
    <header className="relative flex justify-between items-center w-full p-2 bg-gray-900 flex-shrink-0 mb-2 rounded-lg shadow-md">
        <div className="flex items-center gap-2 sm:gap-4">
            {/* Menu Button */}
            <div ref={menuRef} className="relative z-30">
                <Button
                    onClick={() => setIsMenuOpen(prev => !prev)}
                    variant="secondary"
                    size="md"
                    className="p-3"
                    title="Mở Menu Chức Năng"
                    aria-haspopup="true"
                    aria-expanded={isMenuOpen}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                </Button>

                {isMenuOpen && (
                        <div className="absolute left-0 top-full mt-2 w-56 bg-gray-800 rounded-md shadow-lg border border-gray-600 max-h-96 overflow-y-auto custom-scrollbar">
                        <div className="p-2 flex flex-col space-y-1">
                            {/* API Key display for all screen sizes inside menu */}
                            {apiKeyDisplay && (
                                <div className="md:hidden px-2 py-1.5 mb-1 border-b border-gray-700 text-xs text-amber-300 flex items-center gap-1.5">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M18 8a6 6 0 01-7.743 5.743L10 14l-1 1-1 1H6v2H2v-4l4.257-4.257A6 6 0 1118 8zm-6-4a4 4 0 100 8 4 4 0 000-8z" clipRule="evenodd" />
                                    </svg>
                                    <span>{apiKeyDisplay}</span>
                                </div>
                            )}

                            <Button onClick={handleMenuAction(() => setIsCharPanelOpen(true))} variant="ghost" size="sm" aria-pressed={isCharPanelOpen} disabled={isSummarizingUi} className={`${menuButtonClass} ${isCharPanelOpen ? 'bg-indigo-600 text-white' : ''}`} title={VIETNAMESE.characterButton}>
                                {VIETNAMESE.characterButton}
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.Equipment))} variant="ghost" size="sm" disabled={isSummarizingUi} className={menuButtonClass} title={VIETNAMESE.equipmentButton}>
                                {VIETNAMESE.equipmentButton}
                            </Button>
                             <Button onClick={handleMenuAction(() => setIsCompanionSelectionModalOpen(true))} variant="ghost" size="sm" disabled={isSummarizingUi || isPlayerRestricted} className={`${menuButtonClass} text-cyan-300`} title="Chọn đội hình chiến đấu">
                                Đội Hình
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.CompanionManagement))} variant="ghost" size="sm" disabled={isSummarizingUi || isPlayerRestricted} className={menuButtonClass} title={VIETNAMESE.companionManagementButton}>
                                {VIETNAMESE.companionManagementButton}
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.CompanionEquipment))} variant="ghost" size="sm" disabled={isSummarizingUi || isPlayerRestricted} className={menuButtonClass} title={"Trang Bị Hậu Cung"}>
                                Trang Bị Hậu Cung
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.PrisonerManagement))} variant="ghost" size="sm" disabled={isSummarizingUi || isPlayerRestricted} className={menuButtonClass} title={VIETNAMESE.prisonerManagementButton}>
                                {VIETNAMESE.prisonerManagementButton}
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.Map))} variant="ghost" size="sm" disabled={isSummarizingUi} className={menuButtonClass}>
                                {VIETNAMESE.mapButton}
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.Crafting))} variant="ghost" size="sm" disabled={isSummarizingUi || isPlayerRestricted} className={menuButtonClass} title={VIETNAMESE.craftingButton}>
                                {VIETNAMESE.craftingButton}
                            </Button>
                            {isLocationSafe && (
                                <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.Cultivation))} variant="ghost" size="sm" disabled={isSummarizingUi || isLoadingUi || isPlayerRestricted} className={menuButtonClass} title={VIETNAMESE.cultivationButton}>
                                    {VIETNAMESE.cultivationButton}
                                </Button>
                            )}
                            <Button onClick={handleMenuAction(() => setIsWorldPanelOpen(true))} variant="ghost" size="sm" aria-pressed={isWorldPanelOpen} disabled={isSummarizingUi} className={`${menuButtonClass} ${isWorldPanelOpen ? 'bg-indigo-600 text-white' : ''}`}>
                                {VIETNAMESE.worldButton}
                            </Button>
                            <Button onClick={handleMenuAction(() => setIsQuestsPanelOpen(true))} variant="ghost" size="sm" aria-pressed={isQuestsPanelOpen} disabled={isSummarizingUi} className={`${menuButtonClass} ${isQuestsPanelOpen ? 'bg-indigo-600 text-white' : ''}`} title={VIETNAMESE.questsButton}>
                                {VIETNAMESE.questsButton}
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setCurrentScreen(GameScreen.Prompts))} variant="ghost" size="sm" disabled={isSummarizingUi} className={menuButtonClass} title="Lời nhắc cho AI">
                                Lời Nhắc
                            </Button>
                            <Button onClick={handleMenuAction(() => game.setIsStyleSettingsModalOpen(true))} variant="ghost" size="sm" disabled={isSummarizingUi} className={menuButtonClass} title={VIETNAMESE.gameplaySettingsButton}>
                                {VIETNAMESE.gameplaySettingsButton}
                            </Button>

                            <div className="my-1 border-t border-gray-600"></div>

                            <Button onClick={handleMenuAction(onRollbackTurn)} variant="ghost" size="sm" disabled={isStopButtonDisabled} title={isLoadingUi ? "Dừng nhận phản hồi và lùi lượt" : VIETNAMESE.rollbackTurn} className={`${menuButtonClass} text-amber-300 hover:bg-amber-700 hover:text-white`}>
                                {VIETNAMESE.stopButtonShort || VIETNAMESE.stopButton}
                            </Button>
                            <Button onClick={handleMenuAction(onSaveGame)} variant="ghost" size="sm" disabled={isSaveDisabled} isLoading={isSavingGame} loadingText="Đang lưu..." title={VIETNAMESE.saveGameButton} className={menuButtonClass}>
                                {VIETNAMESE.saveGameButtonShort || VIETNAMESE.saveGameButton}
                            </Button>
                            <Button onClick={handleMenuAction(game.onDownloadSaveFile)} variant="ghost" size="sm" disabled={isSaveDisabled} title="Tải file lưu về máy (.sav.gz)" className={menuButtonClass}>
                                Tải File Lưu
                            </Button>
                            <Button onClick={handleMenuAction(() => setShowDebugPanel(!showDebugPanel))} variant="ghost" size="sm" className={`${menuButtonClass} text-yellow-300 hover:bg-yellow-700 hover:text-white`}>
                                Debug Panel
                            </Button>
                            <Button onClick={handleMenuAction(onQuit)} variant="ghost" size="sm" disabled={isSummarizingUi} className={`${menuButtonClass} text-red-400 hover:bg-red-700 hover:text-white`}>
                                {VIETNAMESE.quitGameButtonShort || VIETNAMESE.quitGameButton}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
            {/* API Key Display for Medium screens and up */}
            {apiKeyDisplay && (
                <div
                    className="hidden md:flex justify-center items-center gap-1.5 text-xs text-amber-300 bg-black/30 px-2 py-1 rounded-md border border-amber-700/50"
                    title={apiKeyDisplay}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M18 8a6 6 0 01-7.743 5.743L10 14l-1 1-1 1H6v2H2v-4l4.257-4.257A6 6 0 1118 8zm-6-4a4 4 0 100 8 4 4 0 000-8z" clipRule="evenodd" />
                    </svg>
                    <span>{apiKeyDisplay}</span>
                </div>
            )}
        </div>
        
        <h1
            className="text-sm sm:text-base font-bold text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-cyan-500 to-blue-600 truncate max-w-[150px] sm:max-w-xs text-right absolute top-1/2 right-4 -translate-y-1/2"
            title={gameTitleDisplay}
        >
            {gameTitleDisplay}
        </h1>
    </header>
  );
};

export default GameHeader;
