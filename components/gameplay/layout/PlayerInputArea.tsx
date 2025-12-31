
import React, { ChangeEvent, useState, useEffect } from 'react';
import { GameMessage, PlayerActionInputType, ResponseLength } from '../../../types';
import Button from '../../ui/Button';
import { VIETNAMESE } from '../../../constants';
import { useGame } from '../../../hooks/useGame';
import LoadingMiniGameContainer from '../minigames/LoadingMiniGameContainer';

interface PlayerInputAreaProps {
  latestMessageWithChoices: GameMessage | undefined;
  showAiSuggestions: boolean;
  setShowAiSuggestions: (show: boolean) => void;
  playerInput: string;
  setPlayerInput: (input: string) => void;
  currentActionType: PlayerActionInputType;
  setCurrentActionType: (type: PlayerActionInputType) => void;
  isActionTypeDropdownOpen: boolean;
  setIsActionTypeDropdownOpen: (isOpen: boolean) => void;
  actionTypeDropdownRef: React.RefObject<HTMLDivElement | null>;
  selectedResponseLength: ResponseLength;
  setSelectedResponseLength: (length: ResponseLength) => void;
  isResponseLengthDropdownOpen: boolean;
  setIsResponseLengthDropdownOpen: (isOpen: boolean) => void;
  responseLengthDropdownRef: React.RefObject<HTMLDivElement | null>;
  isLoadingUi: boolean;
  isSummarizingUi: boolean;
  isCurrentlyActivePage: boolean;
  messageIdBeingEdited: string | null;
  handleChoiceClick: (choiceText: string) => void;
  handleSubmit: (e: React.FormEvent) => void;
  choiceButtonStyles: React.CSSProperties;
}

