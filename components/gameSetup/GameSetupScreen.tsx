// FIX: Add React import to resolve JSX namespace error
import React, { useState, useCallback, ChangeEvent, useRef, useEffect } from 'react';
// FIX: Add GeneratedWorldElements to the type import to resolve its usage.
import { GameScreen, WorldSettings, StartingSkill, StartingItem, StartingNPC, StartingLore, StartingLocation, StartingFaction, PlayerStats, GenreType, WorldDate, StartingYeuThu, RaceCultivationSystem, GeneratedWorldElements } from '../types'; 
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { VIETNAMESE, DEFAULT_WORLD_SETTINGS, CUSTOM_GENRE_VALUE, MAX_TOKENS_FANFIC, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE, DEFAULT_NSFW_DESCRIPTION_STYLE } from '../constants';
import { generateWorldDetailsFromStory, generateFanfictionWorldDetails, countTokens, generateCompletionForWorldDetails } from '../services/geminiService';
import * as GameTemplates from '../templates';

// Import tab components
import AIAssistTab from './gameSetup/tabs/AIAssistTab';
import CharacterStoryTab from './gameSetup/tabs/CharacterStoryTab';
import WorldSettingsTab from './gameSetup/tabs/WorldSettingsTab';
import StartingElementsTab from './gameSetup/tabs/StartingElementsTab';

interface GameSetupScreenProps {
  setCurrentScreen: (screen: GameScreen) => void;
  onSetupComplete: (settings: WorldSettings, uploadedAvatarData?: string | null) => void;
}

type SetupTab = 'aiAssist' | 'characterStory' | 'worldSettings' | 'startingElements';

const activeTabStyle = "whitespace-nowrap py-3 px-3 sm:px-4 border-b-2 font-medium text-xs sm:text-sm border-indigo-500 text-indigo-400 focus:outline-none";
const inactiveTabStyle = "whitespace-nowrap py-3 px-3 sm:px-4 border-b-2 font-medium text-xs sm:text-sm border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500 focus:outline-none";

