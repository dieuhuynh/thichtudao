import React, { useState } from 'react';
import { Quest, KnowledgeBase } from '../../types';
import { VIETNAMESE } from '../../constants';

interface QuestsDisplayPanelProps {
  quests: Quest[];
  onQuestClick: (quest: Quest) => void;
  knowledgeBase: KnowledgeBase;
}

const QuestsDisplayPanel: React.FC<QuestsDisplayPanelProps> = ({ quests, onQuestClick }) => {
  const [activeTab, setActiveTab] = useState<'active' | 'completed' | 'failed'>('active');
  const filteredQuests = quests.filter(q => q.status === activeTab);

  const renderQuestList = (questsToRender: Quest[]) => {
    if (questsToRender.length === 0) {
      let message = VIETNAMESE.noActiveQuests;
      if (activeTab === 'completed') message = VIETNAMESE.noCompletedQuests;
      if (activeTab === 'failed') message = VIETNAMESE.noFailedQuests;
      return <p className="text-gray-400 italic p-2 text-sm">{message}</p>;
    }
    return (
      <ul className="space-y-2 p-1">
        {questsToRender.map(quest => {
          const activeObjective = quest.status === 'active' ? quest.objectives.find(obj => !obj.completed) : null;
          return (
            <li
              key={quest.id}
              className="text-sm text-gray-300 hover:bg-gray-700/70 p-2.5 rounded-lg cursor-pointer transition-colors border border-gray-700 hover:border-indigo-600"
              onClick={() => onQuestClick(quest)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onQuestClick(quest)}
              aria-label={`Details for quest ${quest.title}`}
            >
              <div className="flex flex-col">
                <strong className="text-indigo-300 truncate">{quest.title}</strong>
                {quest.deadlineTurn && quest.status === 'active' &&
                  <span className="text-xs text-red-400 mt-0.5">Thời hạn: Lượt {quest.deadlineTurn}</span>
                }
                {activeObjective && (
                  <div className="mt-1.5 text-xs text-amber-300 pl-2 border-l-2 border-amber-500/50">
                    <span className="opacity-80">→ {activeObjective.text}</span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex border-b border-gray-700 mb-2">
        {(['active', 'completed', 'failed'] as const).map(tab => (
          <button
            key={tab}
            className={`py-2 px-3 sm:px-4 text-xs sm:text-sm font-medium flex-1 ${
              activeTab === tab
                ? 'border-b-2 border-indigo-500 text-indigo-400'
                : 'text-gray-400 hover:text-indigo-300'
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'active' ? VIETNAMESE.activeQuestsTab : tab === 'completed' ? VIETNAMESE.completedQuestsTab : VIETNAMESE.failedQuestsTab}
          </button>
        ))}
      </div>
      <div className="flex-grow overflow-y-auto custom-scrollbar">
        {renderQuestList(filteredQuests)}
      </div>
    </div>
  );
};

export default QuestsDisplayPanel;
