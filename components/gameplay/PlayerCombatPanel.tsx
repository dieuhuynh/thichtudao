
import React, { useState, useRef, useMemo, useCallback } from 'react';
import { KnowledgeBase, Item, Skill, StatusEffect, PlayerStats, NPC, YeuThu, Wife, Slave, Combatant } from '../../types'; // Added KnowledgeBase
import { VIETNAMESE, SUB_REALM_NAMES } from '../../constants';
import StatDisplay from './StatDisplay';
import { useGame } from '../../hooks/useGame';

const PartyMemberCard: React.FC<{
    member: Combatant;
    isSelected: boolean;
    isShaking: boolean; // Added
    onSelect: (id: string) => void;
    onStatusEffectClick: (effect: StatusEffect) => void;
    isManualCompanion: boolean; // NEW PROP
}> = ({ member, isSelected, isShaking, onSelect, onStatusEffectClick, isManualCompanion }) => {
    
    const isPlayer = member.entityType === 'player';
    const isSelectable = !isPlayer; // Player card is not selectable for targeting

    const handleInteractionEnd = () => {
        if (!isSelectable) return;
        onSelect(member.id);
    };

    let stats: Partial<PlayerStats>;
    let realm: string | undefined;

    if (member.entityType === 'player') {
        stats = member;
        realm = member.realm;
    } else {
        stats = member.stats || {};
        realm = member.realm;
    }
    
    const hpPercent = ((stats.sinhLuc ?? 0) / (stats.maxSinhLuc ?? 1)) * 100;
    
    // Determine border color logic
    let borderColor = 'border-sky-500'; // Default: Manual Companion (Blue/Cyan)
    let hpColor = 'bg-sky-500';
    let hpTextColor = 'text-sky-300';

    if (isPlayer) {
        borderColor = 'border-green-500';
        hpColor = 'bg-green-500';
        hpTextColor = 'text-green-300';
    } else if (!isManualCompanion) {
        // Auto-joining ally (affinity > 50)
        borderColor = 'border-purple-500'; // Purple for auto-allies
        hpColor = 'bg-purple-500';
        hpTextColor = 'text-purple-300';
    }
    
    const selectionClass = isSelectable && isSelected ? 'ring-2 ring-yellow-400 border-yellow-400' : borderColor;
    const cursorClass = isSelectable ? 'cursor-pointer' : 'cursor-default';

    const getStatusEffectTypeColor = (type: StatusEffect['type']) => {
        switch (type) {
        case 'buff': return 'text-green-300 border-green-500';
        case 'debuff': return 'text-red-300 border-red-500';
        case 'neutral': return 'text-gray-300 border-gray-500';
        default: return 'text-gray-200 border-gray-500';
        }
    };

    return (
        <div 
            id={`combatant-${member.id}`}
            className={`w-40 sm:w-48 flex-shrink-0 p-2 bg-gray-700/50 rounded-md border transition-all duration-200 ${selectionClass} ${cursorClass} ${isShaking ? 'animate-shake' : ''}`}
            onClick={handleInteractionEnd}
        >
            <div className="pointer-events-none">
                <div className="flex justify-between items-baseline mb-1">
                    <span className="font-bold text-gray-200 text-sm truncate" title={member.name}>{member.name}</span>
                    {realm && <span className="text-xs text-gray-400 truncate">{realm}</span>}
                </div>
                <div className="space-y-1.5 text-xs">
                    {/* HP Bar */}
                    <div title={`HP: ${stats.sinhLuc} / ${stats.maxSinhLuc}`}>
                        <div className={`flex justify-between mb-0.5 ${hpTextColor} text-[10px]`}>
                            <span>HP</span>
                            <span>{stats.sinhLuc ?? 0} / {stats.maxSinhLuc ?? 0}</span>
                        </div>
                        <div className="w-full bg-gray-600 rounded-full h-1.5">
                            <div className={`${hpColor} h-1.5 rounded-full transition-all duration-300`} style={{ width: `${hpPercent}%` }}></div>
                        </div>
                    </div>
                    {/* MP Bar (if applicable) */}
                    {(stats.maxLinhLuc ?? 0) > 0 && (
                        <div title={`MP: ${stats.linhLuc} / ${stats.maxLinhLuc}`}>
                            <div className="flex justify-between mb-0.5 text-blue-300 text-[10px]">
                                <span>MP</span>
                                <span>{stats.linhLuc ?? 0} / {stats.maxLinhLuc ?? 0}</span>
                            </div>
                            <div className="w-full bg-gray-600 rounded-full h-1.5">
                                <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${((stats.linhLuc ?? 0) / (stats.maxLinhLuc ?? 1)) * 100}%` }}></div>
                            </div>
                        </div>
                    )}
                    {/* ATK */}
                    <div className="pt-1 text-[11px] flex justify-between items-center">
                        <div>
                            <span className="font-semibold text-gray-400">ATK: </span>
                            <span className="text-gray-200">{stats.sucTanCong ?? 0}</span>
                        </div>
                        {isPlayer && stats.blackFlashMissCount !== undefined && stats.blackFlashMissCount > 0 && (
                            <div className="text-red-400 font-bold" title={`Tích tụ Hắc Thiểm: +${stats.blackFlashMissCount * 5}%`}>
                                BF+{(stats.blackFlashMissCount * 5)}%
                            </div>
                        )}
                    </div>
                    {/* Status Effects */}
                    {stats.activeStatusEffects && stats.activeStatusEffects.length > 0 && (
                        <div className="mt-1 pt-1 border-t border-gray-600/50">
                            <ul className="space-y-0.5">
                                {stats.activeStatusEffects.map(effect => (
                                    <li key={effect.id} onClick={(e) => { e.stopPropagation(); onStatusEffectClick(effect); }} className={`p-0.5 text-[10px] rounded border-l-2 cursor-pointer ${getStatusEffectTypeColor(effect.type)}`}>
                                        {effect.name} ({effect.durationTurns > 0 ? `${effect.durationTurns}t` : '∞'})
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

interface PlayerCombatPanelProps {
  party: Combatant[];
  kb: KnowledgeBase; // Pass full KB to access worldConfig
  selectedTargetId: string | null;
    onTargetSelect: (id: string) => void;
    onStatusEffectClick: (effect: StatusEffect) => void,
    onSkillClick: (skill: Skill) => void,
    onItemClick: (item: Item) => void,
    shakingTargets?: string[]; // Added
}

const PlayerCombatPanel: React.FC<PlayerCombatPanelProps> = React.memo(({party, kb, selectedTargetId, onTargetSelect, onStatusEffectClick, onSkillClick, onItemClick, shakingTargets}) => {
    const [activeTab, setActiveTab] = useState<'stats' | 'skills' | 'items'>('stats');
    const [sortOrder, setSortOrder] = useState<'default' | 'realm'>('default');

    const getRealmSortValue = useCallback((realm: string | undefined): number => {
        const realmProgressionList = kb.realmProgressionList || [];
        if (!realm || realm === VIETNAMESE.mortalRealmName || realm === "Không rõ") {
            return -1;
        }
        let mainRealmIndex = -1;
        let subRealmIndex = -1;
        const sortedMainRealms = [...realmProgressionList].sort((a, b) => b.length - a.length);
        for (const mainRealm of sortedMainRealms) {
            if (realm.startsWith(mainRealm)) {
                mainRealmIndex = realmProgressionList.indexOf(mainRealm);
                const subRealmStr = realm.substring(mainRealm.length).trim();
                subRealmIndex = SUB_REALM_NAMES.indexOf(subRealmStr as any);
                if (subRealmIndex === -1) subRealmIndex = 0;
                break;
            }
        }
        if (mainRealmIndex === -1) return 0;
        return mainRealmIndex * 10 + subRealmIndex;
    }, [kb.realmProgressionList]);

    const sortedParty = useMemo(() => {
        const player = party.find(p => p.id === 'player');
        const allies = party.filter(p => p.id !== 'player');

        if (sortOrder === 'realm') {
            allies.sort((a, b) => {
                const valA = getRealmSortValue(a.realm);
                const valB = getRealmSortValue(b.realm);
                return valA - valB;
            });
        }
        
        return player ? [player, ...allies] : allies;
    }, [party, sortOrder, getRealmSortValue]);

    if (!party || party.length === 0) {
         return (
            <div className="p-3 bg-gray-800 rounded-lg flex-grow flex flex-col">
                <h4 className="font-semibold text-green-400 border-b border-gray-600 pb-1 mb-2">{VIETNAMESE.playerPanelTitle}</h4>
                <p className="text-gray-400 italic">Lỗi tải dữ liệu phe ta.</p>
            </div>
        );
    }

    return (
        <div className="p-3 bg-gray-800 rounded-lg flex-grow flex flex-col">
            <h4 className="font-semibold text-green-400 border-b border-gray-600 pb-1 mb-2">{VIETNAMESE.playerPanelTitle}</h4>
            <div className="flex border-b border-gray-700 mb-2">
                <button onClick={() => setActiveTab('stats')} className={`flex-1 py-1 text-xs ${activeTab === 'stats' ? 'text-green-300 border-b-2 border-green-400' : 'text-gray-400'}`}>{VIETNAMESE.playerCombatStatsTab}</button>
                <button onClick={() => setActiveTab('skills')} className={`flex-1 py-1 text-xs ${activeTab === 'skills' ? 'text-green-300 border-b-2 border-green-400' : 'text-gray-400'}`}>{VIETNAMESE.playerCombatSkillsTab}</button>
                <button onClick={() => setActiveTab('items')} className={`flex-1 py-1 text-xs ${activeTab === 'items' ? 'text-green-300 border-b-2 border-green-400' : 'text-gray-400'}`}>{VIETNAMESE.playerCombatItemsTab}</button>
                {activeTab === 'stats' && party.length > 1 && (
                     <button 
                        onClick={() => setSortOrder(prev => prev === 'default' ? 'realm' : 'default')} 
                        className="ml-auto text-[10px] text-gray-400 hover:text-white px-1"
                        title={sortOrder === 'default' ? 'Sắp xếp theo Cảnh giới' : 'Sắp xếp Mặc định'}
                     >
                        Sắp xếp
                    </button>
                )}
            </div>
            <div className="flex-grow overflow-y-auto custom-scrollbar text-xs max-h-48 sm:max-h-32">
                {activeTab === 'stats' && (
                    <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-2 -mb-2">
                       {sortedParty.map(member => (
                           <PartyMemberCard 
                               key={member.id}
                               member={member}
                               isSelected={selectedTargetId === member.id}
                               isShaking={shakingTargets?.includes(member.id) || false}
                               onSelect={onTargetSelect}
                               onStatusEffectClick={onStatusEffectClick}
                               isManualCompanion={member.id === 'player' || kb.combatCompanionIds.includes(member.id)}
                           />
                       ))}
                    </div>
                )}
                {activeTab === 'skills' && (
                    kb.playerSkills.length > 0 ?
                    <ul className="space-y-1">
                        {kb.playerSkills.map(s => <li key={s.id} onClick={() => onSkillClick(s)} className="p-1 rounded hover:bg-gray-700 cursor-pointer" title={s.name}>{s.name}</li>)}
                    </ul> : <p className="text-gray-400 italic">{VIETNAMESE.noSkillsAvailable}</p>
                )}
                {activeTab === 'items' && (
                     kb.inventory.filter(i => i.category === 'Potion').length > 0 ?
                    <ul className="space-y-1">
                       {kb.inventory.filter(i => i.category === 'Potion').map(i => <li key={i.id} onClick={() => onItemClick(i)} className="p-1 rounded hover:bg-gray-700 cursor-pointer" title={`${i.name} (x${i.quantity})`}>{i.name} (x{i.quantity})</li>)}
                    </ul> : <p className="text-gray-400 italic">{VIETNAMESE.noItemsAvailable}</p>
                )}
            </div>
        </div>
    );
});

export default PlayerCombatPanel;
