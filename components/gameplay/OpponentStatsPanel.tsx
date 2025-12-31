
import React, { useRef } from 'react';
import { NPC, YeuThu } from '../../types';
import { VIETNAMESE } from '../../constants';

// NEW: Sub-component to handle interaction logic for a single opponent card
const OpponentCard: React.FC<{
    opponent: NPC | YeuThu;
    isSelected: boolean;
    isShaking: boolean; // Added
    onSelect: (id: string) => void;
}> = ({ opponent, isSelected, isShaking, onSelect }) => {
    if (!opponent.stats) return null;
    const hpPercent = ((opponent.stats.sinhLuc ?? 0) / (opponent.stats.maxSinhLuc ?? 1)) * 100;
    const speciesOrRace = 'species' in opponent ? opponent.species : ('race' in opponent ? opponent.race : 'Không rõ');

    return (
        <div
            id={`combatant-${opponent.id}`}
            className={`w-40 sm:w-48 flex-shrink-0 p-2 bg-gray-700/50 rounded-md border transition-all duration-200 cursor-pointer
                        ${isSelected ? 'ring-2 ring-yellow-400 border-yellow-400' : 'border-gray-600 hover:border-gray-500'}
                        ${isShaking ? 'animate-shake' : ''}`}
            onClick={() => onSelect(opponent.id)}
        >
            <div className="flex justify-between items-baseline mb-1 pointer-events-none">
                <span className="font-bold text-gray-200 text-sm truncate" title={`${opponent.name} (${speciesOrRace || 'Không rõ'})`}>{opponent.name} {speciesOrRace && speciesOrRace !== 'Nhân Tộc' ? `(${speciesOrRace})` : ''}</span>
                <span className="text-xs text-gray-400 truncate">{opponent.realm}</span>
            </div>
            <div className="space-y-1.5 text-xs pointer-events-none">
                {/* HP Bar */}
                <div title={`HP: ${opponent.stats.sinhLuc} / ${opponent.stats.maxSinhLuc}`}>
                    <div className="flex justify-between mb-0.5 text-red-300 text-[10px]">
                        <span>HP</span>
                        <span>{opponent.stats.sinhLuc} / {opponent.stats.maxSinhLuc}</span>
                    </div>
                    <div className="w-full bg-gray-600 rounded-full h-1.5">
                        <div className="bg-red-600 h-1.5 rounded-full transition-all duration-300" style={{ width: `${hpPercent}%` }}></div>
                    </div>
                </div>
                {/* MP Bar (if applicable) */}
                {(opponent.stats.maxLinhLuc ?? 0) > 0 && (
                    <div title={`MP: ${opponent.stats.linhLuc} / ${opponent.stats.maxLinhLuc}`}>
                        <div className="flex justify-between mb-0.5 text-blue-300 text-[10px]">
                            <span>MP</span>
                            <span>{opponent.stats.linhLuc} / {opponent.stats.maxLinhLuc}</span>
                        </div>
                        <div className="w-full bg-gray-600 rounded-full h-1.5">
                            {/* Fixed width calculation for MP bar */}
                            <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${((opponent.stats.linhLuc ?? 0) / (opponent.stats.maxLinhLuc ?? 1)) * 100}%` }}></div>
                        </div>
                    </div>
                )}
                {/* Other stats */}
                <div className="pt-1 text-[11px]">
                    <span className="font-semibold text-gray-400">ATK: </span>
                    <span className="text-gray-200">{opponent.stats.sucTanCong}</span>
                </div>
            </div>
        </div>
    );
};

// Main component
interface OpponentStatsPanelProps {
    opponents: (NPC | YeuThu)[];
    selectedTargetId: string | null;
    onTargetSelect: (opponentId: string) => void;
    shakingTargets?: string[]; // Added
}

const OpponentStatsPanel: React.FC<OpponentStatsPanelProps> = ({ opponents, selectedTargetId, onTargetSelect, shakingTargets }) => {
    if (!opponents || opponents.length === 0) {
        return <div className="p-3 bg-gray-800 rounded-lg"><p className="text-gray-400 italic">{VIETNAMESE.noOpponents}</p></div>;
    }
    return (
        <div className="p-2 sm:p-3 bg-gray-800 rounded-lg">
            <h4 className="font-semibold text-red-400 border-b border-gray-600 pb-1 mb-2 text-sm sm:text-base">{VIETNAMESE.opponentsPanelTitle}</h4>
            <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-2 -mb-2">
                {opponents.map(opp => (
                   <OpponentCard
                        key={opp.id}
                        opponent={opp}
                        isSelected={selectedTargetId === opp.id}
                        isShaking={shakingTargets?.includes(opp.id) || false}
                        onSelect={onTargetSelect}
                   />
                ))}
            </div>
        </div>
    );
};

export default OpponentStatsPanel;
