
import { KnowledgeBase, GameMessage, NPC, YeuThu, Skill, PlayerStats } from '../../types';
import { diceCoefficient, normalizeStringForComparison } from '../questUtils';
import { calculateRealmBaseStats } from '../statsCalculationUtils';
import * as GameTemplates from '../../templates';
import { DEFAULT_PLAYER_STATS, VIETNAMESE } from '../../constants';

const SIMILARITY_THRESHOLD = 0.8; // Match if 80% similar

export const processSetCombatStatus = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const status = tagParams.status?.toLowerCase();
    if (status === 'start' || tagParams.value?.toLowerCase() === 'true') { // Added check for legacy "value"
        newKb.playerStats.isInCombat = true;
    } else if (status === 'end' || tagParams.value?.toLowerCase() === 'false') {
        newKb.playerStats.isInCombat = false;
    }
    return { updatedKb: newKb, systemMessages: [] };
};

export const processBeginCombat = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[] } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const opponentIdsStr = tagParams.opponentIds;

    if (!opponentIdsStr) {
        console.warn("BEGIN_COMBAT: Missing opponentIds parameter.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    const opponentNamesOrIds = opponentIdsStr.split(',').map(id => id.trim()).filter(id => id);
    const resolvedOpponentIds: string[] = [];
    const allCombatants: (NPC | YeuThu)[] = [...newKb.discoveredNPCs, ...newKb.discoveredYeuThu];

    opponentNamesOrIds.forEach(nameOrId => {
        // 1. Exact ID match across both lists
        let opponent: (NPC | YeuThu) | undefined = allCombatants.find(c => c.id === nameOrId);
        
        // 2. Exact name match if no ID match
        if (!opponent) {
            opponent = allCombatants.find(c => c.name.toLowerCase() === nameOrId.toLowerCase());
        }

        // 3. Fuzzy name match if still no match
        if (!opponent) {
            let bestMatch: { entity: NPC | YeuThu | null; score: number } = { entity: null, score: 0 };
            const normalizedNameOrId = normalizeStringForComparison(nameOrId);

            allCombatants.forEach(potentialOpponent => {
                const normalizedEntityName = normalizeStringForComparison(potentialOpponent.name);
                const score = diceCoefficient(normalizedNameOrId, normalizedEntityName);
                if (score > bestMatch.score) {
                    bestMatch = { entity: potentialOpponent, score: score };
                }
            });

            if (bestMatch.entity && bestMatch.score >= SIMILARITY_THRESHOLD) {
                console.log(`[BEGIN_COMBAT_FUZZY] Matched "${nameOrId}" to "${bestMatch.entity.name}" with score ${bestMatch.score.toFixed(2)}`);
                opponent = bestMatch.entity;
            }
        }

        // 4. Just-in-Time Generation (Fallback for Ghost NPCs)
        if (!opponent) {
            console.log(`[BEGIN_COMBAT_AUTOGEN] Creating temporary NPC for "${nameOrId}"`);
            
            const playerStats = newKb.playerStats;
            // Scale factor: 0.8 to 1.2 of player stats
            const scale = 0.8 + Math.random() * 0.4;

            // Generate Skills (Attack + Heal)
            const autoSkills: Skill[] = [];
            const skillTemplatesToadd = ['combat Hỏa Cầu Thuật', 'combat Trị Liệu Thuật'];

            skillTemplatesToadd.forEach(templateName => {
                const template = GameTemplates.COMBAT_MODE_SKILLS.find(s => s.name === templateName);
                if (template) {
                    autoSkills.push({
                        id: `auto-skill-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                        name: template.name,
                        description: template.description,
                        skillType: GameTemplates.SkillType.LINH_KI,
                        manaCost: template.mpCost,
                        baseDamage: template.effect.type === 'DAMAGE_HP' ? (template.effect.basePower || 0) : 0,
                        healingAmount: template.effect.type === 'HEAL_HP' ? (template.effect.basePower || 0) : 0,
                        damageMultiplier: 0,
                        healingMultiplier: 0,
                        cooldown: 0,
                        currentCooldown: 0,
                        proficiency: 100,
                        maxProficiency: 100,
                        proficiencyTier: "Sơ Nhập",
                        effect: template.effect,
                        detailedEffect: JSON.stringify(template.effect)
                    });
                }
            });

            // If no fireball found (unlikely), force a basic one
            if (autoSkills.length === 0) {
                autoSkills.push({
                     id: `auto-skill-basic-${Date.now()}`,
                     name: "Tấn công thường",
                     description: "Đòn tấn công cơ bản",
                     skillType: GameTemplates.SkillType.KHAC,
                     manaCost: 0,
                     baseDamage: 10,
                     healingAmount: 0,
                     damageMultiplier: 0,
                     healingMultiplier: 0,
                     detailedEffect: "Gây sát thương nhỏ",
                     effect: { type: 'DAMAGE_HP', target: 'single_enemy', basePower: 10 }
                });
            }

            const generatedNpc: NPC = {
                id: `auto-npc-${nameOrId.replace(/\s+/g, '-')}-${Date.now()}`,
                name: nameOrId,
                description: `Kẻ địch xuất hiện bất ngờ.`,
                gender: 'Không rõ',
                race: 'Nhân Tộc',
                realm: playerStats.realm || 'Phàm Nhân', // Match player realm
                affinity: -50, // Hostile
                tuChat: 'Trung Đẳng',
                stats: {
                    ...DEFAULT_PLAYER_STATS,
                    maxSinhLuc: Math.floor((playerStats.maxSinhLuc || 100) * scale),
                    sinhLuc: Math.floor((playerStats.maxSinhLuc || 100) * scale),
                    maxLinhLuc: Math.floor((playerStats.maxLinhLuc || 50) * scale),
                    linhLuc: Math.floor((playerStats.maxLinhLuc || 50) * scale),
                    sucTanCong: Math.floor((playerStats.sucTanCong || 10) * scale),
                    realm: playerStats.realm
                },
                skills: autoSkills,
                personalityTraits: ['Hung hăng'],
                locationId: newKb.currentLocationId
            };

            // Add to world so it exists for the combat
            newKb.discoveredNPCs.push(generatedNpc);
            opponent = generatedNpc;
            
            systemMessages.push({
                id: `auto-gen-msg-${Date.now()}`,
                type: 'system',
                content: `Hệ thống: Đã phát hiện kẻ địch mới "${nameOrId}" và tự động khởi tạo chỉ số tương đương.`,
                timestamp: Date.now(),
                turnNumber: newKb.playerStats.turn
            });
        }
        
        if (opponent) {
            // --- Recalculate stats if it's an existing NPC to ensure they are combat-ready ---
            if ('personalityTraits' in opponent && opponent.realm) {
                const npc = opponent as NPC;
                const npcRace = npc.race || 'Nhân Tộc';
                const raceSystem = newKb.worldConfig?.raceCultivationSystems.find(rs => rs.raceName === npcRace);
                const progressionList = raceSystem?.realmSystem.split(' - ').map(s => s.trim()) || newKb.realmProgressionList;

                // Only recalculate base if stats are missing or look very wrong (e.g. 0 HP)
                if (!npc.stats || !npc.stats.maxSinhLuc || npc.stats.maxSinhLuc < 10) {
                    const newBaseStats = calculateRealmBaseStats(
                        npc.realm,
                        progressionList,
                        newKb.currentRealmBaseStats
                    );
                    npc.stats = {
                        ...npc.stats,
                        ...newBaseStats,
                        maxSinhLuc: newBaseStats.baseMaxSinhLuc,
                        maxLinhLuc: newBaseStats.baseMaxLinhLuc,
                        sucTanCong: newBaseStats.baseSucTanCong,
                        maxKinhNghiem: newBaseStats.baseMaxKinhNghiem,
                    };
                }
                
                // Heal to full before combat starts
                if (npc.stats) {
                    npc.stats.sinhLuc = npc.stats.maxSinhLuc;
                    npc.stats.linhLuc = npc.stats.maxLinhLuc;
                }
            }

            resolvedOpponentIds.push(opponent.id);
        }
    });
    
    const surrenderedNpcIds = tagParams.surrenderedNpcIds?.split(',').map(id => id.trim()).filter(id => id) || [];

    if (resolvedOpponentIds.length > 0) {
        newKb.pendingCombat = {
            opponentIds: resolvedOpponentIds,
            surrenderedNpcIds: surrenderedNpcIds,
        };
    } else {
        console.warn("BEGIN_COMBAT: No valid opponents found even after auto-generation attempt.");
    }
    
    return { updatedKb: newKb, systemMessages };
};
