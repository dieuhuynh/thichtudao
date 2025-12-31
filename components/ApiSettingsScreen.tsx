import React, { useState, useEffect, ChangeEvent, useRef } from 'react';
import { GameScreen, ApiConfig, SafetySetting, AvatarGenerationEngine, KnowledgeBase, OfflineCombatAiConfig } from '../types'; 
import Button from './ui/Button';
import InputField from './ui/InputField';
import { 
  VIETNAMESE, 
  API_SETTINGS_STORAGE_KEY, 
  AVAILABLE_MODELS, 
  HARM_CATEGORIES,      
  HARM_BLOCK_THRESHOLDS, 
  DEFAULT_API_CONFIG,
  AVAILABLE_AVATAR_ENGINES, 
  DEFAULT_AVATAR_GENERATION_ENGINE 
} from '../constants';
import { getApiSettings } from '../services/geminiService'; 
import { HarmCategory, HarmBlockThreshold } from '@google/genai'; 

interface ApiSettingsScreenProps {
  setCurrentScreen: (screen: GameScreen) => void;
  onSettingsSavedNotification: () => void;
  apiSettingsReturnScreen: GameScreen;
  knowledgeBase: KnowledgeBase | null;
  setKnowledgeBase: React.Dispatch<React.SetStateAction<KnowledgeBase>>;
}

