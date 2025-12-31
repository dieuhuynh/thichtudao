
import { KnowledgeBase, YeuThu, PlayerStats } from '../types';
import { YEU_THU_TIERED_DATABASE, YeuThuDataEntry } from '../database/yeuThuTieredData';
import { calculateRealmBaseStats } from './statsCalculationUtils';
import { DEFAULT_MORTAL_STATS, SUB_REALM_NAMES } from '../constants';
import * as GameTemplates from '../templates';

/**
 * Selects a few relevant YeuThu from the database based on location.
 */
export const getRelevantYeuThuForLocation = (
    locationType: string | undefined
): YeuThuDataEntry[] => {
    let relevantTypes: string[] = [];
    
    switch (locationType) {
        case GameTemplates.LocationType.FOREST:
            relevantTypes = ["Forest", "Mountain"];
            break;
        case GameTemplates.LocationType.MOUNTAIN:
            relevantTypes = ["Mountain", "Cave", "Sky"];
            break;
        case GameTemplates.LocationType.RIVER_LAKE:
            relevantTypes = ["Water", "Swamp"];
            break;
        case GameTemplates.LocationType.CAVE:
        case GameTemplates.LocationType.DUNGEON:
            relevantTypes = ["Cave", "Mountain", "Void"];
            break;
        case GameTemplates.LocationType.CAPITAL:
        case GameTemplates.LocationType.CITY:
            relevantTypes = ["Capital", "Palace"];
            break;
        default:
            relevantTypes = ["Forest", "Mountain"];
    }

    // Filter candidates
    const candidates = YEU_THU_TIERED_DATABASE.filter(yt => 
        yt.environments.some(env => relevantTypes.includes(env))
    );
    
    // Shuffle and pick 5
    const shuffled = [...candidates].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 5);
};

/**
 * THE SECRETARY: Generates a full YeuThu object from DB with calculated stats.
 * NEW: Includes logic to scale the beast realm based on the player's realm.
 */
export const generateYeuThuFromDB = (
    name: string,
    kb: KnowledgeBase,
    context?: { groupSize?: number }
): YeuThu | null => {
    const dbEntry = YEU_THU_TIERED_DATABASE.find(
        entry => entry.name.toLowerCase() === name.toLowerCase()
    );

    if (!dbEntry) return null;

    const groupSize = context?.groupSize || 1;
    let rank = dbEntry.rank;
    let realm = "Yêu Quái"; // Default realm name if not cultivation
    let stats: Partial<PlayerStats> = { ...DEFAULT_MORTAL_STATS };

    if (kb.worldConfig?.isCultivationEnabled && kb.worldConfig.yeuThuRealmSystem) {
        const yeuThuRealmList = kb.worldConfig.yeuThuRealmSystem.split(' - ').map(s => s.trim());
        const playerRealmList = kb.realmProgressionList || [];
        
        // --- NEW SCALE LOGIC (Sub-realm based) START ---

        // 1. Get Player's Realm details (major and sub-realm indices)
        let playerMajorRealmIndex = -1;
        let playerSubRealmIndex = -1;

        if (playerRealmList.length > 0) {
            const playerRealmStr = kb.playerStats.realm;
            // Sort to match longest names first (e.g., "Hợp Thể" before "Hợp")
            const sortedPlayerRealms = [...playerRealmList].sort((a, b) => b.length - a.length);
            const playerMajorRealm = sortedPlayerRealms.find(r => playerRealmStr.startsWith(r));

            if (playerMajorRealm) {
                playerMajorRealmIndex = playerRealmList.indexOf(playerMajorRealm);
                const subRealmStr = playerRealmStr.substring(playerMajorRealm.length).trim();
                playerSubRealmIndex = SUB_REALM_NAMES.indexOf(subRealmStr as any);
                if (playerSubRealmIndex === -1) playerSubRealmIndex = 0; // Default to first sub-realm if parsing fails
            }
        }

        // 2. Determine Beast's initial target realm from its rank
        let beastTargetMajorIndex = Math.min(rank - 1, yeuThuRealmList.length - 1);
        const beastTargetSubIndex = Math.floor(Math.random() * 4); // 0 to 3 (Nhất Trọng to Tứ Trọng) for variety

        // 3. Apply group debuff (weaker by one major realm tier)
        if (groupSize > 1) {
            beastTargetMajorIndex = Math.max(0, beastTargetMajorIndex - 1);
        }

        // 4. Calculate Max Allowed Realm (+2 sub-realms from player) and Cap the beast's realm
        let finalMajorIndex = beastTargetMajorIndex;
        let finalSubIndex = beastTargetSubIndex;

        if (playerMajorRealmIndex !== -1 && playerSubRealmIndex !== -1) {
            const maxAllowedTotalIndex = (playerMajorRealmIndex * 10) + playerSubRealmIndex + 2;
            const beastTotalIndex = (beastTargetMajorIndex * 10) + beastTargetSubIndex;

            if (beastTotalIndex > maxAllowedTotalIndex) {
                finalMajorIndex = Math.floor(maxAllowedTotalIndex / 10);
                finalSubIndex = maxAllowedTotalIndex % 10;
            }
        }

        // 5. Finalize beast realm string and calculate stats
        finalMajorIndex = Math.min(finalMajorIndex, yeuThuRealmList.length - 1);
        finalSubIndex = Math.min(finalSubIndex, SUB_REALM_NAMES.length - 1);

        if (finalMajorIndex >= 0) {
            realm = `${yeuThuRealmList[finalMajorIndex]} ${SUB_REALM_NAMES[finalSubIndex]}`;

            // Calculate stats based on the capped realm.
            // We map the YeuThu realm index back to the player's main realm list index for stat calculation.
            const statCalcMajorRealmIndex = Math.min(finalMajorIndex, playerRealmList.length - 1);
            const statCalcMajorRealmName = playerRealmList[statCalcMajorRealmIndex] || playerRealmList[0];
            const statCalcFullRealmString = `${statCalcMajorRealmName} ${SUB_REALM_NAMES[finalSubIndex]}`;
            
            const baseStats = calculateRealmBaseStats(
                statCalcFullRealmString, 
                playerRealmList, 
                kb.currentRealmBaseStats
            );
            stats = {
                ...baseStats,
                maxSinhLuc: baseStats.baseMaxSinhLuc,
                maxLinhLuc: baseStats.baseMaxLinhLuc,
                sucTanCong: baseStats.baseSucTanCong,
                maxKinhNghiem: baseStats.baseMaxKinhNghiem,
                sinhLuc: baseStats.baseMaxSinhLuc,
                linhLuc: baseStats.baseMaxLinhLuc,
            };
        }
        // --- NEW SCALE LOGIC END ---
    }

    return {
        id: `yeuthu-db-${dbEntry.id}-${Date.now()}`,
        name: dbEntry.name,
        species: dbEntry.name, // Species can be the same as name for DB entries
        description: dbEntry.description,
        isHostile: true, // DB monsters are hostile by default
        realm: realm,
        stats: stats,
        skills: [], // Can be expanded to include skills from DB
        locationId: kb.currentLocationId,
    };
};
