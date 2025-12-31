import React, { useState, useEffect, ChangeEvent } from 'react';
import { StyleSettings, StyleSettingProperty, GameScreen, TurnResponseMode } from '../types';
import Button from './ui/Button';
import Modal from './ui/Modal'; // Corrected import path
import { VIETNAMESE, AVAILABLE_FONTS, AVAILABLE_FONT_SIZES, DEFAULT_STYLE_SETTINGS } from '../constants';
import { useGame } from '../hooks/useGame';
import InputField from './ui/InputField';

interface StyleSettingsModalProps {
  initialSettings: StyleSettings;
  onSave: (newSettings: StyleSettings) => void;
  onClose: () => void;
}

const StyleSettingsModal: React.FC<StyleSettingsModalProps> = ({ initialSettings, onSave, onClose }) => {
  const [currentStyles, setCurrentStyles] = useState<StyleSettings>(initialSettings);
  const [uiScale, setUiScale] = useState(initialSettings.uiScale || 1.0);
  const [turnResponseMode, setTurnResponseMode] = useState<TurnResponseMode>(initialSettings.turnResponseMode || 'standard');
  const { setCurrentScreen } = useGame();

  useEffect(() => {
    setCurrentStyles(initialSettings);
    setUiScale(initialSettings.uiScale || 1.0);
    setTurnResponseMode(initialSettings.turnResponseMode || 'standard');
  }, [initialSettings]);

  useEffect(() => {
    // Apply scale change live to the root element
    document.documentElement.style.fontSize = `${70 * uiScale}%`;
  }, [uiScale]);

  const handleStyleChange = (
    section: keyof StyleSettings,
    property: keyof StyleSettingProperty,
    value: string
  ) => {
    setCurrentStyles(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [property]: value === 'inherit' || value === '' ? undefined : value, // Store undefined for inheritance
      },
    }));
  };

  const handleResetSection = (section: keyof StyleSettings) => {
    setCurrentStyles(prev => ({
      ...prev,
      [section]: DEFAULT_STYLE_SETTINGS[section],
    }));
  };
  
  const handleResetAll = () => {
    setCurrentStyles(DEFAULT_STYLE_SETTINGS);
    setUiScale(DEFAULT_STYLE_SETTINGS.uiScale || 1.0);
    setTurnResponseMode(DEFAULT_STYLE_SETTINGS.turnResponseMode || 'standard');
  };

  const handleApply = () => {
    onSave({ ...currentStyles, uiScale, turnResponseMode });
  };

  const handleGoToApiSettings = () => {
    onClose(); // Close the current modal
    setCurrentScreen(GameScreen.ApiSettings); // Navigate to API settings
  };

  const renderStyleSection = (sectionKey: keyof StyleSettings, sectionLabel: string) => {
    const sectionStyles = currentStyles[sectionKey];
    if (typeof sectionStyles !== 'object' || sectionStyles === null) return null;
    
    const isKeywordSection = sectionKey === 'keywordHighlight';
    const isDialogueSection = sectionKey === 'dialogueHighlight';

    return (
      <fieldset className="border border-gray-700 p-4 rounded-md mb-6 bg-gray-800/30">
        <legend className="text-lg font-semibold text-indigo-300 px-2 flex justify-between items-center w-full">
          <span>{sectionLabel}</span>
          <Button 
            type="button" 
            variant="ghost" 
            size="sm" 
            onClick={() => handleResetSection(sectionKey)}
            className="text-xs text-amber-400 hover:text-amber-300 border-amber-500"
          >
            Khôi phục mục này
          </Button>
        </legend>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
          {/* Font family and size only if not keyword or dialogue section */}
          {(!isKeywordSection && !isDialogueSection) && ( 
            <>
              <div>
                <label htmlFor={`${sectionKey}-fontFamily`} className="block text-sm font-medium text-gray-300 mb-1">{VIETNAMESE.fontFamilyLabel}</label>
                <select
                  id={`${sectionKey}-fontFamily`}
                  value={sectionStyles.fontFamily || 'inherit'}
                  onChange={(e) => handleStyleChange(sectionKey, 'fontFamily', e.target.value)}
                  className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-gray-100"
                >
                  {AVAILABLE_FONTS.map(font => <option key={font} value={font}>{font === 'inherit' ? 'Kế thừa' : font}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${sectionKey}-fontSize`} className="block text-sm font-medium text-gray-300 mb-1">{VIETNAMESE.fontSizeLabel}</label>
                <select
                  id={`${sectionKey}-fontSize`}
                  value={sectionStyles.fontSize || 'inherit'}
                  onChange={(e) => handleStyleChange(sectionKey, 'fontSize', e.target.value)}
                  className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-gray-100"
                >
                  {AVAILABLE_FONT_SIZES.map(size => <option key={size} value={size}>{size === 'inherit' ? 'Kế thừa' : size}</option>)}
                </select>
              </div>
            </>
          )}
          <div>
            <label htmlFor={`${sectionKey}-textColor`} className="block text-sm font-medium text-gray-300 mb-1">{VIETNAMESE.textColorLabel}</label>
            <input
              type="color"
              id={`${sectionKey}-textColor`}
              value={sectionStyles.textColor || '#FFFFFF'} 
              onChange={(e) => handleStyleChange(sectionKey, 'textColor', e.target.value)}
              className="w-full h-10 p-1 bg-gray-700 border border-gray-600 rounded-md cursor-pointer"
            />
          </div>
          {/* Background color only if not keyword or dialogue section */}
          {(!isKeywordSection && !isDialogueSection) && ( 
            <div>
              <label htmlFor={`${sectionKey}-backgroundColor`} className="block text-sm font-medium text-gray-300 mb-1">{VIETNAMESE.backgroundColorLabel}</label>
              <input
                type="color"
                id={`${sectionKey}-backgroundColor`}
                value={sectionStyles.backgroundColor || '#000000'} // Default to black if undefined for picker
                onChange={(e) => handleStyleChange(sectionKey, 'backgroundColor', e.target.value)}
                className="w-full h-10 p-1 bg-gray-700 border border-gray-600 rounded-md cursor-pointer"
              />
            </div>
          )}
        </div>
      </fieldset>
    );
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={VIETNAMESE.displaySettingsTitle}>
      <div className="space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar pr-2">
        <fieldset className="border border-gray-700 p-4 rounded-md mb-6 bg-gray-800/30">
            <legend className="text-lg font-semibold text-cyan-300 px-2">Giao Diện Tổng Thể</legend>
            <div className="mt-3">
                <label htmlFor="ui-scale-slider" className="block text-sm font-medium text-gray-300 mb-2">
                    Phóng to / Thu nhỏ giao diện: <span className="font-bold text-white">{(uiScale * 100).toFixed(0)}%</span>
                </label>
                <div className="flex items-center gap-4">
                    <span className="text-xs text-gray-400">Nhỏ</span>
                    <input
                        type="range"
                        id="ui-scale-slider"
                        min="0.7"
                        max="1.5"
                        step="0.05"
                        value={uiScale}
                        onChange={(e) => setUiScale(parseFloat(e.target.value))}
                        className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-xs text-gray-400">Lớn</span>
                </div>
            </div>
        </fieldset>

        <fieldset className="border border-gray-700 p-4 rounded-md mb-6 bg-gray-800/30">
          <legend className="text-lg font-semibold text-cyan-300 px-2">Chế độ Phản hồi Lượt chơi</legend>
          <div className="mt-3 space-y-2">
            <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
              <input type="radio" name="turnResponseMode" value="standard" checked={turnResponseMode === 'standard'} onChange={() => setTurnResponseMode('standard')} className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"/>
              <div className="ml-3 text-sm">
                <span className="font-medium text-gray-200">Tiêu chuẩn (Mặc định)</span>
                <p className="text-gray-400 text-xs mt-1">Chờ AI xử lý xong, sau đó hiển thị toàn bộ kết quả cùng lúc.</p>
              </div>
            </label>
            <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
              <input type="radio" name="turnResponseMode" value="streaming" checked={turnResponseMode === 'streaming'} onChange={() => setTurnResponseMode('streaming')} className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"/>
              <div className="ml-3 text-sm">
                <span className="font-medium text-gray-200">Luồng (Streaming)</span>
                <p className="text-gray-400 text-xs mt-1">Giảm cảm giác chờ đợi bằng cách hiển thị lời kể của AI ngay khi nó được tạo ra.</p>
              </div>
            </label>
            <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
              <input type="radio" name="turnResponseMode" value="optimistic" checked={turnResponseMode === 'optimistic'} onChange={() => setTurnResponseMode('optimistic')} className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"/>
              <div className="ml-3 text-sm">
                <span className="font-medium text-gray-200">Phản hồi Nhanh (Thử nghiệm)</span>
                <p className="text-gray-400 text-xs mt-1">Hiển thị một thông báo "Đang thực hiện..." ngay lập tức để tạo cảm giác phản hồi tức thì.</p>
              </div>
            </label>
          </div>
        </fieldset>
        
        {renderStyleSection('narration', VIETNAMESE.narrationStylesLabel)}
        {renderStyleSection('playerAction', VIETNAMESE.playerActionStylesLabel)}
        {renderStyleSection('choiceButton', VIETNAMESE.choiceButtonStylesLabel)}
        {renderStyleSection('keywordHighlight', VIETNAMESE.keywordHighlightStylesLabel)}
        {renderStyleSection('dialogueHighlight', VIETNAMESE.dialogueHighlightStylesLabel || "Kiểu Chữ Hội Thoại Đặc Biệt")}
      </div>
      <div className="mt-6 pt-4 border-t border-gray-700 flex flex-col sm:flex-row justify-between items-center space-y-3 sm:space-y-0">
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button 
                type="button" 
                variant="danger" 
                onClick={handleResetAll}
                className="w-full sm:w-auto"
            >
              {VIETNAMESE.resetToDefaultsButton}
            </Button>
            <Button 
                type="button" 
                variant="ghost" 
                onClick={handleGoToApiSettings}
                className="w-full sm:w-auto border-cyan-500 text-cyan-300 hover:bg-cyan-700"
            >
              Thiết lập Key Gemini
            </Button>
        </div>
        <div className="flex space-x-3 w-full sm:w-auto">
            <Button 
                type="button" 
                variant="secondary" 
                onClick={onClose}
                className="flex-1 sm:flex-auto"
            >
            {VIETNAMESE.closeButton}
            </Button>
            <Button 
                type="button" 
                variant="primary" 
                onClick={handleApply}
                className="flex-1 sm:flex-auto"
            >
            {VIETNAMESE.applySettingsButton}
            </Button>
        </div>
      </div>
    </Modal>
  );
};

export default StyleSettingsModal;