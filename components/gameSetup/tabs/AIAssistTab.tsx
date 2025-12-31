import React, { ChangeEvent, useRef } from 'react';
import { WorldSettings, GenreType, NsfwDescriptionStyle, ViolenceLevel, StoryTone } from '../../../types';
import Button from '../../ui/Button';
import InputField from '../../ui/InputField';
import { VIETNAMESE, MAX_TOKENS_FANFIC, CUSTOM_GENRE_VALUE, NSFW_DESCRIPTION_STYLES, VIOLENCE_LEVELS, STORY_TONES, DEFAULT_NSFW_DESCRIPTION_STYLE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE } from '../../../constants';

interface AIAssistTabProps {
  settings: WorldSettings; 
  handleChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  storyIdea: string;
  setStoryIdea: (value: string) => void;
  handleGenerateFromStoryIdea: () => void;
  isGeneratingDetails: boolean;
  handleGenerateCompletion: () => void; // NEW PROP
  isGeneratingCompletion: boolean; // NEW PROP

  fanficSourceType: 'name' | 'file';
  setFanficSourceType: (value: 'name' | 'file') => void;
  fanficStoryName: string;
  setFanficStoryName: (value: string) => void;
  fanficFile: File | null;
  handleFanficFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  fanficTokenCount: number | null;
  isLoadingTokens: boolean;
  fanficPlayerDescription: string;
  setFanficPlayerDescription: (value: string) => void;
  handleGenerateFromFanfic: () => void;
  isGeneratingFanficDetails: boolean;

  originalStorySummary: string;
  handleOriginalStorySummaryChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  showOriginalStorySummaryInput: boolean;
  setShowOriginalStorySummaryInput: (value: boolean) => void;
  fanficFileInputRef: React.RefObject<HTMLInputElement>;
}

