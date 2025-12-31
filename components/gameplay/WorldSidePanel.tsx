
import React, { useState } from 'react';
import { KnowledgeBase, NPC, GameLocation, WorldLoreEntry, Faction, Companion, YeuThu } from '../../types';
import { VIETNAMESE } from '../../constants';
import WorldInfoList from '../ui/WorldInfoList';
import { getDeterministicAvatarSrc } from '../../utils/avatarUtils';

interface WorldSidePanelProps {
  knowledgeBase: KnowledgeBase;
  onNpcClick: (npc: NPC) => void;
  onYeuThuClick: (yeuThu: YeuThu) => void;
  onLocationClick: (location: GameLocation) => void;
  onLoreClick: (lore: WorldLoreEntry) => void;
  onFactionClick: (faction: Faction) => void; 
  onCompanionClick: (companion: Companion) => void;
}

type WorldSection = 'npc' | 'yeuthu' | 'companion' | 'location' | 'faction' | 'lore';

const AccordionItem: React.FC<{
    title: string;
    isOpen: boolean;
    onClick: () => void;
    count: number;
    children: React.ReactNode;
}> = ({ title, isOpen, onClick, count, children }) => {
    return (
        <div className="border-b border-gray-700 last:border-0">
            <button
                onClick={onClick}
                className={`w-full flex justify-between items-center p-3 text-left transition-colors duration-200 ${
                    isOpen ? 'bg-indigo-900/40 text-indigo-300' : 'bg-gray-800 hover:bg-gray-750 text-gray-300'
                }`}
            >
                <span className="font-semibold text-sm">{title}</span>
                <div className="flex items-center gap-2">
                    <span className="text-xs bg-gray-900/50 px-2 py-0.5 rounded-full text-gray-400">{count}</span>
                    <svg 
                        xmlns="http://www.w3.org/2000/svg" 
                        className={`h-4 w-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} 
                        fill="none" viewBox="0 0 24 24" stroke="currentColor"
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </div>
            </button>
            {isOpen && (
                <div className="p-2 bg-gray-900/30 animate-fade-in">
                    {children}
                </div>
            )}
        </div>
    );
};

const WorldSidePanel: React.FC<WorldSidePanelProps> = ({
  knowledgeBase,
  onNpcClick,
  onYeuThuClick,
  onLocationClick,
  onLoreClick,
  onFactionClick, 
  onCompanionClick,
}) => {
    const [activeSection, setActiveSection] = useState<WorldSection | null>('npc');

    const toggleSection = (section: WorldSection) => {
        setActiveSection(prev => prev === section ? null : section);
    };

    return (
        <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-y-auto custom-scrollbar">
            <AccordionItem
                title={VIETNAMESE.discoveredNPCsSection}
                count={knowledgeBase.discoveredNPCs.length}
                isOpen={activeSection === 'npc'}
                onClick={() => toggleSection('npc')}
            >
                <WorldInfoList
                    items={knowledgeBase.discoveredNPCs}
                    onItemClick={onNpcClick}
                    emptyMessage={VIETNAMESE.noNPCsDiscovered}
                    getItemDisplay={(npc: NPC) => (
                        <div className="flex items-center w-full">
                            <img 
                                src={getDeterministicAvatarSrc(npc)} 
                                alt={npc.name} 
                                className="w-8 h-8 rounded-full mr-2 object-cover flex-shrink-0 border border-gray-600" 
                            />
                            <div className="flex-grow min-w-0">
                                <span className="block truncate font-medium text-indigo-200">
                                    {npc.name}
                                </span>
                                <span className="block truncate text-xs text-gray-500">
                                    {npc.race && npc.race !== 'Nhân Tộc' ? `${npc.race} - ` : ''}{npc.realm || 'Phàm Nhân'}
                                </span>
                            </div>
                        </div>
                    )}
                    getItemTitleString={(npc: NPC) => `${npc.name} - ${npc.realm}`}
                />
            </AccordionItem>

            <AccordionItem
                title="Yêu Thú Đã Gặp"
                count={knowledgeBase.discoveredYeuThu.length}
                isOpen={activeSection === 'yeuthu'}
                onClick={() => toggleSection('yeuthu')}
            >
                 <WorldInfoList
                    items={knowledgeBase.discoveredYeuThu}
                    onItemClick={onYeuThuClick}
                    emptyMessage={"Chưa gặp yêu thú nào."}
                    getItemDisplay={(yt: YeuThu) => (
                         <div className="flex items-center w-full">
                            <img 
                                src={getDeterministicAvatarSrc(yt)} 
                                alt={yt.name} 
                                className="w-8 h-8 rounded-full mr-2 object-cover flex-shrink-0 border border-gray-600" 
                            />
                            <div className="flex-grow min-w-0">
                                <span className="block truncate font-medium text-red-300">
                                    {yt.name}
                                </span>
                                <span className="block truncate text-xs text-gray-500">
                                    {yt.species} - {yt.realm}
                                </span>
                            </div>
                        </div>
                    )}
                    getItemTitleString={(yt: YeuThu) => `${yt.name} (${yt.species}) ${yt.realm ? `[${yt.realm}]` : ''}`}
                />
            </AccordionItem>

            <AccordionItem
                title={VIETNAMESE.companionsSection}
                count={knowledgeBase.companions.length}
                isOpen={activeSection === 'companion'}
                onClick={() => toggleSection('companion')}
            >
                <WorldInfoList
                    items={knowledgeBase.companions}
                    onItemClick={onCompanionClick}
                    emptyMessage={VIETNAMESE.noCompanions}
                    getItemDisplay={(comp: Companion) => (
                        <div className="flex justify-between w-full">
                            <span className="text-pink-300">{comp.name}</span>
                            <span className="text-xs text-gray-500">HP: {comp.hp}/{comp.maxHp}</span>
                        </div>
                    )}
                    getItemTitleString={(comp: Companion) => `${comp.name}`}
                />
            </AccordionItem>

            <AccordionItem
                title={VIETNAMESE.discoveredLocationsSection}
                count={knowledgeBase.discoveredLocations.length}
                isOpen={activeSection === 'location'}
                onClick={() => toggleSection('location')}
            >
                <WorldInfoList
                    items={knowledgeBase.discoveredLocations}
                    onItemClick={onLocationClick}
                    emptyMessage={VIETNAMESE.noLocationsDiscovered}
                    getItemDisplay={(loc: GameLocation) => (
                        <div>
                            <span className="block text-teal-200">{loc.name}</span>
                            <span className="block text-xs text-gray-500">{loc.locationType || 'Địa điểm'} {loc.regionId ? `- ${loc.regionId}` : ''}</span>
                        </div>
                    )}
                    getItemTitleString={(loc: GameLocation) => `${loc.name}${loc.regionId ? ` (${loc.regionId})` : ''}`}
                />
            </AccordionItem>

            <AccordionItem
                title="Phe Phái Đã Biết"
                count={knowledgeBase.discoveredFactions.length}
                isOpen={activeSection === 'faction'}
                onClick={() => toggleSection('faction')}
            >
                 <WorldInfoList
                    items={knowledgeBase.discoveredFactions}
                    onItemClick={onFactionClick}
                    emptyMessage={"Chưa khám phá phe phái nào."}
                    getItemDisplay={(faction: Faction) => (
                         <div>
                            <span className="block text-yellow-200">{faction.name}</span>
                            <span className="block text-xs text-gray-500">{faction.alignment} (Uy tín: {faction.playerReputation})</span>
                        </div>
                    )}
                    getItemTitleString={(faction: Faction) => `${faction.name} (${faction.alignment}, Uy tín: ${faction.playerReputation})`}
                />
            </AccordionItem>

            <AccordionItem
                title={VIETNAMESE.worldLoreSection}
                count={knowledgeBase.worldLore.length}
                isOpen={activeSection === 'lore'}
                onClick={() => toggleSection('lore')}
            >
                <WorldInfoList
                    items={knowledgeBase.worldLore}
                    onItemClick={onLoreClick}
                    emptyMessage={VIETNAMESE.noWorldLore}
                    getItemDisplay={(lore: WorldLoreEntry) => (
                         <span className="text-cyan-200">{lore.title}</span>
                    )}
                    getItemTitleString={(lore: WorldLoreEntry) => lore.title}
                />
            </AccordionItem>
        </div>
    );
};

export default WorldSidePanel;
