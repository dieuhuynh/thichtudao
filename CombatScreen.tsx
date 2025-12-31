import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { KnowledgeBase, NPC, PlayerStats, Item, Skill, AiChoice, StatusEffect, CombatDispositionMap, CombatDisposition, Prisoner, YeuThu, CombatEndPayload, GameMessage, GameScreen, Wife, Slave, OfflineCombatEffect, OfflineCombatItem, OfflineCombatSkill, OfflineCombatStatus, OfflineCombatAiConfig, Combatant, DefeatedEntity, ProficiencyTier } from '../types';
import * as GameTemplates from '../templates';
import { VIETNAMESE, FEMALE_AVATAR_BASE_URL, MAX_FEMALE_AVATAR_INDEX, MALE_AVATAR_PLACEHOLDER_URL, PROFICIENCY_DMG_HEAL_MULTIPLIERS, PROFICIENCY_COST_COOLDOWN_MULTIPLIERS } from '../constants';
import Button from './ui/Button';
import Spinner from './ui/Spinner';
import { generateCombatTurn, getApiSettings } from '../services/geminiService';
import CombatDebugPanel from './gameplay/CombatDebugPanel';
import OpponentStatsPanel from './gameplay/OpponentStatsPanel';
import Modal from './ui/Modal';
import { useGame } from '../hooks/useGame';
import PlayerCombatPanel from './gameplay/PlayerCombatPanel';
import CompanionSelectionForCombatModal from './gameplay/modals/CompanionSelectionForCombatModal';
import BlackFlashGame from './gameplay/minigames/BlackFlashGame';
import CounterMinigame from './gameplay/minigames/CounterMinigame';

type VfxType = 'damage' | 'heal' | 'crit' | 'miss' | 'info';
interface FloatingText { id: string; text: React.ReactNode; x: number; y: number; type: VfxType; }
interface StatUpdateNotification { id: string; message: React.ReactNode; }

const VFX_DURATION = 800;
const PROJECTILE_DURATION = 600;
const TURN_DELAY = 600;