const AIAssistTab: React.FC<AIAssistTabProps> = ({
  settings,
  handleChange,
  storyIdea, setStoryIdea,
  handleGenerateFromStoryIdea, isGeneratingDetails,
  handleGenerateCompletion, isGeneratingCompletion, // Destructure new props
  fanficSourceType, setFanficSourceType,
  fanficStoryName, setFanficStoryName,
  fanficFile, handleFanficFileChange,
  fanficTokenCount, isLoadingTokens,
  fanficPlayerDescription, setFanficPlayerDescription,
  handleGenerateFromFanfic, isGeneratingFanficDetails,
  originalStorySummary, handleOriginalStorySummaryChange,
  showOriginalStorySummaryInput, setShowOriginalStorySummaryInput,
  fanficFileInputRef
}) => {

  const nsfwStyleOptions: Array<{ value: NsfwDescriptionStyle; label: string }> = NSFW_DESCRIPTION_STYLES.map(style => {
    const labelKey = `nsfwStyle${style.replace(/\s+/g, '')}` as keyof typeof VIETNAMESE;
    const labelValue = VIETNAMESE[labelKey];
    return { value: style, label: (typeof labelValue === 'string' ? labelValue : style) };
  });

  const violenceLevelOptions: Array<{ value: ViolenceLevel; label: string }> = VIOLENCE_LEVELS.map(level => {
    const labelKey = `violenceLevel${level.replace(/\s+/g, '')}` as keyof typeof VIETNAMESE;
    const labelValue = VIETNAMESE[labelKey];
    return { value: level, label: (typeof labelValue === 'string' ? labelValue : level) };
  });

  const storyToneOptions: Array<{ value: StoryTone; label: string }> = STORY_TONES.map(tone => {
    const labelKey = `storyTone${tone.replace(/\s+/g, '')}` as keyof typeof VIETNAMESE;
    const labelValue = VIETNAMESE[labelKey];
    return { value: tone, label: (typeof labelValue === 'string' ? labelValue : tone) };
  });

  return (
    <div className="space-y-6">
      <fieldset className="border border-purple-700 p-4 rounded-md bg-purple-900/10">
        <legend className="text-lg font-semibold text-purple-300 px-2">Lối Chơi (Bắt buộc)</legend>
        <p className="text-sm text-gray-400 mb-3">
          Chọn phong cách kể chuyện bạn muốn AI tuân theo.
        </p>
        <div className="space-y-2">
          <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
            <input 
              type="radio" 
              name="storyMode" 
              value="worldSimulator" 
              checked={settings.storyMode === 'worldSimulator'} 
              onChange={handleChange}
              className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"
            />
            <div className="ml-3 text-sm">
              <span className="font-medium text-gray-200">Thế Giới Mô Phỏng (Sandbox)</span>
              <p className="text-gray-400 text-xs mt-1">AI sẽ tạo ra một thế giới sống động, phi tuyến tính. Người chơi có toàn quyền tự do khám phá. Các NPC có hành vi khó đoán và tự tương tác với nhau. Phù hợp cho người thích sự tự do và bất ngờ.</p>
            </div>
          </label>
          <label className="flex items-start p-3 rounded-md bg-gray-800/50 hover:bg-gray-700/50 border border-gray-700 cursor-pointer">
            <input 
              type="radio" 
              name="storyMode" 
              value="focusedStoryteller" 
              checked={settings.storyMode === 'focusedStoryteller'} 
              onChange={handleChange}
              className="mt-1 h-4 w-4 text-indigo-600 border-gray-500 focus:ring-indigo-500"
            />
            <div className="ml-3 text-sm">
              <span className="font-medium text-gray-200">Người Kể Chuyện Tuyến Tính</span>
              <p className="text-gray-400 text-xs mt-1">AI sẽ tạo ra một Mạch Truyện Chính rõ ràng với các chương hồi. AI sẽ tập trung dẫn dắt người chơi theo cốt truyện đó, hạn chế các sự kiện lạc đề. Phù hợp cho người thích một câu chuyện có định hướng và mục tiêu rõ ràng.</p>
            </div>
          </label>
        </div>
      </fieldset>

      <fieldset className="border border-green-700 p-4 rounded-md bg-green-900/10">
          <legend className="text-lg font-semibold text-green-300 px-2">Hoàn Thiện Tự Động</legend>
          <p className="text-sm text-gray-400 mb-3">
              Bạn đã điền một vài thông tin? Nhấn nút này để AI tự động điền nốt các trường còn lại dựa trên bối cảnh bạn đã cung cấp.
          </p>
          <Button
              onClick={handleGenerateCompletion}
              isLoading={isGeneratingCompletion}
              disabled={isGeneratingDetails || isGeneratingFanficDetails || isGeneratingCompletion}
              variant="primary"
              className="w-full sm:w-auto mt-3 bg-green-600 hover:bg-green-700 focus:ring-green-500"
              loadingText="AI đang hoàn thiện..."
          >
              AI Hoàn Thiện Các Trường Trống
          </Button>
      </fieldset>

      <fieldset className="border border-indigo-700 p-4 rounded-md bg-indigo-900/10">
        <legend className="text-lg font-semibold text-indigo-300 px-2">{VIETNAMESE.storyIdeaGeneratorSection}</legend>
        <InputField
          label={VIETNAMESE.storyIdeaDescriptionLabel}
          id="storyIdea"
          name="storyIdea"
          value={storyIdea}
          onChange={(e) => setStoryIdea(e.target.value)}
          textarea
          rows={4}
          placeholder={VIETNAMESE.storyIdeaDescriptionPlaceholder}
        />
        <InputField
          label={VIETNAMESE.nsfwIdeaCheckboxLabel} // This now controls settings.nsfwMode
          id="nsfwModeStory" // Unique ID for this checkbox instance
          name="nsfwMode"
          type="checkbox"
          checked={settings.nsfwMode || false}
          onChange={handleChange} // Updates settings.nsfwMode in parent
        />
        {settings.nsfwMode && (
          <div className="pl-4 mt-2 space-y-3 border-l-2 border-indigo-500/50">
            <InputField
              label={VIETNAMESE.nsfwDescriptionStyleLabel}
              id="nsfwDescriptionStyleStory"
              name="nsfwDescriptionStyle"
              type="select"
              options={nsfwStyleOptions.map(opt => opt.label)}
              value={nsfwStyleOptions.find(opt => opt.value === (settings.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE))?.label || nsfwStyleOptions[0].label}
              onChange={(e) => {
                const selectedLabel = e.target.value;
                const selectedValue = nsfwStyleOptions.find(opt => opt.label === selectedLabel)?.value || DEFAULT_NSFW_DESCRIPTION_STYLE;
                handleChange({ target: { name: 'nsfwDescriptionStyle', value: selectedValue } } as any);
              }}
            />
            <InputField
              label={VIETNAMESE.violenceLevelLabel}
              id="violenceLevelStory"
              name="violenceLevel"
              type="select"
              options={violenceLevelOptions.map(opt => opt.label)}
              value={violenceLevelOptions.find(opt => opt.value === (settings.violenceLevel || DEFAULT_VIOLENCE_LEVEL))?.label || violenceLevelOptions[1].label}
              onChange={(e) => {
                  const selectedLabel = e.target.value;
                  const selectedValue = violenceLevelOptions.find(opt => opt.label === selectedLabel)?.value || DEFAULT_VIOLENCE_LEVEL;
                  handleChange({ target: { name: 'violenceLevel', value: selectedValue } } as any);
              }}
            />
            <InputField
              label={VIETNAMESE.storyToneLabel}
              id="storyToneStory"
              name="storyTone"
              type="select"
              options={storyToneOptions.map(opt => opt.label)}
              value={storyToneOptions.find(opt => opt.value === (settings.storyTone || DEFAULT_STORY_TONE))?.label || storyToneOptions[1].label}
              onChange={(e) => {
                  const selectedLabel = e.target.value;
                  const selectedValue = storyToneOptions.find(opt => opt.label === selectedLabel)?.value || DEFAULT_STORY_TONE;
                  handleChange({ target: { name: 'storyTone', value: selectedValue } } as any);
              }}
            />
          </div>
        )}
        <Button
          onClick={handleGenerateFromStoryIdea}
          isLoading={isGeneratingDetails}
          disabled={isGeneratingDetails || isGeneratingFanficDetails || isGeneratingCompletion}
          variant="primary"
          className="w-full sm:w-auto mt-3"
          loadingText={VIETNAMESE.generatingWorldDetails}
        >
          {VIETNAMESE.generateDetailsFromStoryButton}
        </Button>
      </fieldset>

      <fieldset className="border border-teal-700 p-4 rounded-md bg-teal-900/10">
        <legend className="text-lg font-semibold text-teal-300 px-2">{VIETNAMESE.fanficStoryGeneratorSection}</legend>
        <InputField
          label={VIETNAMESE.fanficSourceTypeLabel}
          id="fanficSourceType"
          type="select"
          options={[VIETNAMESE.fanficSourceTypeName, VIETNAMESE.fanficSourceTypeFile]}
          value={fanficSourceType === 'name' ? VIETNAMESE.fanficSourceTypeName : VIETNAMESE.fanficSourceTypeFile}
          onChange={(e) => setFanficSourceType(e.target.value === VIETNAMESE.fanficSourceTypeName ? 'name' : 'file')}
        />
        {fanficSourceType === 'name' ? (
          <InputField
            label={VIETNAMESE.fanficStoryNameLabel}
            id="fanficStoryName"
            value={fanficStoryName}
            onChange={(e) => setFanficStoryName(e.target.value)}
            placeholder={VIETNAMESE.fanficStoryNamePlaceholder}
          />
        ) : (
          <div>
            <label htmlFor="fanficFile" className="block text-sm font-medium text-gray-300 mb-1">{VIETNAMESE.fanficFileUploadLabel}</label>
            <input
              type="file"
              id="fanficFile"
              accept=".txt,text/plain"
              onChange={handleFanficFileChange}
              ref={fanficFileInputRef}
              className="w-full p-2 text-sm text-gray-300 bg-gray-700 border border-gray-600 rounded-md file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-teal-500 file:text-white hover:file:bg-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
            />
            {(isLoadingTokens || fanficTokenCount !== null) && (
              <p className="mt-1 text-xs text-gray-400">
                {isLoadingTokens ? VIETNAMESE.tokenCountCalculating :
                 fanficTokenCount !== null ? `${VIETNAMESE.tokenCountLabel} ${fanficTokenCount.toLocaleString()}` : ''}
              </p>
            )}
          </div>
        )}
        <InputField
          label={VIETNAMESE.fanficPlayerDescriptionLabel}
          id="fanficPlayerDescription"
          value={fanficPlayerDescription}
          onChange={(e) => setFanficPlayerDescription(e.target.value)}
          textarea
          rows={2}
          placeholder={VIETNAMESE.fanficPlayerDescriptionPlaceholder}
        />
        <InputField
          label={VIETNAMESE.nsfwIdeaCheckboxLabel} // This now controls settings.nsfwMode
          id="nsfwModeFanfic" // Unique ID for this checkbox instance
          name="nsfwMode"
          type="checkbox"
          checked={settings.nsfwMode || false}
          onChange={handleChange} // Updates settings.nsfwMode in parent
        />
         {settings.nsfwMode && (
          <div className="pl-4 mt-2 space-y-3 border-l-2 border-teal-500/50">
            <InputField
              label={VIETNAMESE.nsfwDescriptionStyleLabel}
              id="nsfwDescriptionStyleFanfic"
              name="nsfwDescriptionStyle"
              type="select"
              options={nsfwStyleOptions.map(opt => opt.label)}
              value={nsfwStyleOptions.find(opt => opt.value === (settings.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE))?.label || nsfwStyleOptions[0].label}
              onChange={(e) => {
                const selectedLabel = e.target.value;
                const selectedValue = nsfwStyleOptions.find(opt => opt.label === selectedLabel)?.value || DEFAULT_NSFW_DESCRIPTION_STYLE;
                handleChange({ target: { name: 'nsfwDescriptionStyle', value: selectedValue } } as any);
              }}
            />
            <InputField
              label={VIETNAMESE.violenceLevelLabel}
              id="violenceLevelFanfic"
              name="violenceLevel"
              type="select"
              options={violenceLevelOptions.map(opt => opt.label)}
              value={violenceLevelOptions.find(opt => opt.value === (settings.violenceLevel || DEFAULT_VIOLENCE_LEVEL))?.label || violenceLevelOptions[1].label}
              onChange={(e) => {
                  const selectedLabel = e.target.value;
                  const selectedValue = violenceLevelOptions.find(opt => opt.label === selectedLabel)?.value || DEFAULT_VIOLENCE_LEVEL;
                  handleChange({ target: { name: 'violenceLevel', value: selectedValue } } as any);
              }}
            />
            <InputField
              label={VIETNAMESE.storyToneLabel}
              id="storyToneFanfic"
              name="storyTone"
              type="select"
              options={storyToneOptions.map(opt => opt.label)}
              value={storyToneOptions.find(opt => opt.value === (settings.storyTone || DEFAULT_STORY_TONE))?.label || storyToneOptions[1].label}
              onChange={(e) => {
                  const selectedLabel = e.target.value;
                  const selectedValue = storyToneOptions.find(opt => opt.label === selectedLabel)?.value || DEFAULT_STORY_TONE;
                  handleChange({ target: { name: 'storyTone', value: selectedValue } } as any);
              }}
            />
          </div>
        )}
        <Button
          onClick={handleGenerateFromFanfic}
          isLoading={isGeneratingFanficDetails}
          disabled={isGeneratingDetails || isGeneratingFanficDetails || isLoadingTokens || (fanficSourceType === 'file' && (!fanficFile || (fanficTokenCount !== null && fanficTokenCount > MAX_TOKENS_FANFIC))) || isGeneratingCompletion}
          variant="primary"
          className="w-full sm:w-auto mt-3 bg-teal-600 hover:bg-teal-700 focus:ring-teal-500"
          loadingText={VIETNAMESE.generatingFanficDetails}
        >
          {VIETNAMESE.generateFanficButton}
        </Button>
      </fieldset>

      <div className="mt-4">
        <Button
          onClick={() => setShowOriginalStorySummaryInput(!showOriginalStorySummaryInput)}
          variant="ghost"
          className="text-sm text-gray-400 hover:text-gray-200 mb-2"
        >
          {showOriginalStorySummaryInput ? `Ẩn ${VIETNAMESE.originalStorySummaryLabel}` : VIETNAMESE.addOriginalStorySummaryButton}
        </Button>
        {showOriginalStorySummaryInput && (
          <InputField
            label={`${VIETNAMESE.originalStorySummaryLabel}${isGeneratingFanficDetails && !originalStorySummary ? " (AI đang tạo...)" : ""}`}
            id="originalStorySummary"
            name="originalStorySummary"
            value={originalStorySummary}
            onChange={handleOriginalStorySummaryChange}
            textarea
            rows={8}
            placeholder={VIETNAMESE.originalStorySummaryPlaceholder}
            disabled={isGeneratingFanficDetails && !originalStorySummary}
          />
        )}
      </div>
    </div>
  );
};

export default AIAssistTab;
