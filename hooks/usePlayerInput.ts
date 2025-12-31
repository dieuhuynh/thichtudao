
// FIX: Add React import to resolve namespace errors.
import React, { useState, useRef, useCallback } from 'react';
import { PlayerActionInputType, ResponseLength } from '../types';

interface UsePlayerInputProps {
  onPlayerAction: (action: string, isChoice: boolean, inputType: PlayerActionInputType, responseLength: ResponseLength) => Promise<void>;
  isLoading: boolean;
  isSummarizing: boolean;
  isCurrentlyActivePage: boolean;
  messageIdBeingEdited: string | null;
  selectedResponseLength: ResponseLength;
  setSelectedResponseLength: (length: ResponseLength) => void;
}

export const usePlayerInput = ({ 
  onPlayerAction, 
  isLoading, 
  isSummarizing, 
  isCurrentlyActivePage, 
  messageIdBeingEdited,
  selectedResponseLength,
  setSelectedResponseLength
}: UsePlayerInputProps) => {
  const [playerInput, setPlayerInput] = useState('');
  const [currentActionType, setCurrentActionType] = useState<PlayerActionInputType>('action');
  const [isActionTypeDropdownOpen, setIsActionTypeDropdownOpen] = useState(false);
  const [isResponseLengthDropdownOpen, setIsResponseLengthDropdownOpen] = useState(false);
  const [showAiSuggestions, setShowAiSuggestions] = useState(true);

  const actionTypeDropdownRef = useRef<HTMLDivElement | null>(null);
  const responseLengthDropdownRef = useRef<HTMLDivElement | null>(null);
  
  const handleChoiceClick = useCallback(async (choiceText: string) => {
    if (!isLoading && !isSummarizing && isCurrentlyActivePage) {
      try {
        await onPlayerAction(choiceText, true, 'action', selectedResponseLength);
        setPlayerInput('');
      } catch (e) {
        // Do nothing or log error, input remains
        console.error("Choice action failed:", e);
      }
    }
  }, [isLoading, isSummarizing, isCurrentlyActivePage, onPlayerAction, selectedResponseLength]);
  
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (playerInput.trim() && !isLoading && !isSummarizing && isCurrentlyActivePage && !messageIdBeingEdited) {
      try {
        await onPlayerAction(playerInput.trim(), false, currentActionType, selectedResponseLength);
        setPlayerInput(''); // Only clear if successful
      } catch (e) {
        // Keep input if error occurred
        console.error("Player action failed, preserving input:", e);
      }
    }
  }, [playerInput, isLoading, isSummarizing, isCurrentlyActivePage, messageIdBeingEdited, onPlayerAction, currentActionType, selectedResponseLength]);

  return {
    playerInput,
    setPlayerInput,
    currentActionType,
    setCurrentActionType,
    selectedResponseLength,
    setSelectedResponseLength,
    isActionTypeDropdownOpen,
    setIsActionTypeDropdownOpen,
    isResponseLengthDropdownOpen,
    setIsResponseLengthDropdownOpen,
    showAiSuggestions,
    setShowAiSuggestions,
    actionTypeDropdownRef,
    responseLengthDropdownRef,
    handleChoiceClick,
    handleSubmit,
  };
};