// FIX: Changed component signature to use React.FC to resolve JSX namespace error and for consistency.
const GameSetupScreen: React.FC<GameSetupScreenProps> = ({ setCurrentScreen, onSetupComplete }) => {
  const [settings, setSettings] = useState<WorldSettings>({
    ...DEFAULT_WORLD_SETTINGS,
    saveGameName: DEFAULT_WORLD_SETTINGS.saveGameName || '',
    genre: DEFAULT_WORLD_SETTINGS.genre,
    customGenreName: DEFAULT_WORLD_SETTINGS.customGenreName || '',
    isCultivationEnabled: DEFAULT_WORLD_SETTINGS.isCultivationEnabled,
    startingSkills: [...(DEFAULT_WORLD_SETTINGS.startingSkills || [])],
    startingItems: (DEFAULT_WORLD_SETTINGS.startingItems || []).map(item => ({
        ...item, 
        category: item.category || GameTemplates.ItemCategory.MISCELLANEOUS, 
        quantity: item.quantity || 1
    })),
    startingNPCs: [...(DEFAULT_WORLD_SETTINGS.startingNPCs || [])],
    startingYeuThu: [...(DEFAULT_WORLD_SETTINGS.startingYeuThu || [])], // New
    startingLore: [...(DEFAULT_WORLD_SETTINGS.startingLore || [])],
    startingLocations: [...(DEFAULT_WORLD_SETTINGS.startingLocations || [])],
    startingFactions: [...(DEFAULT_WORLD_SETTINGS.startingFactions || [])],
    originalStorySummary: DEFAULT_WORLD_SETTINGS.originalStorySummary || "",
    raceCultivationSystems: [...(DEFAULT_WORLD_SETTINGS.raceCultivationSystems || [])], // NEW
    yeuThuRealmSystem: DEFAULT_WORLD_SETTINGS.yeuThuRealmSystem, // NEW
    canhGioiKhoiDau: DEFAULT_WORLD_SETTINGS.canhGioiKhoiDau,
    playerAvatarUrl: DEFAULT_WORLD_SETTINGS.playerAvatarUrl,
    playerSpiritualRoot: DEFAULT_WORLD_SETTINGS.playerSpiritualRoot, // Added
    playerSpecialPhysique: DEFAULT_WORLD_SETTINGS.playerSpecialPhysique, // Added
    nsfwMode: DEFAULT_WORLD_SETTINGS.nsfwMode || false,
    nsfwDescriptionStyle: DEFAULT_WORLD_SETTINGS.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE,
    violenceLevel: DEFAULT_WORLD_SETTINGS.violenceLevel || DEFAULT_VIOLENCE_LEVEL,
    storyTone: DEFAULT_WORLD_SETTINGS.storyTone || DEFAULT_STORY_TONE,
    startingDate: DEFAULT_WORLD_SETTINGS.startingDate,
    startingCurrency: DEFAULT_WORLD_SETTINGS.startingCurrency,
  });

  const [activeTab, setActiveTab] = useState<SetupTab>('aiAssist');

  // Player Avatar states
  const [playerAvatarPreviewUrl, setPlayerAvatarPreviewUrl] = useState<string | null>(null);
  const [playerUploadedAvatarData, setPlayerUploadedAvatarData] = useState<string | null>(null);


  // State related to AI Assist Tab
  const [storyIdea, setStoryIdea] = useState('');
  // isOriginalStoryIdeaNsfw removed, use settings.nsfwMode
  const [fanficSourceType, setFanficSourceType] = useState<'name' | 'file'>('name');
  const [fanficStoryName, setFanficStoryName] = useState('');
  const [fanficFile, setFanficFile] = useState<File | null>(null);
  const [fanficFileContent, setFanficFileContent] = useState<string | null>(null);
  const [fanficTokenCount, setFanficTokenCount] = useState<number | null>(null);
  const [fanficPlayerDescription, setFanficPlayerDescription] = useState('');
  // isFanficIdeaNsfw removed, use settings.nsfwMode
  const [originalStorySummary, setOriginalStorySummary] = useState<string>(settings.originalStorySummary || '');
  const [showOriginalStorySummaryInput, setShowOriginalStorySummaryInput] = useState<boolean>(!!settings.originalStorySummary);
  const fanficFileInputRef = useRef<HTMLInputElement>(null);


  // General state for screen
  const [isGeneratingDetails, setIsGeneratingDetails] = useState(false);
  const [generatorMessage, setGeneratorMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isGeneratingFanficDetails, setIsGeneratingFanficDetails] = useState(false);
  const [isGeneratingCompletion, setIsGeneratingCompletion] = useState(false); // NEW STATE
  const [isLoadingTokens, setIsLoadingTokens] = useState(false);
  const importSettingsFileRef = useRef<HTMLInputElement>(null);
  const [rawApiResponseText, setRawApiResponseText] = useState<string | null>(null);
  const [showRawResponseModal, setShowRawResponseModal] = useState(false);
  const [sentWorldGenPrompt, setSentWorldGenPrompt] = useState<string | null>(null);
  const [showSentPromptModal, setShowSentPromptModal] = useState(false);
  
  // State for StartingElementsTab collapsible sections
  const [isSkillsSectionOpen, setIsSkillsSectionOpen] = useState(false);
  const [isItemsSectionOpen, setIsItemsSectionOpen] = useState(false);
  const [isNpcsSectionOpen, setIsNpcsSectionOpen] = useState(false);
  const [isYeuThuSectionOpen, setIsYeuThuSectionOpen] = useState(false); // New
  const [isLoreSectionOpen, setIsLoreSectionOpen] = useState(false);
  const [isLocationsSectionOpen, setIsLocationsSectionOpen] = useState(false);
  const [isFactionsSectionOpen, setIsFactionsSectionOpen] = useState(false);

  const processItemDetails = (items: StartingItem[]): StartingItem[] => {
    if (!items) return [];
    return items.map(item => {
        if (item.category === GameTemplates.ItemCategory.EQUIPMENT && item.equipmentDetails) {
            const newItem = { ...item, equipmentDetails: { ...item.equipmentDetails } };

            // Process statBonusesString into a structured object
            if (newItem.equipmentDetails.statBonusesString && !newItem.equipmentDetails.statBonuses) {
                try {
                    const parsedBonuses = JSON.parse(newItem.equipmentDetails.statBonusesString);
                    newItem.equipmentDetails.statBonuses = parsedBonuses;
                } catch (e) {
                    console.error("Failed to parse statBonusesJSON:", newItem.equipmentDetails.statBonusesString, e);
                    newItem.equipmentDetails.statBonuses = {};
                }
            }

            // Process uniqueEffectsString into an array
            if (newItem.equipmentDetails.uniqueEffectsString && !newItem.equipmentDetails.uniqueEffects) {
                newItem.equipmentDetails.uniqueEffects = newItem.equipmentDetails.uniqueEffectsString.split(';').map(s => s.trim()).filter(Boolean);
            }
            return newItem;
        }
        return item;
    });
  };

  // Effect 1: When raw avatar data changes (e.g., user uploads, AI generates base64, user types URL that is passed via onPlayerAvatarDataChange in CharacterStoryTab)
  // This data is the "source of truth" for the current user interaction for preview.
  useEffect(() => {
    if (playerUploadedAvatarData && (playerUploadedAvatarData.startsWith('http') || playerUploadedAvatarData.startsWith('data:'))) {
      setPlayerAvatarPreviewUrl(playerUploadedAvatarData);
    } else if (!playerUploadedAvatarData) {
      setPlayerAvatarPreviewUrl(null);
    }
    // If playerUploadedAvatarData is some placeholder like "uploaded_via_file", this effect won't set a preview from it.
    // The preview would only be set if actual base64 or URL data is in playerUploadedAvatarData.
  }, [playerUploadedAvatarData]);

  // Effect 2: When settings.playerAvatarUrl changes (e.g., due to import, or AI assist directly modifying settings)
  // This needs to synchronize playerUploadedAvatarData and playerAvatarPreviewUrl
  useEffect(() => {
    if (settings.playerAvatarUrl) {
      if (settings.playerAvatarUrl.startsWith('http') || settings.playerAvatarUrl.startsWith('data:')) {
        // If settings.playerAvatarUrl is a direct URL/Data URI, it becomes the source of truth
        setPlayerUploadedAvatarData(settings.playerAvatarUrl);
        // playerAvatarPreviewUrl will be updated by Effect 1 reacting to playerUploadedAvatarData change.
      } else if (settings.playerAvatarUrl === 'uploaded_via_file' || settings.playerAvatarUrl === 'upload_pending_after_ai_gen_cloudinary_fail') {
        // These are placeholders. It means the actual data *should* be in playerUploadedAvatarData if the state is consistent
        // from a previous user action or save/load that preserves playerUploadedAvatarData.
        // If playerUploadedAvatarData is NOT already set with base64 for these placeholders, clear the preview.
        if (!playerUploadedAvatarData || !playerUploadedAvatarData.startsWith('data:')) {
           setPlayerAvatarPreviewUrl(null); 
        } else {
           setPlayerAvatarPreviewUrl(playerUploadedAvatarData); // Ensure preview shows if base64 is there
        }
      }
    } else { // settings.playerAvatarUrl is undefined/null/empty
      setPlayerUploadedAvatarData(null); // This will trigger Effect 1 to clear playerAvatarPreviewUrl
    }
  }, [settings.playerAvatarUrl]); // Removed playerUploadedAvatarData from deps here to prevent potential loops.


  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    if (name.startsWith('startingDate.')) {
        const field = name.split('.')[1] as keyof WorldDate;
        const numValue = parseInt(value, 10);
        setSettings(prev => ({
            ...prev,
            startingDate: {
                ...prev.startingDate,
                [field]: isNaN(numValue) ? 1 : numValue,
            },
        }));
        return; // Exit after handling nested object
    }
    
    if (type === 'checkbox') {
        const checked = (e.target as HTMLInputElement).checked;
        setSettings(prev => {
            const newSettings = { ...prev, [name]: checked };
            if (name === 'isCultivationEnabled' && !checked) {
                // When cultivation is disabled, clear related fields
                newSettings.raceCultivationSystems = [{ id: 'default-human-1', raceName: 'Nhân Tộc', realmSystem: VIETNAMESE.noCultivationSystem }];
                newSettings.yeuThuRealmSystem = VIETNAMESE.noCultivationSystem;
                newSettings.canhGioiKhoiDau = VIETNAMESE.mortalRealmName;
            } else if (name === 'isCultivationEnabled' && checked) {
                // Restore defaults if they were cleared
                if (prev.raceCultivationSystems.length === 0 || prev.raceCultivationSystems.every(s => s.realmSystem === VIETNAMESE.noCultivationSystem)) {
                    newSettings.raceCultivationSystems = DEFAULT_WORLD_SETTINGS.raceCultivationSystems;
                }
                 if (!prev.yeuThuRealmSystem || prev.yeuThuRealmSystem === VIETNAMESE.noCultivationSystem) {
                    newSettings.yeuThuRealmSystem = DEFAULT_WORLD_SETTINGS.yeuThuRealmSystem;
                }
                if (prev.canhGioiKhoiDau === VIETNAMESE.mortalRealmName || !prev.canhGioiKhoiDau) {
                    newSettings.canhGioiKhoiDau = DEFAULT_WORLD_SETTINGS.canhGioiKhoiDau;
                }
            }
            return newSettings;
        });
    } else {
      setSettings(prev => ({ ...prev, [name]: value }));
    }
    if (name === 'playerName' && !settings.saveGameName) {
        setSettings(prev => ({ ...prev, saveGameName: VIETNAMESE.saveGameNamePlaceholder.replace("[Tên Nhân Vật]", value) }))
    }
    if (name === 'genre' && value !== CUSTOM_GENRE_VALUE) { 
        setSettings(prev => ({ ...prev, customGenreName: "" }));
    }
    if (generatorMessage) setGeneratorMessage(null);
    if (rawApiResponseText) setRawApiResponseText(null);
    if (sentWorldGenPrompt) setSentWorldGenPrompt(null);
  }, [generatorMessage, rawApiResponseText, sentWorldGenPrompt, settings.saveGameName]);

  const handleOriginalStorySummaryChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newSummary = e.target.value;
    setOriginalStorySummary(newSummary);
    // Also update settings directly if needed, or rely on handleSubmit to consolidate
    setSettings(prev => ({ ...prev, originalStorySummary: newSummary }));
    if (rawApiResponseText) setRawApiResponseText(null);
    if (sentWorldGenPrompt) setSentWorldGenPrompt(null);
  };
  
  // Handlers for Race Cultivation Systems
  const handleRaceSystemChange = useCallback((index: number, field: keyof Omit<RaceCultivationSystem, 'id'>, value: string) => {
    setSettings(prev => {
        const newSystems = [...prev.raceCultivationSystems];
        newSystems[index] = { ...newSystems[index], [field]: value };
        return { ...prev, raceCultivationSystems: newSystems };
    });
  }, []);

  const addRaceSystem = useCallback(() => {
    setSettings(prev => ({
        ...prev,
        raceCultivationSystems: [
            ...prev.raceCultivationSystems,
            { id: `sys-${Date.now()}`, raceName: '', realmSystem: '' }
        ]
    }));
  }, []);

  const removeRaceSystem = useCallback((idToRemove: string) => {
    setSettings(prev => ({
        ...prev,
        raceCultivationSystems: prev.raceCultivationSystems.filter(sys => sys.id !== idToRemove)
    }));
  }, []);


  // Handlers for Starting Elements
  const handleStartingSkillChange = (index: number, field: string, value: any) => {
    setSettings(prev => {
      const newSkills = [...(prev.startingSkills || [])];
      let skillToUpdate = { ...(newSkills[index] || {}) } as StartingSkill;
  
      const fieldParts = field.split('.');
      if (fieldParts.length > 1) {
        // It's a nested property
        let currentLevel: any = skillToUpdate;
        for (let i = 0; i < fieldParts.length - 1; i++) {
          if (currentLevel[fieldParts[i]] === undefined) {
            currentLevel[fieldParts[i]] = {}; // Create nested object if it doesn't exist
          }
          currentLevel = currentLevel[fieldParts[i]];
        }
        currentLevel[fieldParts[fieldParts.length - 1]] = value;
      } else {
        // It's a direct property
        (skillToUpdate as any)[field] = value;
      }
      
      // When skillType changes, clear out details of other types to avoid inconsistent state
      if (field === 'skillType') {
        if (value !== GameTemplates.SkillType.CONG_PHAP_TU_LUYEN) delete skillToUpdate.cong