export const ApiSettingsScreen: React.FC<ApiSettingsScreenProps> = ({ 
  setCurrentScreen, 
  onSettingsSavedNotification, 
  apiSettingsReturnScreen,
  knowledgeBase,
  setKnowledgeBase
}) => {
  const [userApiKeys, setUserApiKeys] = useState<string[]>(['']);
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_API_CONFIG.model);
  const [selectedEconomyModel, setSelectedEconomyModel] = useState<string>(DEFAULT_API_CONFIG.model);
  const [selectedCombatModel, setSelectedCombatModel] = useState<string>(DEFAULT_API_CONFIG.model);
  const [safetySettings, setSafetySettings] = useState<SafetySetting[]>(DEFAULT_API_CONFIG.safetySettings);
  const [autoGenerateNpcAvatars, setAutoGenerateNpcAvatars] = useState<boolean>(DEFAULT_API_CONFIG.autoGenerateNpcAvatars);
  const [selectedAvatarEngine, setSelectedAvatarEngine] = useState<AvatarGenerationEngine>(DEFAULT_AVATAR_GENERATION_ENGINE);
  const [ragTopK, setRagTopK] = useState<number>(DEFAULT_API_CONFIG.ragTopK || 60);
  const [perspectiveMode, setPerspectiveMode] = useState<'firstPerson' | 'thirdPersonOmniscient'>('firstPerson');
  const [offlineAiConfig, setOfflineAiConfig] = useState<OfflineCombatAiConfig>(DEFAULT_API_CONFIG.offlineCombatAiConfig);
  // Removed descriptionStrategy state
  const [error, setError] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadedSettings = getApiSettings();
    setUserApiKeys(loadedSettings.userApiKeys.length > 0 ? loadedSettings.userApiKeys : ['']);
    setSelectedModel(loadedSettings.model);
    setSelectedEconomyModel(loadedSettings.economyModel || loadedSettings.model || DEFAULT_API_CONFIG.model);
    setSelectedCombatModel(loadedSettings.combatModel || loadedSettings.model || DEFAULT_API_CONFIG.model);
    setSafetySettings(loadedSettings.safetySettings);
    setAutoGenerateNpcAvatars(loadedSettings.autoGenerateNpcAvatars);
    setSelectedAvatarEngine(loadedSettings.avatarGenerationEngine || DEFAULT_AVATAR_GENERATION_ENGINE);
    setRagTopK(loadedSettings.ragTopK ?? (DEFAULT_API_CONFIG.ragTopK || 60));
    setPerspectiveMode(loadedSettings.perspectiveMode || 'firstPerson');
    setOfflineAiConfig(loadedSettings.offlineCombatAiConfig || DEFAULT_API_CONFIG.offlineCombatAiConfig);
  }, []);

  const handleOfflineAiConfigChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const { name, value } = e.target;
    setOfflineAiConfig(prev => ({
        ...prev,
        [name]: value
    }));
    if (successMessage) setSuccessMessage('');
  };

  const handleUserApiKeyChange = (index: number, value: string) => {
    const newKeys = [...userApiKeys];
    newKeys[index] = value;
    setUserApiKeys(newKeys);
    if (error) setError('');
    if (successMessage) setSuccessMessage('');
  };

  const handleAddApiKey = () => {
    setUserApiKeys([...userApiKeys, '']);
  };

  const handleRemoveApiKey = (index: number) => {
    if (userApiKeys.length > 1) {
      const newKeys = userApiKeys.filter((_, i) => i !== index);
      setUserApiKeys(newKeys);
    } else {
      setUserApiKeys(['']);
    }
  };

  const handleModelChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedModel(e.target.value);
    if (successMessage) setSuccessMessage('');
  };

  const handleAvatarEngineChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedAvatarEngine(e.target.value as AvatarGenerationEngine);
    if (successMessage) setSuccessMessage('');
  };


  const handleEconomyModelChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedEconomyModel(e.target.value);
    if (successMessage) setSuccessMessage('');
  };

  const handleCombatModelChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedCombatModel(e.target.value);
    if (successMessage) setSuccessMessage('');
  };

  const handleSafetySettingChange = (category: HarmCategory, newThresholdValue: string) => {
    const newThreshold = newThresholdValue as HarmBlockThreshold;
    setSafetySettings(prevSettings =>
      prevSettings.map(setting =>
        setting.category === category ? { ...setting, threshold: newThreshold } : setting
      )
    );
    if (successMessage) setSuccessMessage('');
  };

  const handleAutoGenerateNpcAvatarsChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAutoGenerateNpcAvatars(e.target.checked);
    if (successMessage) setSuccessMessage('');
  };
  
  const handleExportKeys = () => {
    const validKeys = userApiKeys.filter(k => k && k.trim() !== '');
    if (validKeys.length === 0) {
        setError("Không có API key nào để xuất.");
        return;
    }
    const fileContent = validKeys.join('\n');
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gemini_api_keys.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSuccessMessage(`Đã xuất ${validKeys.length} key thành công.`);
  };

  const handleImportFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'text/plain') {
        setError("Vui lòng chọn một file .txt hợp lệ.");
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const content = e.target?.result as string;
            const keysFromFile = content
                .split('\n')
                .map(k => k.trim())
                .filter(k => k !== '');

            if (keysFromFile.length > 0) {
                setUserApiKeys(keysFromFile);
                setSuccessMessage(`Đã nhập ${keysFromFile.length} key thành công. Nhấn 'Lưu Thiết Lập' để áp dụng.`);
                setError('');
            } else {
                setError("File không chứa API key hợp lệ nào.");
            }
        } catch (error) {
            setError("Lỗi khi đọc file. Vui lòng kiểm tra lại file.");
            console.error("Error reading API key file:", error);
        }
    };
    reader.onerror = () => {
        setError("Lỗi khi đọc file.");
    };
    reader.readAsText(file);

    if (event.target) {
        event.target.value = "";
    }
  };


  const handleSaveSettings = () => {
    const validKeys = userApiKeys.map(k => k.trim()).filter(k => k !== '');

    if (validKeys.length === 0) {
      setError(VIETNAMESE.apiKeyRequiredError);
      return;
    }
    setError('');
    
    const settingsToSave: ApiConfig = { 
      userApiKeys: validKeys.length > 0 ? validKeys : [''],
      model: selectedModel,
      economyModel: selectedEconomyModel,
      combatModel: selectedCombatModel,
      safetySettings: safetySettings,
      autoGenerateNpcAvatars: autoGenerateNpcAvatars,
      avatarGenerationEngine: selectedAvatarEngine,
      ragTopK: ragTopK,
      perspectiveMode: perspectiveMode,
      offlineCombatAiConfig: offlineAiConfig,
      // descriptionUpdateStrategy removed
    };
    localStorage.setItem(API_SETTINGS_STORAGE_KEY, JSON.stringify(settingsToSave));
    
    setSuccessMessage(VIETNAMESE.settingsSavedMessage);
    onSettingsSavedNotification(); 
  };
  
  const handleGameplaySettingChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (!knowledgeBase || !setKnowledgeBase) return;

    setKnowledgeBase(prevKb => {
        if (!prevKb.worldConfig) return prevKb;
        
        const newKb = JSON.parse(JSON.stringify(prevKb));
        
        if (type === 'checkbox') {
            const checked = (e.target as HTMLInputElement).checked;
            (newKb.worldConfig as any)[name] = checked;
        } else {
            const numValue = parseInt(value, 10);
            (newKb.worldConfig as any)[name] = isNaN(numValue) ? value : numValue;
        }
        return newKb;
    });
  };


  const apiInfoText = VIETNAMESE.apiInfoUser;
  const cloudinaryInfoText = VIETNAMESE.cloudinaryInfo;
  const isGameLoaded = !!knowledgeBase?.worldConfig;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-800 p-4 sm:p-6">
      <div className="w-full max-w-lg bg-gray-900 shadow-2xl rounded-xl p-6 sm:p-8">
        <h2 className="text-3xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-cyan-500 to-indigo-600 mb-8">
          {VIETNAMESE.apiSettingsTitle}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-500 bg-opacity-30 border border-red-700 text-red-300 rounded-md text-sm">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="mb-4 p-3 bg-green-500 bg-opacity-30 border border-green-700 text-green-300 rounded-md text-sm">
            {successMessage}
          </div>
        )}

        <div className="space-y-6 max-h-[80vh] overflow-y-auto custom-scrollbar pr-2">
          
           {/* Description Strategy Removed from here */}

          {/* Narrative Settings */}
           <div className="pt-4 border-t border-gray-700">
            <h3 className="text-lg font-semibold text-gray-200 mb-2">Cài Đặt Tường Thuật</h3>
             <p className="text-xs text-gray-400 mb-3">Thay đổi góc nhìn kể chuyện của AI bất cứ lúc nào.</p>
              <div className="space-y-2">
                <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
                  <input type="radio" name="perspectiveMode" value="firstPerson" checked={perspectiveMode === 'firstPerson'} onChange={() => setPerspectiveMode('firstPerson')} className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"/>
                  <div className="ml-3 text-sm">
                    <span className="font-medium text-gray-200">Góc Nhìn Thứ Nhất (Mặc định)</span>
                    <p className="text-gray-400 text-xs mt-1">Trải nghiệm nhập vai truyền thống. AI chỉ kể những gì nhân vật của bạn biết.</p>
                  </div>
                </label>
                <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
                  <input type="radio" name="perspectiveMode" value="thirdPersonOmniscient" checked={perspectiveMode === 'thirdPersonOmniscient'} onChange={() => setPerspectiveMode('thirdPersonOmniscient')} className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"/>
                  <div className="ml-3 text-sm">
                    <span className="font-medium text-gray-200">Góc Nhìn Thứ Ba Toàn Tri</span>
                    <p className="text-gray-400 text-xs mt-1">AI sẽ đóng vai người kể chuyện biết tuốt, có thể mô tả suy nghĩ của NPC và các sự kiện xảy ra ở nơi khác.</p>
                  </div>
                </label>
              </div>
          </div>
          
          {/* Gameplay Settings */}
          <div className={`pt-4 border-t border-gray-700 ${!isGameLoaded ? 'opacity-50' : ''}`}>
            <h3 className="text-lg font-semibold text-gray-200 mb-2">Cài Đặt Gameplay (Khi Đang Chơi)</h3>
            {!isGameLoaded && <p className="text-xs text-amber-400 italic mb-2">Tải một game để kích hoạt các cài đặt này.</p>}
            
            <InputField
                label="Áp dụng Kịch bản Nhân-Quả"
                id="useCauseAndEffectScenario"
                name="useCauseAndEffectScenario"
                type="checkbox"
                checked={knowledgeBase?.worldConfig?.useCauseAndEffectScenario || false}
                onChange={handleGameplaySettingChange}
                disabled={!isGameLoaded}
            />
            <p className="text-xs text-gray-400 -mt-3 mb-3 ml-7">Bật để AI tạo ra các chuỗi phản ứng NPC phức tạp, làm cho thế giới trở nên sống động và khó đoán hơn.</p>
            
            {knowledgeBase?.worldConfig?.useCauseAndEffectScenario && (
              <div className="pl-4 ml-3 border-l border-gray-600">
                <InputField
                  label={`Số Lượng NPC Tối Đa Áp Dụng: ${knowledgeBase?.worldConfig?.causeAndEffectNpcCount || 3}`}
                  id="causeAndEffectNpcCount"
                  name="causeAndEffectNpcCount"
                  type="range"
                  value={knowledgeBase?.worldConfig?.causeAndEffectNpcCount || 3}
                  onChange={handleGameplaySettingChange}
                  min={1}
                  max={3}
                  step={1}
                  disabled={!isGameLoaded}
                />
              </div>
            )}
          </div>

          {/* Offline Combat AI Logic */}
          <div className="pt-4 border-t border-gray-700">
            <h3 className="text-lg font-semibold text-gray-200 mb-2">Thiết Lập Logic Chiến Đấu (Client Offline)</h3>
            <InputField label="Chế Độ Logic AI" id="aiLogicMode" name="aiLogicMode" type="select" options={['simple', 'advanced']} value={offlineAiConfig.aiLogicMode} onChange={handleOfflineAiConfigChange} />

            {offlineAiConfig.aiLogicMode === 'simple' ? (
                <div className="p-3 border border-gray-700 rounded-md mt-2 space-y-4">
                    <h4 className="text-md font-semibold text-gray-300">Chế Độ Đơn Giản</h4>
                    <InputField label="Ưu Tiên Mục Tiêu (Địch)" id="simpleEnemyTargetPriority" name="simpleEnemyTargetPriority" type="select" 
                        options={['random', 'lowestHpPercent', 'highestAtk', 'player', 'ally']} 
                        value={offlineAiConfig.simpleEnemyTargetPriority} onChange={handleOfflineAiConfigChange} />
                    <InputField label="Chiến Thuật Chung (Đồng Minh)" id="simpleAllyTactic" name="simpleAllyTactic" type="select" 
                        options={['balanced', 'fullAttack', 'defensive', 'conserve']} 
                        value={offlineAiConfig.simpleAllyTactic} onChange={handleOfflineAiConfigChange} />
                </div>
            ) : (
                <div className="p-3 border border-gray-700 rounded-md mt-2 space-y-4">
                    <h4 className="text-md font-semibold text-gray-300">Chế Độ Nâng Cao</h4>
                    <InputField label="Ưu Tiên Mục Tiêu (Địch)" id="advancedEnemyTargetPriority" name="advancedEnemyTargetPriority" type="select" 
                        options={['random', 'lowestHpPercent', 'highestAtk', 'player', 'ally']} 
                        value={offlineAiConfig.advancedEnemyTargetPriority} onChange={handleOfflineAiConfigChange} />
                    <InputField label="Ưu Tiên Hành Động (Địch)" id="advancedEnemyActionPriority" name="advancedEnemyActionPriority" type="select" 
                        options={['basic', 'aggressive', 'smart', 'cautious']} 
                        value={offlineAiConfig.advancedEnemyActionPriority} onChange={handleOfflineAiConfigChange} />
                    <InputField label="Ưu Tiên Mục Tiêu Tấn Công (Đồng Minh)" id="advancedAllyTargetPriority" name="advancedAllyTargetPriority" type="select" 
                        options={['followPlayer', 'lowestHp', 'highestAtk', 'free']} 
                        value={offlineAiConfig.advancedAllyTargetPriority} onChange={handleOfflineAiConfigChange} />
                    <InputField label="Ưu Tiên Hành Động Hỗ Trợ (Đồng Minh)" id="advancedAllySupportPriority" name="advancedAllySupportPriority" type="select" 
                        options={['heal50', 'heal75', 'heal25', 'focusBuff']} 
                        value={offlineAiConfig.advancedAllySupportPriority} onChange={handleOfflineAiConfigChange} />
                </div>
            )}
          </div>
          
          {/* API Key Settings */}
          <div className="pt-4 border-t border-gray-700">
            <label className="block text-sm font-medium text-gray-300 mb-1">
              {VIETNAMESE.geminiUserApiKeyLabel} (Hỗ trợ xoay tua nhiều key)
            </label>
            <p className="text-xs text-gray-400 mb-3">
              API Key cá nhân của bạn sẽ được lưu trữ cục bộ trong trình duyệt và chỉ được sử dụng để gửi yêu cầu trực tiếp đến Google AI.
            </p>

            <div className="flex flex-wrap gap-2 my-3 items-center">
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => importFileRef.current?.click()}
                >
                    Nhập từ file .txt
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleExportKeys}
                >
                    Xuất ra file .txt
                </Button>
                <span className="text-xs text-gray-400 ml-auto sm:ml-2">
                    (Hiện có: {userApiKeys.filter(k => k.trim() !== '').length} key)
                </span>
            </div>
            <input
                type="file"
                ref={importFileRef}
                onChange={handleImportFileChange}
                accept=".txt,text/plain"
                className="hidden"
            />

            <div className="space-y-4 max-h-[50vh] overflow-y-auto custom-scrollbar p-2 bg-gray-800/50 rounded-lg border border-gray-700">
              {userApiKeys.map((key, index) => (
                <div key={index} className="p-3 border border-gray-700 rounded-lg bg-gray-800/50">
                  <label htmlFor={`gemini-api-key-${index}`} className="block text-sm font-medium text-gray-300 mb-2">
                    {`API Key #${index + 1}`}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`gemini-api-key-${index}`}
                      type="password"
                      value={key}
                      onChange={(e) => handleUserApiKeyChange(index, e.target.value)}
                      placeholder={`Dán khóa API của bạn vào đây`}
                      className="flex-grow p-3 bg-gray-900 border border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 placeholder-gray-400 transition-colors"
                      aria-label={`Gemini API Key #${index + 1}`}
                    />
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => handleRemoveApiKey(index)}
                      className="!p-2 flex-shrink-0"
                      aria-label={`Xóa API Key #${index + 1}`}
                    >
                      &times;
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddApiKey}
                className="w-full mt-2 border-dashed"
              >
                + Thêm API Key
              </Button>
            </div>
            {error && <p id="api-key-error" className="mt-1 text-xs text-red-400">{error}</p>}
          </div>

          <div>
            <label htmlFor="geminiModel" className="block text-sm font-medium text-gray-300 mb-1">
              {VIETNAMESE.geminiModelLabel} (Cho Cốt Truyện Chính)
            </label>
            <select
              id="geminiModel"
              value={selectedModel}
              onChange={handleModelChange}
              className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 transition-colors duration-150"
            >
              {AVAILABLE_MODELS.map(model => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
          </div>
          
           <div>
            <label htmlFor="economyModel" className="block text-sm font-medium text-gray-300 mb-1">
              {VIETNAMESE.economyModelLabel}
            </label>
            <select
              id="economyModel"
              value={selectedEconomyModel}
              onChange={handleEconomyModelChange}
              className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 transition-colors duration-150"
            >
              {AVAILABLE_MODELS.map(model => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">Model này sẽ được dùng cho các tính năng cần phản hồi nhanh như tạo chợ, đấu giá.</p>
          </div>

          <div>
            <label htmlFor="combatModel" className="block text-sm font-medium text-gray-300 mb-1">
              Model Cho Xử Lý Chiến Đấu (Client chiến đấu)
            </label>
            <select
              id="combatModel"
              value={selectedCombatModel}
              onChange={handleCombatModelChange}
              className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 transition-colors duration-150"
            >
              {AVAILABLE_MODELS.map(model => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">Model này sẽ được dùng cho các lượt đánh trong client chiến đấu để tối ưu tốc độ.</p>
          </div>

          <div>
            <label htmlFor="ragTopK" className="block text-sm font-medium text-gray-300 mb-1">
              Số Lượng Thông Tin Ngữ Cảnh (RAG) <span className="text-gray-400 font-normal">({ragTopK} mục)</span>
            </label>
            <input
              type="range"
              id="ragTopK"
              min="0"
              max="100"
              value={ragTopK}
              onChange={(e) => setRagTopK(parseInt(e.target.value, 10))}
              className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer"
            />
            <p className="text-xs text-gray-400 mt-1">Điều chỉnh lượng thông tin "trí nhớ" của AI. Số lớn hơn giúp AI nhớ tốt hơn nhưng có thể tốn nhiều token hơn và chậm hơn. 0 để tắt.</p>
          </div>


          <div>
            <label htmlFor="avatarGenerationEngine" className="block text-sm font-medium text-gray-300 mb-1">
                Cơ Chế Tạo Ảnh Avatar NPC
            </label>
            <select
                id="avatarGenerationEngine"
                value={selectedAvatarEngine}
                onChange={handleAvatarEngineChange}
                className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 transition-colors duration-150"
            >
                {AVAILABLE_AVATAR_ENGINES.map(engine => (
                <option key={engine.id} value={engine.id}>
                    {engine.name}
                </option>
                ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">Chọn model để tạo ảnh đại diện cho NPC khi tùy chọn "Tự động tạo ảnh NPC" được bật.</p>
          </div>
          
          <div className="pt-4 border-t border-gray-700">
            <h3 className="text-lg font-semibold text-gray-200 mb-2">Cài Đặt Cloudinary (Lưu Ảnh)</h3>
            <label htmlFor="autoGenerateNpcAvatars" className="flex items-center cursor-pointer mb-2">
              <div className="relative">
                <input
                  type="checkbox"
                  id="autoGenerateNpcAvatars"
                  className="sr-only" 
                  checked={autoGenerateNpcAvatars}
                  onChange={handleAutoGenerateNpcAvatarsChange}
                />
                <div className={`block w-10 h-6 rounded-full transition-colors ${autoGenerateNpcAvatars ? 'bg-indigo-600' : 'bg-gray-600'}`}></div>
                <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${autoGenerateNpcAvatars ? 'transform translate-x-full' : ''}`}></div>
              </div>
              <span className="ml-3 text-sm font-medium text-gray-300">{VIETNAMESE.autoGenerateNpcAvatarsLabel}</span>
            </label>
            <p className="text-xs text-gray-400 mt-1 ml-10 mb-3">{VIETNAMESE.autoGenerateNpcAvatarsInfo}</p>
             <p className="text-xs text-gray-400 mt-1 ml-10">{cloudinaryInfoText}</p>
          </div>


          <div>
            <h3 className="text-xl font-semibold text-gray-200 mb-3 pt-4 border-t border-gray-700 mt-6">
              {VIETNAMESE.safetySettingsLabel}
            </h3>
            {safetySettings.map((setting) => {
              const categoryInfo = HARM_CATEGORIES.find(cat => cat.id === setting.category);
              return (
                <div key={setting.category} className="mb-4">
                  <label htmlFor={`safety-${setting.category}`} className="block text-sm font-medium text-gray-300 mb-1">
                    {categoryInfo?.label || setting.category}
                  </label>
                  <select
                    id={`safety-${setting.category}`}
                    value={setting.threshold}
                    onChange={(e) => handleSafetySettingChange(setting.category, e.target.value)}
                    className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-gray-100 transition-colors duration-150"
                  >
                    {HARM_BLOCK_THRESHOLDS.map(threshold => (
                      <option key={threshold.id} value={threshold.id}>
                        {threshold.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-center pt-6 space-y-3 sm:space-y-0 sm:space-x-4 mt-6 border-t border-gray-700">
          <Button 
            type="button" 
            variant="ghost" 
            onClick={() => setCurrentScreen(apiSettingsReturnScreen || GameScreen.Initial)}
            className="w-full sm:w-auto"
          >
            {VIETNAMESE.goBackButton}
          </Button>
          <Button 
            type="button" 
            variant="primary" 
            size="lg" 
            onClick={handleSaveSettings}
            className="w-full sm:w-auto"
          >
            {VIETNAMESE.saveSettingsButton}
          </Button>
        </div>
      </div>
       <p className="mt-8 text-xs text-gray-500 text-center max-w-md px-2">
        {apiInfoText}
      </p>
    </div>
  );
};