// --- UTILS ---
const getElementCenter = (elementId: string): { x: number, y: number } | null => {
    const el = document.getElementById(`combatant-${elementId}`);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const shuffle = <T,>(array: T[]): T[] => {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
};

interface CombatLogEntry { id: string; text: string; type: 'player' | 'ally' | 'helper' | 'enemy' | 'system' | 'info'; }

const getMutableStats = (c: Combatant | undefined): Partial<PlayerStats> & { activeStatusEffects?: StatusEffect[] } | undefined => {
    if (!c) return undefined;
    if (c.entityType === 'player') return c as Partial<PlayerStats>;
    if (!(c as any).stats) (c as any).stats = {};
    if (!(c as any).stats.activeStatusEffects) (c as any).stats.activeStatusEffects = [];
    return (c as any).stats;
};

const hasEffect = (c: Combatant, status: OfflineCombatStatus): boolean => {
    const stats = getMutableStats(c);
    return stats?.activeStatusEffects?.some(e => e.specialEffects.includes(status)) || false;
};

/**
 * Cập nhật logic: Kỹ năng luôn tốn 8% Max MP. Sát thương tăng thêm bằng đúng lượng MP mất đi.
 */
const calculateSkillEffectiveness = (skill: OfflineCombatSkill | Skill, proficiencyTier?: ProficiencyTier, maxLinhLuc: number = 0) => {
    const tier = proficiencyTier || 'Sơ Nhập';
    const dmgMult = PROFICIENCY_DMG_HEAL_MULTIPLIERS[tier] || 1.0;
    
    // LINH LỰC BỘC PHÁT: Tốn 8% Max MP
    const burstCost = Math.ceil(maxLinhLuc * 0.08);
    const basePower = skill.effect?.basePower || (skill as any).baseDamage || 0;
    
    return { 
        finalBasePower: Math.floor(basePower * dmgMult), 
        finalMpCost: burstCost, 
        tierLabel: tier !== 'Sơ Nhập' ? `(${tier})` : '', 
        dmgMultiplier: dmgMult,
        burstBonus: burstCost // Giá trị MP mất đi cộng thẳng vào sát thương/hồi phục
    };
};

const findTargets = (allTargets: Combatant[], priority: OfflineCombatAiConfig['simpleEnemyTargetPriority'] | OfflineCombatAiConfig['advancedAllyTargetPriority'] | 'lowestHp'): Combatant[] => {
    const livingTargets = allTargets.filter(c => (getMutableStats(c)?.sinhLuc ?? 0) > 0);
    
    switch (priority) {
        case 'lowestHpPercent': return [...livingTargets].sort((a, b) => {
            const as = getMutableStats(a)!; const bs = getMutableStats(b)!;
            return ((as.sinhLuc ?? 1) / (as.maxSinhLuc ?? 1)) - ((bs.sinhLuc ?? 1) / (bs.maxSinhLuc ?? 1));
        });
        case 'lowestHp': return [...livingTargets].sort((a, b) => (getMutableStats(a)?.sinhLuc ?? Infinity) - (getMutableStats(b)?.sinhLuc ?? Infinity));
        case 'highestAtk': return [...livingTargets].sort((a, b) => (getMutableStats(b)?.sucTanCong ?? 0) - (getMutableStats(a)?.sucTanCong ?? 0));
        case 'player': return [livingTargets.find(t => t.id === 'player'), ...livingTargets.filter(t => t.id !== 'player')].filter(Boolean) as Combatant[];
        case 'ally': {
            const alliesOnly = shuffle(livingTargets.filter(t => t.id !== 'player'));
            const player = livingTargets.find(t => t.id === 'player');
            return player ? [...alliesOnly, player] : alliesOnly;
        }
        case 'followPlayer': return shuffle(livingTargets);
        case 'random': default: return shuffle(livingTargets);
    }
};

// --- COMPONENTS ---

const CombatLog: React.FC<{ messages: CombatLogEntry[], isLoading: boolean, onLogClick: () => void, isReaderMode: boolean }> = ({ messages, isLoading, onLogClick, isReaderMode }) => {
    const logEndRef = useRef<HTMLDivElement>(null);
    useEffect(() => { logEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
    const getMessageColor = (type: CombatLogEntry['type']) => {
        switch (type) {
            case 'player': return 'text-yellow-400 font-medium';
            case 'ally': return 'text-green-400';
            case 'helper': return 'text-purple-400';
            case 'enemy': return 'text-red-400';
            case 'info': return 'text-cyan-200 italic';
            default: return 'text-gray-300';
        }
    };
    return (
        <div className={`bg-gray-800 rounded-lg shadow-inner p-4 flex-grow overflow-y-auto custom-scrollbar h-full transition-all duration-300 ${isReaderMode ? 'absolute inset-0 z-10' : ''}`} onClick={onLogClick}>
            <h3 className="text-xl font-bold text-center text-gray-300 mb-4">{VIETNAMESE.combatLog}</h3>
            <div className="space-y-2 text-sm">
                {messages.map((msg) => <p key={msg.id} className={`leading-relaxed ${getMessageColor(msg.type)}`}>{msg.text}</p>)}
                {isLoading && <div className="flex justify-center pt-4"><Spinner text={VIETNAMESE.turnProcessing} /></div>}
            </div>
            <div ref={logEndRef}></div>
        </div>
    );
};

const CombatInput: React.FC<{ onAction: (action: string) => void; isLoading: boolean; suggestions: AiChoice[]; input: string; setInput: (value: string) => void; canCounter: boolean; onCounterClick: () => void; }> = ({ onAction, isLoading, suggestions, input, setInput, canCounter, onCounterClick }) => {
    const [showSuggestions, setShowSuggestions] = useState(true);
    const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); if (input.trim() && !isLoading) { onAction(input.trim()); setInput(''); } };
    return (
        <div className="bg-gray-800 p-3 rounded-lg space-y-3 flex flex-col">
             <div className="flex justify-between items-center border-b border-gray-600 pb-1 flex-shrink-0">
                <h4 className="font-semibold text-indigo-300">{VIETNAMESE.aiActionSuggestions}</h4>
                <Button variant="ghost" size="sm" onClick={() => setShowSuggestions(!showSuggestions)} className="text-xs !p-1">{showSuggestions ? 'Ẩn' : 'Hiện'}</Button>
             </div>
            {showSuggestions && (
                <div className="flex flex-col space-y-2 overflow-y-auto custom-scrollbar flex-grow max-h-32">
                    {suggestions.map((choice, index) => <Button key={index} variant="secondary" onClick={() => onAction(choice.text)} disabled={isLoading} className="text-xs justify-start text-left whitespace-normal h-auto py-1.5">{choice.text}</Button>)}
                </div>
            )}
            <form onSubmit={handleSubmit} className="flex-shrink-0 flex items-center gap-2">
                {canCounter && <Button type="button" variant="danger" size="md" onClick={onCounterClick} className="animate-pulse flex-shrink-0" disabled={isLoading}>Phản Sát</Button>}
                <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={VIETNAMESE.enterCombatAction} disabled={isLoading} className="flex-grow p-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 text-white h-10" />
                <Button type="submit" size="md" disabled={isLoading || !input.trim()}>{VIETNAMESE.sendInputButton || "Gửi"}</Button>
            </form>
        </div>
    );
};

const PostCombatDecisionModal: React.FC<{ isOpen: boolean; onClose: () => void; defeatedEntities: DefeatedEntity[]; onConfirm: (dispositions: CombatDispositionMap) => void; isLoading: boolean; }> = ({ isOpen, onClose, defeatedEntities, onConfirm, isLoading }) => {
    const [localDispositions, setLocalDispositions] = useState<CombatDispositionMap>({});
    const setDisposition = (entityId: string, disposition: CombatDisposition) => setLocalDispositions(prev => ({ ...prev, [entityId]: disposition }));
    
    useEffect(() => {
        if (defeatedEntities.length === 0 && isOpen) {
            onConfirm({});
            onClose();
        }
    }, [defeatedEntities, isOpen, onConfirm, onClose]);

    if (defeatedEntities.length === 0) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Kết Quả Trận Đấu">
            <div className="p-4 space-y-4">
                <h3 className="text-2xl font-bold text-center text-green-400">CHIẾN THẮNG!</h3>
                <div className="space-y-3 max-h-60 overflow-y-auto custom-scrollbar p-2">
                    {defeatedEntities.map(entity => (
                        <div key={entity.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-gray-700 p-2 rounded-md gap-2">
                            <span className="font-semibold">{entity.name}</span>
                            <div className="flex gap-2">
                                <Button size="sm" variant={localDispositions[entity.id] === 'kill' ? 'danger' : 'secondary'} onClick={() => setDisposition(entity.id, 'kill')}>Kết Liễu</Button>
                                <Button size="sm" variant={localDispositions[entity.id] === 'capture' ? 'primary' : 'secondary'} onClick={() => setDisposition(entity.id, 'capture')}>Bắt Giữ</Button>
                                {entity.entityType === 'npc' && <Button size="sm" variant={localDispositions[entity.id] === 'release' ? 'secondary' : 'secondary'} onClick={() => setDisposition(entity.id, 'release')}>Thả Đi</Button>}
                            </div>
                        </div>
                    ))}
                </div>
                <Button variant="primary" size="lg" className="w-full" onClick={() => onConfirm(localDispositions)} isLoading={isLoading}>{VIETNAMESE.confirmPostCombatActions}</Button>
            </div>
        </Modal>
    );
};

const CombatVfxOverlay: React.FC<{ vfxRef: React.RefObject<HTMLDivElement>; floatingTexts: FloatingText[]; }> = ({ vfxRef, floatingTexts }) => (
    <div ref={vfxRef} className="fixed inset-0 pointer-events-none z-[60] overflow-hidden">
        {floatingTexts.map(ft => (
            <div key={ft.id} className={`absolute font-bold text-xl sm:text-2xl animate-float-up pointer-events-none ${ft.type === 'damage' ? 'text-red-500' : ft.type === 'heal' ? 'text-green-400' : ft.type === 'crit' ? 'text-yellow-300' : 'text-blue-400'}`} style={{ left: ft.x, top: ft.y }}>{ft.text}</div>
        ))}
    </div>
);

// --- MAIN COMPONENT ---

interface CombatScreenProps {
  knowledgeBase: KnowledgeBase;
  onCombatEnd: (result: CombatEndPayload) => Promise<void>;
  currentPageMessagesLog: string;
  previousPageSummaries: string[];
  lastNarrationFromPreviousPage?: string;
}

const CombatScreen: React.FC<CombatScreenProps> = ({ knowledgeBase, onCombatEnd, currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage }) => {
    const { setCurrentScreen, setCombatMode, setKnowledgeBase } = useGame();
    const [combatants, setCombatants] = useState<Combatant[]>([]);
    const [combatMessages, setCombatMessages] = useState<CombatLogEntry[]>([]);
    const [suggestedActions, setSuggestedActions] = useState<AiChoice[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isProcessingEnd, setIsProcessingEnd] = useState(false);
    const [combatEnded, setCombatEnded] = useState<'victory' | 'defeat' | 'escaped' | 'surrendered' | null>(null);
    const initialActionFired = useRef(false);
    const [statNotifications, setStatNotifications] = useState<StatUpdateNotification[]>([]);
    const [isReaderMode, setIsReaderMode] = useState(false);
    const [selectedStatusEffect, setSelectedStatusEffect] = useState<StatusEffect | null>(null);
    const [isDispositionModalOpen, setIsDispositionModalOpen] = useState(false);
    const [combatInput, setCombatInput] = useState('');
    const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
    const [turnNumber, setTurnNumber] = useState(1);
    const [victoryCountdown, setVictoryCountdown] = useState(0);
    const [combatInventory, setCombatInventory] = useState<Item[]>(() => JSON.parse(JSON.stringify(knowledgeBase.inventory)));
    const [isPartyModalOpen, setIsPartyModalOpen] = useState(false);
    const [lastPlayerAction, setLastPlayerAction] = useState<string | null>(null);

    const [showBlackFlash, setShowBlackFlash] = useState(false);
    const [blackFlashPendingAction, setBlackFlashPendingAction] = useState<{ action: string; multiplier: number } | null>(null);
    const [waitingForBlackFlash, setWaitingForBlackFlash] = useState(false);
    const [potentialBlackFlashMultiplier, setPotentialBlackFlashMultiplier] = useState(4);
    const [canCounter, setCanCounter] = useState(false);
    const [showCounterMinigame, setShowCounterMinigame] = useState(false);
    const [showDebugPanel, setShowDebugPanel] = useState(false);
    const [sentCombatPrompts, setSentCombatPrompts] = useState<string[]>([]);
    const [rawCombatResponses, setRawCombatResponses] = useState<string[]>([]);

    const vfxOverlayRef = useRef<HTMLDivElement>(null);
    const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
    const [shakingTargets, setShakingTargets] = useState<string[]>([]);

    const createLogEntry = (text: string, type: CombatLogEntry['type'] = 'system'): CombatLogEntry => ({ id: `log-${Date.now()}-${Math.random()}`, text, type });

    const triggerFloatingText = useCallback((targetId: string, text: React.ReactNode, type: VfxType) => {
        const coords = getElementCenter(targetId);
        if (coords) {
            const newText: FloatingText = { id: `ft-${Date.now()}-${Math.random()}`, text, x: coords.x, y: coords.y, type };
            setFloatingTexts(prev => [...prev, newText]);
            setTimeout(() => setFloatingTexts(prev => prev.filter(ft => ft.id !== newText.id)), VFX_DURATION);
        }
    }, []);

    const triggerShake = useCallback((targetId: string) => {
        setShakingTargets(prev => [...prev, targetId]);
        setTimeout(() => setShakingTargets(prev => prev.filter(id => id !== targetId)), 500);
    }, []);

    const triggerProjectile = useCallback(async (sourceId: string, targetId: string, color: string, count: number = 1) => {
        const container = vfxOverlayRef.current;
        if (!container) { await delay(PROJECTILE_DURATION); return; }
        const start = getElementCenter(sourceId);
        const end = getElementCenter(targetId);
        if (start && end) {
            const promises = [];
            for (let i = 0; i < count; i++) {
                promises.push(new Promise<void>(resolve => {
                    setTimeout(() => {
                        const midX = (start.x + end.x) / 2; const midY = (start.y + end.y) / 2 - 100 - Math.random() * 50;
                        const path = `M${start.x},${start.y} Q${midX},${midY} ${end.x},${end.y}`;
                        const el = document.createElement('div'); el.className = 'animate-comet';
                        el.style.setProperty('offset-path', `path("${path}")`); el.style.color = color;
                        el.style.animation = `fly-along-path 0.6s ease-in-out forwards`;
                        const head = document.createElement('div'); head.className = 'comet-head';
                        const tail = document.createElement('div'); tail.className = 'comet-tail';
                        el.appendChild(head); el.appendChild(tail); container.appendChild(el);
                        el.addEventListener('animationend', () => { if (container.contains(el)) container.removeChild(el); resolve(); }, { once: true });
                    }, i * 80);
                }));
            }
            await Promise.all(promises);
        } else await delay(PROJECTILE_DURATION);
    }, []);

    // @FIX: Added missing handlePartyChange function to resolve 'Cannot find name' error on line 565.
    /**
     * Handles updating the player's party composition during or before combat.
     * Reconstructs the combatant list while preserving the state of existing ones.
     */
    const handlePartyChange = useCallback((selectedIds: string[]) => {
        // 1. Identify player and current opponents to keep
        const playerCombatant = combatants.find(c => c.id === 'player');
        const opponentIds = knowledgeBase.pendingCombat?.opponentIds || [];
        const currentOpponents = combatants.filter(c => opponentIds.includes(c.id));
        
        // 2. Gather all potential allies for lookups
        const allPossibleAllies: (Wife | Slave | Prisoner | NPC)[] = [
            ...knowledgeBase.wives,
            ...knowledgeBase.slaves,
            ...knowledgeBase.prisoners,
            ...knowledgeBase.discoveredNPCs,
        ];

        // 3. Reconstruct the new ally list, preserving state for existing combatants
        const newAllies: Combatant[] = selectedIds
            .map(id => {
                 // a. If this ally is ALREADY in combat, keep their current state (HP, effects)
                 const existingCombatant = combatants.find(c => c.id === id);
                 if (existingCombatant) {
                     return existingCombatant;
                 }
                 
                 // b. If this ally is NEW to combat, fetch fresh data and initialize
                 const freshAllyData = allPossibleAllies.find(ally => ally.id === id);
                 if (freshAllyData) {
                    // Create a new Combatant object. Ensure entityType is correct.
                    const entityType = ('entityType' in freshAllyData && (freshAllyData as any).entityType) 
                        ? (freshAllyData as any).entityType 
                        : 'npc';
                    
                    return { ...freshAllyData, entityType } as Combatant; 
                 }
                 return null;
            })
            .filter((c): c is Combatant => !!c);

        // 4. Construct the final combatant list
        // Order: Player -> Allies -> Opponents
        const newCombatantList = [
            playerCombatant!,
            ...newAllies,
            ...currentOpponents
        ].filter(Boolean);

        setCombatants(newCombatantList);
        
        // Log the change
        setCombatMessages(prev => [...prev, createLogEntry(`\n[Hệ thống] Đội hình đã thay đổi. Quân số phe ta hiện tại: ${newAllies.length + 1}.\n`, 'info')]);
        
    }, [combatants, knowledgeBase]);

    const handleCombatAction = useCallback(async (action: string, bonusMultiplier: number = 1, options?: { blackFlash?: 'success' | 'failure' }) => {
        let effectiveAction = action === "Làm lại hành động trước đó" && lastPlayerAction ? lastPlayerAction : action;
        if (effectiveAction !== "Bắt đầu chiến đấu" && bonusMultiplier === 1 && !effectiveAction.includes("Phản Sát")) setLastPlayerAction(effectiveAction);

        // Resolve target for Black Flash and combat
        let targetObj = selectedTargetId ? combatants.find(c => c.id === selectedTargetId) : undefined;
        if (!targetObj && effectiveAction.includes('-')) {
            const idx = effectiveAction.lastIndexOf('-');
            const tName = effectiveAction.substring(idx + 1).trim();
            targetObj = combatants.find(c => c.name.toLowerCase() === tName.toLowerCase());
        }

        // --- BLACK FLASH LOGIC START ---
        if (knowledgeBase.combatMode === 'offline' && bonusMultiplier === 1 && !options?.blackFlash && effectiveAction !== "Bắt đầu chiến đấu") {
            const playerObj = combatants.find(c => c.id === 'player');
            const ps = getMutableStats(playerObj);
            const ts = getMutableStats(targetObj);
            
            // Điều kiện kích hoạt: HP mục tiêu < 80%
            const isConditionMet = ts && (ts.sinhLuc! / ts.maxSinhLuc! < 0.8);

            if (isConditionMet) {
                // Tỷ lệ = 35% + Combo * 10% + MissCount * 5%
                const currentChance = 0.35 + (ps?.blackFlashCombo || 0) * 0.1 + (ps?.blackFlashMissCount || 0) * 0.05;
                const cappedChance = Math.min(1.0, currentChance);

                if (Math.random() < cappedChance) {
                    // KÍCH HOẠT THÀNH CÔNG
                    const nextMult = Math.min(10, 4 + (ps?.blackFlashCombo || 0));
                    setPotentialBlackFlashMultiplier(nextMult);
                    setBlackFlashPendingAction({ action: effectiveAction, multiplier: nextMult });
                    
                    if (ps) ps.blackFlashMissCount = 0; // Reset số lượt hụt khi thành công
                    
                    setWaitingForBlackFlash(true);
                    setTimeout(() => {
                        setWaitingForBlackFlash(false);
                        setShowBlackFlash(true);
                    }, 2000);
                    return;
                } else {
                    // HỤT KÍCH HOẠT DÙ ĐỦ ĐIỀU KIỆN
                    if (ps) {
                        ps.blackFlashMissCount = Math.min((ps.blackFlashMissCount || 0) + 1, 10);
                        setCombatMessages(p => [...p, createLogEntry(`Hắc Thiểm không xuất hiện (${(cappedChance * 100).toFixed(0)}%). Tỷ lệ tích lũy tăng thêm 5%.`, 'system')]);
                    }
                }
            } else {
                // KHÔNG ĐỦ ĐIỀU KIỆN (HP > 80%) -> Reset MissCount
                if (ps && (ps.blackFlashMissCount || 0) > 0) {
                    ps.blackFlashMissCount = 0;
                    setCombatMessages(p => [...p, createLogEntry(`Mục tiêu sinh lực cao (>80%), tỷ lệ tích lũy Hắc Thiểm đã reset.`, 'system')]);
                }
            }
        }
        // --- BLACK FLASH LOGIC END ---

        setCombatMessages(prev => [...prev, createLogEntry(`\n--------xx  Bắt đầu lượt ${turnNumber} xx----------\n`, 'info')]);
        setTurnNumber(prev => prev + 1);
        const aiConfig = getApiSettings().offlineCombatAiConfig;

        // --- OFFLINE COMBAT LOGIC ---
        if (knowledgeBase.combatMode === 'offline') {
            setIsLoading(true);
            let tempCombatants: Combatant[] = JSON.parse(JSON.stringify(combatants));
            let tempInventory: Item[] = JSON.parse(JSON.stringify(combatInventory));
            
            const isAlly = (id: string) => !knowledgeBase.pendingCombat?.opponentIds.includes(id);

            const applyEffectAsync = async (effectData: { effect: OfflineCombatEffect, tier?: ProficiencyTier, customBasePower?: number }, source: Combatant, all: Combatant[], initial?: Combatant, count: number = 1, forceNpcMult: number = 1) => {
                let targets: Combatant[] = [];
                const isP = isAlly(source.id);
                const sStats = getMutableStats(source);
                const sType = isP ? (source.id === 'player' ? 'player' : (knowledgeBase.combatCompanionIds.includes(source.id) ? 'ally' : 'helper')) : 'enemy';
                const { effect, tier, customBasePower } = effectData;
                if (!sStats) return all;

                if (effect.target === 'single_enemy') {
                    if (initial && (isP ? !isAlly(initial.id) : isAlly(initial.id))) targets.push(initial);
                    else { const pt = all.filter(c => (isP ? !isAlly(c.id) : isAlly(c.id)) && (getMutableStats(c)?.sinhLuc ?? 0) > 0); if (pt.length > 0) targets.push(pt[0]); }
                } else if (effect.target === 'all_enemies') targets = all.filter(c => isP ? !isAlly(c.id) : isAlly(c.id));
                else if (effect.target === 'self') targets.push(source);
                else if (effect.target === 'single_ally' || effect.target === 'lowest_hp_ally') { if (initial && (isP === isAlly(initial.id))) targets.push(initial); else targets.push(source); }
                else if (effect.target === 'all_allies') targets = all.filter(c => isP === isAlly(c.id));
                else if (effect.target === 'single_dead_ally') { const da = all.find(c => (isP === isAlly(c.id)) && (getMutableStats(c)?.sinhLuc ?? 1) <= 0); if (da) targets.push(da); }

                targets = targets.filter(t => effect.type === 'REVIVE' || (getMutableStats(t)?.sinhLuc ?? 0) > 0);
                const pColor = isP ? '#fbbf24' : '#ef4444';
                if (targets.length > 0) await Promise.all(targets.map(t => triggerProjectile(source.id, t.id, pColor, count)));

                targets.forEach(target => {
                    const tStats = getMutableStats(target); if (!tStats) return;
                    if (effect.type === 'DAMAGE_HP') {
                        if (hasEffect(source, 'BLIND') && Math.random() > 0.5) { setCombatMessages(p => [...p, createLogEntry(`${source.name} bị Mù, trượt ${target.name}!`, sType)]); triggerFloatingText(target.id, "Miss", "miss"); return; }
                        let dmg = effect.value !== undefined ? effect.value : (customBasePower || effect.basePower || 0) + (sStats.sucTanCong || 0);
                        let mult = (hasEffect(source, 'HASTE') ? 1.5 : 1) * (hasEffect(source, 'SLOW') ? 0.5 : 1) * (source.id === 'player' ? bonusMultiplier : forceNpcMult);
                        dmg = Math.floor(dmg * mult);
                        if (hasEffect(target, 'PROTECT')) dmg = Math.floor(dmg * 0.5);
                        const cSh = tStats.activeStatusEffects?.find(e => e.specialEffects.some(s => s.startsWith('COUNTER_SHIELD:')));
                        if (cSh) { const rP = parseInt(cSh.specialEffects.find(s => s.startsWith('COUNTER_SHIELD:'))?.split(':')[1] || '0'); dmg = Math.floor(dmg * (1 - rP / 100)); }
                        tStats.sinhLuc = Math.max(0, (tStats.sinhLuc || 0) - dmg);
                        triggerShake(target.id);
                        if (mult >= 3) { triggerFloatingText(target.id, "HẮC THIỂM!", "crit"); setCombatMessages(p => [...p, createLogEntry(`HẮC THIỂM x${mult.toFixed(0)}!! ${source.name} gây ${dmg} sát thương lên ${target.name}.`, sType)]); }
                        else { triggerFloatingText(target.id, `-${dmg}`, "damage"); setCombatMessages(p => [...p, createLogEntry(`${source.name} gây ${dmg} sát thương lên ${target.name}.`, sType)]); }
                    } else if (effect.type === 'HEAL_HP' || effect.type === 'HEAL_MP') {
                        const isHp = effect.type === 'HEAL_HP'; const stat = isHp ? 'sinhLuc' : 'linhLuc'; const max = isHp ? 'maxSinhLuc' : 'maxLinhLuc';
                        let heal = effect.value !== undefined ? effect.value : (customBasePower || effect.basePower || 0) + (sStats.sucTanCong || 0) + (effect.percentage && isHp ? Math.floor(sStats.maxSinhLuc! * effect.percentage / 100) : 0);
                        const old = tStats[stat] || 0; (tStats as any)[stat] = Math.min(tStats[max] || old, old + heal);
                        triggerFloatingText(target.id, `+${(tStats[stat] || 0) - old}`, isHp ? "heal" : "info");
                        setCombatMessages(p => [...p, createLogEntry(`${source.name} hồi ${(tStats[stat] || 0) - old} ${isHp ? 'HP' : 'MP'} cho ${target.name}.`, sType)]);
                    }
                });
                setCombatants([...all]); return all;
            };

            const playerObj = tempCombatants.find(c => c.id === 'player') as any;
            const allAllies = tempCombatants.filter(c => isAlly(c.id));
            const allEnemies = tempCombatants.filter(c => !isAlly(c.id));
            const turnOrder = [...allAllies, ...allEnemies].sort((a,b) => (hasEffect(b, 'HASTE') ? 1 : 0) - (hasEffect(a, 'HASTE') ? 1 : 0));

            for(const actor of turnOrder) {
                const aStats = getMutableStats(actor); if (!aStats || (aStats.sinhLuc ?? 0) <= 0) continue;
                const aType = isAlly(actor.id) ? (actor.id === 'player' ? 'player' : (knowledgeBase.combatCompanionIds.includes(actor.id) ? 'ally' : 'helper')) : 'enemy';
                
                const isActorAlly = isAlly(actor.id);
                const currentEnemies = isActorAlly ? allEnemies : allAllies; 
                const currentAlliesList = isActorAlly ? allAllies : allEnemies;

                if(hasEffect(actor, 'SLEEP')){ setCombatMessages(p=>[...p, createLogEntry(`${actor.name} đang ngủ say!`, aType)]); continue; }
                
                // --- ADDED: NPC Hắc Thiểm Logic ---
                let currentNpcMultiplier = 1;
                if (actor.id !== 'player') {
                    const actorHpRatio = (aStats.sinhLuc || 0) / (aStats.maxSinhLuc || 1);
                    if (actorHpRatio < 0.4 && Math.random() < 0.15) {
                        currentNpcMultiplier = 3;
                        triggerFloatingText(actor.id, "NPC HẮC THIỂM!", "crit");
                        setCombatMessages(p => [...p, createLogEntry(`[Bùng phát] ${actor.name} rơi vào trạng thái cực hạn, bộc phát Hắc Thiểm!`, 'info')]);
                    }
                }
                
                // MỚI: Linh lực bộc phát - tốn 8% max MP
                const manaBurstCost = Math.ceil((aStats.maxLinhLuc || 0) * 0.08);

                if (actor.id === 'player') {
                    if (effectiveAction.includes("Phản Sát")) continue;
                    setCombatMessages(p=>[...p, createLogEntry(`${playerObj.name} thực hiện: "${effectiveAction}"`, 'player')]);
                    let processed = false;
                    let cmd = effectiveAction.trim();
                    let targetFromAction: Combatant | undefined = undefined;

                    if (effectiveAction.includes('-')) {
                         const idx = effectiveAction.lastIndexOf('-');
                         const targetName = effectiveAction.substring(idx + 1).trim();
                         cmd = effectiveAction.substring(0, idx).trim();
                         targetFromAction = tempCombatants.find(c => c.name.toLowerCase() === targetName.toLowerCase());
                    }

                    const skData = (() => {
                        const ps = knowledgeBase.playerSkills.find(s => s.name === cmd); if (ps?.effect) return { effect: ps.effect, tier: ps.proficiencyTier || 'Sơ Nhập' };
                        const os = GameTemplates.COMBAT_MODE_SKILLS.find(s => s.name === cmd); if (os) return { effect: os.effect, tier: 'Sơ Nhập' as ProficiencyTier };
                        return null;
                    })();

                    if (skData) {
                        if ((aStats.linhLuc ?? 0) >= manaBurstCost) {
                            if(hasEffect(playerObj, 'SILENCE')) setCombatMessages(p=>[...p, createLogEntry(`${playerObj.name} bị Câm Lặng!`, 'player')]);
                            else {
                                aStats.linhLuc! -= manaBurstCost;
                                const { finalBasePower, tierLabel } = calculateSkillEffectiveness({ effect: skData.effect } as any, skData.tier, aStats.maxLinhLuc || 0);
                                const totalPower = finalBasePower + manaBurstCost; // Sát thương cộng thêm = MP mất đi
                                setCombatMessages(p => [...p, createLogEntry(`Linh lực bộc phát! ${playerObj.name} tiêu hao ${manaBurstCost} MP để dùng "${cmd}" ${tierLabel}.`, 'player')]);
                                tempCombatants = await applyEffectAsync({ effect: skData.effect, tier: skData.tier, customBasePower: totalPower }, playerObj, tempCombatants, targetFromAction || (selectedTargetId ? tempCombatants.find(c => c.id === selectedTargetId) : undefined), bonusMultiplier);
                            }
                        } else {
                            setCombatMessages(p=>[...p, createLogEntry(`Không đủ linh lực bộc phát (Cần ${manaBurstCost} MP).`, 'player')]);
                        }
                        processed = true;
                    }
                    if (!processed) {
                        const target = targetFromAction || (selectedTargetId ? tempCombatants.find(c => c.id === selectedTargetId) : currentEnemies.find(e => (getMutableStats(e)?.sinhLuc ?? 0) > 0));
                        if (target) { setCombatMessages(p=>[...p, createLogEntry(`${playerObj.name} tấn công ${target.name}.`, 'player')]); tempCombatants = await applyEffectAsync({ effect: { type: 'DAMAGE_HP', basePower: 0, target: 'single_enemy' } }, playerObj, tempCombatants, target, bonusMultiplier); }
                    }
                } else {
                    const getAIAction = () => {
                        const wounded = [...currentAlliesList].filter(a => (getMutableStats(a)?.sinhLuc ?? 0) > 0).sort((a, b) => (getMutableStats(a)!.sinhLuc!/getMutableStats(a)!.maxSinhLuc!) - (getMutableStats(b)!.sinhLuc!/getMutableStats(b)!.maxSinhLuc!));
                        // Rule: Heal only if target HP < 50%
                        if (wounded.length > 0 && getMutableStats(wounded[0])!.sinhLuc! / getMutableStats(wounded[0])!.maxSinhLuc! < 0.5) {
                            if (aStats.linhLuc! >= manaBurstCost && !hasEffect(actor, 'SILENCE')) return { action: 'skill', skillName: 'combat Trị Liệu Thuật', target: wounded[0] };
                        }

                        const tp = aiConfig.aiLogicMode === 'simple' ? (isActorAlly ? aiConfig.simpleAllyTactic : aiConfig.simpleEnemyTargetPriority) : (isActorAlly ? aiConfig.advancedAllyTargetPriority : aiConfig.advancedEnemyTargetPriority);
                        const tgts = findTargets(currentEnemies, tp as any);
                        const canSkill = aStats.linhLuc! >= manaBurstCost && !hasEffect(actor, 'SILENCE');
                        
                        if (canSkill && (actor as any).skills?.length > 0) {
                            const selectedSkill = (actor as any).skills[0];
                            const isHealSkill = selectedSkill.effect?.type === 'HEAL_HP' || selectedSkill.name.toLowerCase().includes('trị liệu');
                            
                            // If trying to use a heal skill but no one is < 50% HP, switch to attack
                            if (isHealSkill) {
                                if (wounded.length > 0 && getMutableStats(wounded[0])!.sinhLuc! / getMutableStats(wounded[0])!.maxSinhLuc! < 0.5) {
                                    return { action: 'skill', skillName: selectedSkill.name, target: wounded[0] };
                                } else {
                                    return (tgts.length > 0) ? { action: 'attack', target: tgts[0] } : { action: 'pass' };
                                }
                            }
                            return (tgts.length > 0) ? { action: 'skill', skillName: selectedSkill.name, target: tgts[0] } : { action: 'pass' };
                        }
                        
                        return (tgts.length > 0) ? { action: 'attack', target: tgts[0] } : { action: 'pass' };
                    };
                    const dec = getAIAction();
                    if (dec.action === 'attack') tempCombatants = await applyEffectAsync({ effect: { type: 'DAMAGE_HP', basePower: 0, target: 'single_enemy' } }, actor, tempCombatants, dec.target, 1, currentNpcMultiplier);
                    else if (dec.action === 'skill') {
                        aStats.linhLuc! -= manaBurstCost;
                        const skillRef = (actor as any).skills?.find((s:any) => s.name === dec.skillName) || GameTemplates.COMBAT_MODE_SKILLS.find(s=>s.name === dec.skillName);
                        const { finalBasePower, tierLabel } = calculateSkillEffectiveness(skillRef || { effect: { type: 'DAMAGE_HP', basePower: 50 } }, 'Sơ Nhập', aStats.maxLinhLuc || 0);
                        const totalPower = finalBasePower + manaBurstCost;
                        setCombatMessages(p=>[...p, createLogEntry(`Linh lực bộc phát! ${actor.name} tiêu hao ${manaBurstCost} MP để dùng "${dec.skillName}".`, aType)]);
                        tempCombatants = await applyEffectAsync({ effect: skillRef?.effect || { type: 'DAMAGE_HP', basePower: 0, target: 'single_enemy' }, customBasePower: totalPower }, actor, tempCombatants, dec.target, 1, currentNpcMultiplier);
                    }
                }
                await delay(TURN_DELAY);
                if (tempCombatants.filter(c => !isAlly(c.id) && (getMutableStats(c)?.sinhLuc ?? 0) > 0).length === 0) { setCombatEnded('victory'); break; }
                if (tempCombatants.filter(c => isAlly(c.id) && (getMutableStats(c)?.sinhLuc ?? 0) > 0).length === 0) { setCombatEnded('defeat'); break; }
            }

            if (options?.blackFlash) {
                const p = tempCombatants.find(c => c.id === 'player');
                if (p) { const s = getMutableStats(p)!; if (options.blackFlash === 'success') s.blackFlashCombo = (s.blackFlashCombo || 0) + 1; else s.blackFlashCombo = 0; }
            }

            setCombatants(tempCombatants); setCombatInventory(tempInventory); setIsLoading(false);
            const enemiesLeft = tempCombatants.filter(c => !isAlly(c.id) && (getMutableStats(c)?.sinhLuc ?? 0) > 0);
            const choices: AiChoice[] = [];
            if (enemiesLeft.length > 0) {
                if (lastPlayerAction) choices.push({ text: "Làm lại hành động trước đó" });
                enemiesLeft.forEach(o => choices.push({ text: `tấn công ${o.name}` }));
                choices.push({ text: "Phòng thủ" }, { text: "Bỏ chạy" });
            }
            setSuggestedActions(choices);
            return;
        }

        // --- ONLINE COMBAT LOGIC ---
        setIsLoading(true);
        try {
            const { response, rawText } = await generateCombatTurn({ ...knowledgeBase, combatants }, effectiveAction, combatMessages.map(m=>m.text), currentPageMessagesLog, previousPageSummaries, lastNarrationFromPreviousPage, (p) => setSentCombatPrompts(prev => [p, ...prev].slice(0, 20)));
            setRawCombatResponses(p => [rawText, ...p].slice(0, 20));
            setCombatMessages(p => [...p, createLogEntry(response.narration, 'system')]);
            setCombatants(prev => {
                const next = JSON.parse(JSON.stringify(prev));
                response.statUpdates.forEach(u => {
                    const t = next.find((c: any) => c.id === u.targetId);
                    if (t) {
                        const s = t.entityType === 'player' ? t : t.stats;
                        if (s) { s[u.stat] = (s[u.stat] || 0) + u.change; if(u.stat === 'sinhLuc') s.sinhLuc = Math.max(0, s.sinhLuc); }
                    }
                });
                return next;
            });
            setSuggestedActions(response.choices); if (response.combatEnd) setCombatEnded(response.combatEnd);
        } catch (e) { setCombatMessages(p => [...p, createLogEntry(`Lỗi: ${e instanceof Error ? e.message : "Lỗi AI"}`, 'info')]); }
        finally { setIsLoading(false); }
    }, [knowledgeBase, combatants, combatMessages, turnNumber, combatInventory, selectedTargetId, triggerProjectile, triggerFloatingText, triggerShake, lastPlayerAction]);

    const handleTargetSelectInternal = useCallback((targetId: string) => {
        const target = combatants.find(c => c.id === targetId);
        if (!target) return;
        
        setSelectedTargetId(prevId => {
            if (prevId === targetId) return null;
            // Thêm dấu " - " trước tên mục tiêu khi chọn
            setCombatInput(prev => `${prev.trim()} - ${target.name}`);
            return targetId;
        });
    }, [combatants]);

    const handleSkillClickToAction = useCallback((skill: Skill) => setCombatInput(skill.name), []);
    const handleItemClickToAction = useCallback((item: Item) => setCombatInput(item.name), []);

    useEffect(() => {
        if (knowledgeBase.pendingCombat) {
            const pC: Combatant = { ...knowledgeBase.playerStats, entityType: 'player', id: 'player', name: knowledgeBase.worldConfig?.playerName || 'Người Chơi' };
            const oC = knowledgeBase.pendingCombat.opponentIds.map(id => knowledgeBase.discoveredNPCs.find(n => n.id === id) || knowledgeBase.discoveredYeuThu.find(y => y.id === id)).filter(Boolean).map(e => ({ ...e, entityType: 'species' in (e as any) ? 'yeuThu' : 'npc' } as Combatant));
            const pA = [...knowledgeBase.wives, ...knowledgeBase.slaves, ...knowledgeBase.prisoners, ...knowledgeBase.discoveredNPCs].filter(c => knowledgeBase.combatCompanionIds.includes(c.id)).map(c => ({ ...c, entityType: (c as any).entityType || 'npc' } as Combatant));
            setCombatants([pC, ...pA, ...oC]); initialActionFired.current = false;
        }
    }, [knowledgeBase.pendingCombat, knowledgeBase.playerStats, knowledgeBase.discoveredNPCs, knowledgeBase.discoveredYeuThu, knowledgeBase.worldConfig?.playerName, knowledgeBase.wives, knowledgeBase.slaves, knowledgeBase.prisoners, knowledgeBase.combatCompanionIds]);

    useEffect(() => { if (combatants.length > 0 && !initialActionFired.current) { initialActionFired.current = true; handleCombatAction("Bắt đầu chiến đấu"); } }, [combatants, handleCombatAction]);

    const handleEndCombatClick = () => {
        const def = combatants.filter((c): c is DefeatedEntity => (c.entityType === 'npc' || c.entityType === 'yeuThu') && (getMutableStats(c)?.sinhLuc ?? 1) <= 0);
        if (combatEnded === 'victory' && def.length > 0) setIsDispositionModalOpen(true); else finalizeCombat({});
    };

    const finalizeCombat = useCallback(async (dispositions: CombatDispositionMap) => {
        setIsProcessingEnd(true);
        const playerCombatant = combatants.find(c => c.entityType === 'player');
        if (!playerCombatant) return;
        const { entityType, id, name, ...ps } = playerCombatant as any;
        const oIds = knowledgeBase.pendingCombat?.opponentIds || [];
        await onCombatEnd({
            outcome: combatEnded!, summary: combatMessages.map(m=>m.text).join('\n'), finalPlayerState: ps, dispositions, opponentIds: oIds, finalInventory: combatInventory,
            finalAlliesStatus: combatants.filter(c => c.id !== 'player' && !oIds.includes(c.id)).map(a => ({ id: a.id, hp: getMutableStats(a)?.sinhLuc ?? 0, mp: getMutableStats(a)?.linhLuc ?? 0 })),
            finalOpponentsStatus: combatants.filter(c => oIds.includes(c.id)).map(o => ({ id: o.id, hp: getMutableStats(o)?.sinhLuc ?? 0, mp: getMutableStats(o)?.linhLuc ?? 0 }))
        });
    }, [combatants, combatEnded, combatMessages, onCombatEnd, combatInventory, knowledgeBase.pendingCombat]);

    const { playerParty, opponents } = useMemo(() => {
        const oIds = new Set(knowledgeBase.pendingCombat?.opponentIds || []);
        return { playerParty: combatants.filter(c => !oIds.has(c.id)), opponents: combatants.filter(c => oIds.has(c.id)) as (NPC | YeuThu)[] };
    }, [combatants, knowledgeBase.pendingCombat]);

    return (
        <>
            <CombatVfxOverlay vfxRef={vfxOverlayRef} floatingTexts={floatingTexts} />
            {showBlackFlash && <BlackFlashGame onComplete={(s) => { setShowBlackFlash(false); if (blackFlashPendingAction) handleCombatAction(blackFlashPendingAction.action, s ? blackFlashPendingAction.multiplier : 1, { blackFlash: s ? 'success' : 'failure' }); setBlackFlashPendingAction(null); }} multiplier={potentialBlackFlashMultiplier} combo={getMutableStats(combatants.find(c => c.id === 'player'))?.blackFlashCombo || 0} />}
            {waitingForBlackFlash && <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm"><h2 className="text-4xl font-black text-white animate-pulse">TÍCH TỤ CHÚ LỰC...</h2></div>}
            {showCounterMinigame && <CounterMinigame onComplete={(score) => { setShowCounterMinigame(false); setCanCounter(false); if (score > 0) { const red = score * 10; setCombatMessages(p => [...p, createLogEntry(`Phản Sát thành công! Giảm ${red}% sát thương.`, 'player')]); setCombatants(prev => prev.map(c => { if (!knowledgeBase.pendingCombat?.opponentIds.includes(c.id)) { const s = getMutableStats(c); if(s) { if(!s.activeStatusEffects) s.activeStatusEffects = []; s.activeStatusEffects.push({ id: `cs-${Date.now()}`, name: `Phản Sát Hộ Thể X${score}`, description: `Giảm ${red}% sát thương.`, type: 'buff', durationTurns: 4, statModifiers: {}, specialEffects: [`COUNTER_SHIELD:${red}`] }); } } return c; })); } else setCombatMessages(p => [...p, createLogEntry('Phản Sát thất bại!', 'player')]); handleCombatAction("Đã Phản Sát"); }} />}
            
            <div className="h-screen w-screen bg-gray-900/95 flex flex-col p-2 sm:p-4 text-gray-100 font-sans relative z-0">
                <header className="mb-2 flex justify-between items-center flex-shrink-0">
                    <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-yellow-500">{VIETNAMESE.combatScreenTitle}</h1>
                    <div className="flex gap-2">
                        <Button onClick={() => setIsPartyModalOpen(true)} size="sm" variant="secondary" className="text-xs">Đổi Đội Hình</Button>
                        <Button onClick={() => setCombatMode(knowledgeBase.combatMode === 'online' ? 'offline' : 'online')} size="sm" variant="secondary" className="text-xs">{knowledgeBase.combatMode === 'online' ? 'Online' : 'Offline'}</Button>
                        {combatEnded && <Button variant="danger" onClick={handleEndCombatClick} isLoading={isProcessingEnd}>Kết Thúc</Button>}
                    </div>
                </header>
                <div className="flex flex-col gap-3 flex-grow overflow-hidden relative">
                    <OpponentStatsPanel opponents={opponents} selectedTargetId={selectedTargetId} onTargetSelect={handleTargetSelectInternal} shakingTargets={shakingTargets} />
                    <div className="flex-grow min-h-0 relative"><CombatLog messages={combatMessages} isLoading={isLoading} onLogClick={() => setIsReaderMode(p => !p)} isReaderMode={isReaderMode} /></div>
                    {!isReaderMode && !combatEnded && (
                        <div className="flex-shrink-0 grid grid-cols-1 lg:grid-cols-3 gap-3">
                            <PlayerCombatPanel party={playerParty} kb={knowledgeBase} selectedTargetId={selectedTargetId} onTargetSelect={handleTargetSelectInternal} onStatusEffectClick={setSelectedStatusEffect} onSkillClick={handleSkillClickToAction} onItemClick={handleItemClickToAction} shakingTargets={shakingTargets} />
                            <div className="lg:col-span-2"><CombatInput onAction={handleCombatAction} isLoading={isLoading} suggestions={suggestedActions} input={combatInput} setInput={setCombatInput} canCounter={canCounter} onCounterClick={() => setShowCounterMinigame(true)} /></div>
                        </div>
                    )}
                </div>
                {isProcessingEnd && combatEnded === 'victory' && <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-20"><h2 className="text-5xl font-bold text-green-400">Chiến Thắng!</h2><p className="mt-4 text-3xl font-mono text-white">{victoryCountdown}s</p></div>}
            </div>

            {isDispositionModalOpen && <PostCombatDecisionModal isOpen={isDispositionModalOpen} onClose={() => setIsDispositionModalOpen(false)} defeatedEntities={combatants.filter((c): c is DefeatedEntity => (c.entityType === 'npc' || c.entityType === 'yeuThu') && (getMutableStats(c)?.sinhLuc ?? 1) <= 0)} onConfirm={(d) => { setIsDispositionModalOpen(false); finalizeCombat(d); }} isLoading={isProcessingEnd} />}
            {isPartyModalOpen && (
                <CompanionSelectionForCombatModal
                    isOpen={isPartyModalOpen}
                    onClose={() => setIsPartyModalOpen(false)}
                    knowledgeBase={knowledgeBase}
                    onSave={handlePartyChange}
                    initialSelection={combatants.map(c => c.id).filter(id => id !== 'player' && !knowledgeBase.pendingCombat?.opponentIds.includes(id))}
                />
            )}
            {showDebugPanel && <CombatDebugPanel sentPrompts={sentCombatPrompts} rawResponses={rawCombatResponses} onClose={() => setShowDebugPanel(false)} />}
        </>
    );
};

export default CombatScreen;