const PlayerInputArea: React.FC<PlayerInputAreaProps> = ({
  latestMessageWithChoices,
  showAiSuggestions,
  setShowAiSuggestions,
  playerInput,
  setPlayerInput,
  currentActionType,
  setCurrentActionType,
  isActionTypeDropdownOpen,
  setIsActionTypeDropdownOpen,
  actionTypeDropdownRef,
  selectedResponseLength,
  setSelectedResponseLength,
  isResponseLengthDropdownOpen,
  setIsResponseLengthDropdownOpen,
  responseLengthDropdownRef,
  isLoadingUi,
  isSummarizingUi,
  isCurrentlyActivePage,
  messageIdBeingEdited,
  handleChoiceClick,
  handleSubmit,
  choiceButtonStyles,
}) => {
    const { setUiState, knowledgeBase } = useGame();
    const [isMiniGameVisible, setIsMiniGameVisible] = useState(true);

    useEffect(() => {
        if (isLoadingUi) {
            setIsMiniGameVisible(true);
        }
    }, [isLoadingUi]);

    const responseLengthOptions: { label: string, value: ResponseLength }[] = [
        { label: VIETNAMESE.responseLength_default, value: 'default' },
        { label: VIETNAMESE.responseLength_extraShort, value: 'extra-short' },
        { label: VIETNAMESE.responseLength_short, value: 'short' },
        { label: VIETNAMESE.responseLength_medium, value: 'medium' },
        { label: VIETNAMESE.responseLength_long, value: 'long' },
    ];

    const [secondsElapsed, setSecondsElapsed] = useState(0);
    const isButtonLoading = isLoadingUi && !isSummarizingUi;

    const canChallenge = isCurrentlyActivePage && !isLoadingUi && !isSummarizingUi && !messageIdBeingEdited;

    useEffect(() => {
        let intervalId: ReturnType<typeof setInterval>;
        if (isButtonLoading) {
            setSecondsElapsed(0);
            intervalId = setInterval(() => setSecondsElapsed((prev) => prev + 1), 1000);
        } else {
            setSecondsElapsed(0);
        }
        return () => { if (intervalId) clearInterval(intervalId); };
    }, [isButtonLoading]);

    const ChallengeButton = ({ isMobile }: { isMobile?: boolean }) => (
        <Button
            type="button"
            variant="danger"
            size={isMobile ? "lg" : "md"}
            className={ isMobile ? "w-2/5 rounded-r-none border-r border-red-800" : "!p-2.5" }
            onClick={() => setUiState(prev => ({ ...prev, isChallengeModalOpen: true }))}
            disabled={!canChallenge}
            title={VIETNAMESE.challengeButton}
        >
             <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12.75 0l-1.5 1.5 1.5 1.5m3 0h-3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z" />
             </svg>
        </Button>
    );

  if (isLoadingUi && !isSummarizingUi && isMiniGameVisible) {
      return (
          <div className="bg-gray-800 p-2 sm:p-3 border-t border-gray-700 flex-shrink-0 min-h-[100px] flex items-center justify-center">
               <LoadingMiniGameContainer onClose={() => setIsMiniGameVisible(false)} />
          </div>
      );
  }
    
  return (
    <div className="bg-gray-800 p-2 sm:p-3 border-t border-gray-700 flex-shrink-0">
      {latestMessageWithChoices?.choices && latestMessageWithChoices.choices.length > 0 && isCurrentlyActivePage && !isSummarizingUi && (
        <div className="mb-2">
          <Button type="button" variant="ghost" size="sm" className="w-full text-left justify-start py-1.5 px-2 text-xs text-indigo-300 hover:text-indigo-200 mb-1" onClick={() => setShowAiSuggestions(!showAiSuggestions)}>
            {showAiSuggestions ? VIETNAMESE.hideAiSuggestionsButton : VIETNAMESE.showAiSuggestionsButton}
          </Button>
          {showAiSuggestions && (
            <div className="flex flex-col space-y-2 max-h-32 overflow-y-auto custom-scrollbar pr-2">
              {latestMessageWithChoices.choices.map((choice, index) => (
                <Button 
                  key={index} 
                  variant="ghost" 
                  className="w-full text-left justify-start py-1.5 px-2 sm:py-2 sm:px-3 text-xs sm:text-sm whitespace-normal h-auto text-yellow-400 hover:text-yellow-200 border border-yellow-600/50 hover:border-yellow-500/80 hover:bg-yellow-900/30" 
                  onClick={() => handleChoiceClick(choice.text)} 
                  disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited} 
                  title={choice.text}
                  customStyles={choiceButtonStyles}
                >
                  {index + 1}. {choice.text}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-2">
        {/* --- MOBILE LAYOUT --- */}
        <div className="flex flex-col gap-2 sm:hidden">
            <textarea
                value={playerInput}
                onChange={(e) => setPlayerInput(e.target.value)}
                placeholder={!isCurrentlyActivePage ? "Chỉ có thể hành động ở trang hiện tại nhất." : VIETNAMESE.enterAction}
                className="w-full p-2.5 text-base bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 text-gray-100 placeholder-gray-400 resize-none h-20"
                rows={2}
                disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited}
            />
            <div className="flex gap-2">
                <div className="flex gap-2 shrink-0">
                    <div ref={actionTypeDropdownRef} className="relative flex-1">
                        <Button type="button" variant="secondary" size="md" className="w-full h-full justify-between" onClick={() => setIsActionTypeDropdownOpen(!isActionTypeDropdownOpen)} disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited}>
                            <span>{currentActionType === 'action' ? VIETNAMESE.inputTypeActionLabel : VIETNAMESE.inputTypeStoryLabel}</span>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </Button>
                        {isActionTypeDropdownOpen && ( <div className="absolute bottom-full left-0 mb-1 w-full bg-gray-600 rounded-md shadow-lg z-20"><a href="#" onClick={(e) => { e.preventDefault(); setCurrentActionType('action'); setIsActionTypeDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-200 hover:bg-indigo-500 rounded-t-md">{VIETNAMESE.inputTypeActionLabel}</a><a href="#" onClick={(e) => { e.preventDefault(); setCurrentActionType('story'); setIsActionTypeDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-200 hover:bg-indigo-500 rounded-b-md">{VIETNAMESE.inputTypeStoryLabel}</a></div> )}
                    </div>
                    <div ref={responseLengthDropdownRef} className="relative flex-1">
                         <Button type="button" variant="secondary" size="md" className="w-full h-full justify-between" onClick={() => setIsResponseLengthDropdownOpen(!isResponseLengthDropdownOpen)} disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited}>
                            <span>{responseLengthOptions.find(o => o.value === selectedResponseLength)?.label}</span>
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </Button>
                        {isResponseLengthDropdownOpen && ( <div className="absolute bottom-full right-0 mb-1 w-max bg-gray-600 rounded-md shadow-lg z-20">{responseLengthOptions.map(opt => ( <a key={opt.value} href="#" onClick={(e) => { e.preventDefault(); setSelectedResponseLength(opt.value); setIsResponseLengthDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-200 hover:bg-indigo-500 first:rounded-t-md last:rounded-b-md">{opt.label}</a>))}</div> )}
                    </div>
                </div>
                <div className="flex w-full">
                    <ChallengeButton isMobile={true} />
                    <Button type="submit" size="lg" className="w-3/5 rounded-l-none" disabled={isLoadingUi || isSummarizingUi || playerInput.trim() === "" || !isCurrentlyActivePage || !!messageIdBeingEdited} isLoading={isButtonLoading} loadingText={`${VIETNAMESE.sendingAction} (${secondsElapsed}s)`}>
                        {VIETNAMESE.sendInputButton}
                    </Button>
                </div>
            </div>
        </div>

        {/* --- DESKTOP LAYOUT --- */}
        <div className="hidden sm:flex gap-2 items-center">
            <ChallengeButton />
            <textarea
                value={playerInput}
                onChange={(e) => setPlayerInput(e.target.value)}
                placeholder={!isCurrentlyActivePage ? "Chỉ có thể hành động ở trang hiện tại nhất." : VIETNAMESE.enterAction}
                className="flex-grow w-full p-2.5 text-base bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 text-gray-100 placeholder-gray-400 resize-none"
                rows={1}
                disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmit(e as any);
                    }
                }}
            />
             <div className="flex gap-2 shrink-0">
                <div ref={actionTypeDropdownRef} className="relative">
                    <Button type="button" variant="secondary" size="md" className="justify-between" onClick={() => setIsActionTypeDropdownOpen(!isActionTypeDropdownOpen)} disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited}>
                        <span>{currentActionType === 'action' ? VIETNAMESE.inputTypeActionLabel : VIETNAMESE.inputTypeStoryLabel}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                    </Button>
                    {isActionTypeDropdownOpen && ( <div className="absolute bottom-full left-0 mb-1 w-full bg-gray-600 rounded-md shadow-lg z-20"><a href="#" onClick={(e) => { e.preventDefault(); setCurrentActionType('action'); setIsActionTypeDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-200 hover:bg-indigo-500 rounded-t-md">{VIETNAMESE.inputTypeActionLabel}</a><a href="#" onClick={(e) => { e.preventDefault(); setCurrentActionType('story'); setIsActionTypeDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-200 hover:bg-indigo-500 rounded-b-md">{VIETNAMESE.inputTypeStoryLabel}</a></div> )}
                </div>
                <div ref={responseLengthDropdownRef} className="relative">
                     <Button type="button" variant="secondary" size="md" className="justify-between" onClick={() => setIsResponseLengthDropdownOpen(!isResponseLengthDropdownOpen)} disabled={isLoadingUi || isSummarizingUi || !isCurrentlyActivePage || !!messageIdBeingEdited}>
                        <span>{responseLengthOptions.find(o => o.value === selectedResponseLength)?.label}</span>
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                    </Button>
                    {isResponseLengthDropdownOpen && ( <div className="absolute bottom-full right-0 mb-1 w-max bg-gray-600 rounded-md shadow-lg z-20">{responseLengthOptions.map(opt => ( <a key={opt.value} href="#" onClick={(e) => { e.preventDefault(); setSelectedResponseLength(opt.value); setIsResponseLengthDropdownOpen(false); }} className="block px-4 py-2 text-sm text-gray-200 hover:bg-indigo-500 first:rounded-t-md last:rounded-b-md">{opt.label}</a>))}</div> )}
                </div>
            </div>
            <Button type="submit" size="lg" disabled={isLoadingUi || isSummarizingUi || playerInput.trim() === "" || !isCurrentlyActivePage || !!messageIdBeingEdited} isLoading={isButtonLoading} loadingText={`${VIETNAMESE.sendingAction} (${secondsElapsed}s)`}>
                {VIETNAMESE.sendInputButton}
            </Button>
        </div>
      </form>
    </div>
  );
};

export default PlayerInputArea;
