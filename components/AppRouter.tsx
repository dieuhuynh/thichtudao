
import React, { Suspense } from 'react';
import { GameScreen } from '../types';
import { useGame } from '../hooks/useGame';
import Spinner from './ui/Spinner'; // Import the Spinner for fallback UI

// Eagerly load the initial screen as it's always the first thing shown
import InitialScreen from './InitialScreen';

// Lazy load all other screens
const GameSetupScreen = React.lazy(() => import('./GameSetupScreen'));
const GameplayScreen = React.lazy(() => import('./GameplayScreen'));
const EquipmentScreen = React.lazy(() => import('./gameplay/equipment/EquipmentScreen'));
const CraftingScreen = React.lazy(() => import('./gameplay/crafting/CraftingScreen'));
const ApiSettingsScreen = React.lazy(() => import('./ApiSettingsScreen').then(module => ({ default: module.ApiSettingsScreen })));
const LoadGameScreen = React.lazy(() => import('./LoadGameScreen'));
const StorageSettingsScreen = React.lazy(() => import('./StorageSettingsScreen').then(module => ({ default: module.StorageSettingsScreen })));
const ImportExportScreen = React.lazy(() => import('./ImportExportScreen'));
const MapPanel = React.lazy(() => import('./gameplay/map/MapPanel'));
const CombatScreen = React.lazy(() => import('./CombatScreen'));
const AuctionScreen = React.lazy(() => import('./AuctionScreen'));
const CultivationScreen = React.lazy(() => import('./CultivationScreen'));
const CompanionManagementScreen = React.lazy(() => import('./CompanionManagementScreen'));
const PrisonerManagementScreen = React.lazy(() => import('./PrisonerManagementScreen'));
const CompanionEquipmentScreen = React.lazy(() => import('./gameplay/equipment/CompanionEquipmentScreen').then(module => ({ default: module.CompanionEquipmentScreen })));
const SlaveAuctionScreen = React.lazy(() => import('./SlaveAuctionScreen'));
const PromptsScreen = React.lazy(() => import('./PromptsScreen'));


const AppRouter: React.FC = () => {
    const game = useGame();

    const renderScreen = () => {
        switch (game.currentScreen) {
            case GameScreen.Initial:
                return <InitialScreen 
                    setCurrentScreen={game.setCurrentScreen} 
                    onSignOut={() => {}} // Firebase removed
                    isFirebaseLoading={false} // Firebase removed
                />;
            case GameScreen.GameSetup:
                return <GameSetupScreen 
                    setCurrentScreen={game.setCurrentScreen} 
                    onSetupComplete={game.handleSetupComplete} 
                />;
            case GameScreen.Gameplay:
                return <GameplayScreen />;
            case GameScreen.Equipment: 
                return <EquipmentScreen
                    knowledgeBase={game.knowledgeBase}
                    setCurrentScreen={game.setCurrentScreen}
                    onUpdateEquipment={game.handleUpdateEquipment}
                />;
            case GameScreen.CompanionEquipment:
                return <CompanionEquipmentScreen />;
            case GameScreen.Crafting:
                return <CraftingScreen
                    knowledgeBase={game.knowledgeBase}
                    setCurrentScreen={game.setCurrentScreen}
                    onCraftItem={game.handleCraftItem}
                    isCrafting={game.isCraftingItem}
                />;
            case GameScreen.Map:
                return <MapPanel
                    knowledgeBase={game.knowledgeBase}
                    setCurrentScreen={game.setCurrentScreen}
                />;
            case GameScreen.Auction:
                return <AuctionScreen
                    knowledgeBase={game.knowledgeBase}
                    onPlaceBid={game.handlePlayerAuctionAction}
                    onAuctioneerCall={game.handleAuctioneerCall}
                    onSkipItem={game.handleSkipAuctionItem}
                    onLeave={() => {
                        game.setKnowledgeBase(prev => ({ ...prev, auctionState: null }));
                        game.setCurrentScreen(GameScreen.Gameplay);
                    }}
                    isLoading={game.isLoadingApi}
                    sentEconomyPromptsLog={game.sentEconomyPromptsLog}
                    receivedEconomyResponsesLog={game.receivedEconomyResponsesLog}
                />;
             case GameScreen.SlaveAuction:
                return <SlaveAuctionScreen
                    knowledgeBase={game.knowledgeBase}
                    onPlaceBid={game.handlePlayerSlaveAuctionAction}
                    onAuctioneerCall={game.handleSlaveAuctioneerCall}
                    onSkipItem={game.handleSkipSlaveAuctionItem}
                    onLeave={() => {
                        game.setKnowledgeBase(prev => ({ ...prev, slaveAuctionState: null }));
                        game.setCurrentScreen(GameScreen.Gameplay);
                    }}
                    isLoading={game.isLoadingApi}
                    sentEconomyPromptsLog={game.sentEconomyPromptsLog}
                    receivedEconomyResponsesLog={game.receivedEconomyResponsesLog}
                />;
            case GameScreen.Combat:
                return <CombatScreen
                    knowledgeBase={game.knowledgeBase}
                    onCombatEnd={game.handleCombatEnd}
                    currentPageMessagesLog={game.currentPageMessagesLog}
                    previousPageSummaries={game.previousPageSummaries}
                    lastNarrationFromPreviousPage={game.lastNarrationFromPreviousPage}
                />;
            case GameScreen.Cultivation:
                return <CultivationScreen
                    knowledgeBase={game.knowledgeBase}
                    onStartCultivation={game.handleStartCultivation}
                    onExit={game.handleExitCultivation}
                    isLoading={game.isCultivating}
                    setCurrentScreen={game.setCurrentScreen}
                />;
            case GameScreen.CompanionManagement:
                return <CompanionManagementScreen />;
            case GameScreen.PrisonerManagement:
                return <PrisonerManagementScreen />;
            case GameScreen.Prompts:
                return <PromptsScreen />;
            case GameScreen.ApiSettings:
                return <ApiSettingsScreen 
                    setCurrentScreen={game.setCurrentScreen} 
                    apiSettingsReturnScreen={game.apiSettingsReturnScreen}
                    onSettingsSavedNotification={() => {
                        game.showNotification("Cài đặt API đã được lưu. Các thay đổi sẽ có hiệu lực ngay.", "success");
                    }}
                    knowledgeBase={game.knowledgeBase}
                    setKnowledgeBase={game.setKnowledgeBase}
                />;
            case GameScreen.LoadGameSelection:
                return <LoadGameScreen
                    setCurrentScreen={game.setCurrentScreen}
                    onLoadGame={game.onLoadGame}
                    notify={game.showNotification}
                    storageType={game.storageSettings.storageType}
                />;
            case GameScreen.StorageSettings:
                return <StorageSettingsScreen
                    setCurrentScreen={game.setCurrentScreen}
                    onSettingsSaved={game.onSettingsSaved}
                />;
            case GameScreen.ImportExport:
                return <ImportExportScreen
                    setCurrentScreen={game.setCurrentScreen}
                    storageType={game.storageSettings.storageType}
                    notify={game.showNotification}
                    fetchSaveGames={game.fetchSaveGamesForImportExport}
                    loadSpecificGameData={game.loadSpecificGameDataForExport}
                    importGameData={game.handleImportGameData}
                />;
            default:
                return <div>Error: Unknown screen</div>;
        }
    };

    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-gray-900">
                <Spinner text="Đang tải..." />
            </div>
        }>
            {renderScreen()}
        </Suspense>
    );
};

export default AppRouter;
