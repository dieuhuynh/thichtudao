
import { KnowledgeBase, GameMessage, GameLocation, VectorMetadata } from '../../types';
import * as GameTemplates from '../../templates';
import { handleLocationEntryEvents } from '../locationEvents';
import { formatLocationForEmbedding } from '../ragUtils';
// FIX: Moved imports for map constants here as they are used by applyAutoLayout.
import { MAP_CONFIG, MAP_SIZES } from '../../components/gameplay/map/mapConstants';
import { diceCoefficient, normalizeStringForComparison } from '../questUtils';

// Helper function for fuzzy matching location IDs by normalizing their name part.
const normalizeForIdComparison = (str: string): string => {
    if (!str) return '';
    return str
        .toLowerCase()
        // Decompose accented letters into base letters and combining marks
        .normalize("NFD")
        // Remove combining diacritical marks
        .replace(/[\u0300-\u036f]/g, "")
        // Special case for the letter 'đ'
        .replace(/đ/g, "d")
        // Remove all non-alphanumeric characters (spaces, numbers)
        // FIX: Changed a-0-9 to a-z0-9 to avoid 'Range out of order' error
        .replace(/[^a-z0-9]/g, '');
};

// --- NEW: Spiral Search Algorithm for finding unoccupied coordinates ---

/**
 * Checks if a given coordinate is too close to any existing location.
 * @param x The x-coordinate to check.
 * @param y The y-coordinate to check.
 * @param existingCoords An array of existing coordinates.
 * @param minDistance The minimum allowed distance.
 * @returns True if the coordinate is free, false otherwise.
 */
const isCoordinateFree = (
    x: number,
    y: number,
    existingCoords: { x: number; y: number }[],
    minDistance: number
): boolean => {
    for (const coord of existingCoords) {
        const distance = Math.sqrt(Math.pow(x - coord.x, 2) + Math.pow(y - coord.y, 2));
        if (distance < minDistance) {
            return false; // Too close
        }
    }
    return true; // The spot is free
};

/**
 * Finds an unoccupied coordinate on the map using a spiral search pattern.
 * @param existingCoords An array of existing location coordinates.
 * @param startX The initial x-coordinate to start searching from.
 * @param startY The initial y-coordinate to start searching from.
 * @returns An object with the new { x, y } coordinates.
 */
const findUnoccupiedCoordinates = (
    existingCoords: { x: number; y: number }[],
    startX: number,
    startY: number
): { x: number; y: number } => {
    const { MIN_DISTANCE_BETWEEN_LOCATIONS, SPIRAL_SEARCH_STEP, SPIRAL_SEARCH_MAX_ITERATIONS } = MAP_CONFIG;
    const { SVG_VIEWBOX_WIDTH, SVG_VIEWBOX_HEIGHT } = MAP_SIZES;

    // Check if the starting point itself is free
    if (isCoordinateFree(startX, startY, existingCoords, MIN_DISTANCE_BETWEEN_LOCATIONS)) {
        return { x: startX, y: startY };
    }

    let x = 0, y = 0, dx = 0, dy = -1;
    let steps = 1, turn = 1, leg = 0;

    for (let i = 0; i < SPIRAL_SEARCH_MAX_ITERATIONS; i++) {
        const currentX = startX + x * SPIRAL_SEARCH_STEP;
        const currentY = startY + y * SPIRAL_SEARCH_STEP;

        // Check if the point is within bounds and free
        if (currentX > 0 && currentX < SVG_VIEWBOX_WIDTH && currentY > 0 && currentY < SVG_VIEWBOX_HEIGHT) {
            if (isCoordinateFree(currentX, currentY, existingCoords, MIN_DISTANCE_BETWEEN_LOCATIONS)) {
                return { x: currentX, y: currentY };
            }
        }

        // Move to the next point in the spiral
        x += dx;
        y += dy;
        leg++;

        if (leg === steps) {
            leg = 0;
            turn++;
            // Rotate direction
            const temp = dx;
            dx = -dy;
            dy = temp;
            if (turn % 2 === 0) {
                steps++;
            }
        }
    }

    console.warn("Spiral search reached max iterations. Placing at a random fallback position.");
    // Fallback if spiral fails: return a random position
    return {
        x: startX + (Math.random() - 0.5) * 100,
        y: startY + (Math.random() - 0.5) * 100,
    };
};


export const processMainLocation = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; newVectorMetadata?: VectorMetadata } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    let newVectorMetadata: VectorMetadata | undefined = undefined;

    const name = tagParams.name;
    const description = tagParams.description;
    const locationType = tagParams.locationType as GameTemplates.LocationTypeValues | undefined;

    if (!name || !description) {
        console.warn("MAINLOCATION: Missing name or description.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    if (!newKb.discoveredLocations.find(l => l.name === name)) {
        let mapX = tagParams.mapX ? parseInt(tagParams.mapX, 10) : undefined;
        let mapY = tagParams.mapY ? parseInt(tagParams.mapY, 10) : undefined;
        
        const existingCoords = newKb.discoveredLocations
            .filter(l => l.mapX !== undefined && l.mapY !== undefined)
            .map(l => ({ x: l.mapX!, y: l.mapY! }));

        let startX, startY;
        let correctionMessage: string | null = null;
        
        if (mapX !== undefined && mapY !== undefined && !isNaN(mapX) && !isNaN(mapY)) {
            // AI provided coordinates, use them as the starting point
            startX = mapX;
            startY = mapY;
            if (!isCoordinateFree(startX, startY, existingCoords, MAP_CONFIG.MIN_DISTANCE_BETWEEN_LOCATIONS)) {
                correctionMessage = `AI-provided coordinates for "${name}" (${startX},${startY}) caused a collision. Finding nearest empty spot.`;
            }
        } else {
            // AI did not provide coordinates, use current location as starting point
            const currentLocation = newKb.discoveredLocations.find(l => l.id === newKb.currentLocationId);
            startX = currentLocation?.mapX || MAP_SIZES.SVG_VIEWBOX_WIDTH / 2;
            startY = currentLocation?.mapY || MAP_SIZES.SVG_VIEWBOX_HEIGHT / 2;
             correctionMessage = `AI did not provide coordinates for "${name}". Finding an empty spot near current location.`;
        }

        const finalCoords = findUnoccupiedCoordinates(existingCoords, startX, startY);
        mapX = Math.round(finalCoords.x);
        mapY = Math.round(finalCoords.y);

        if(correctionMessage) {
            console.log(`[MAP-PLACEMENT] ${correctionMessage}`);
        }

        const newLocation: GameLocation = {
            id: `loc-${name.replace(/\s+/g, '-')}-${Date.now()}`,
            name: name,
            description: description,
            isSafeZone: tagParams.isSafeZone?.toLowerCase() === 'true',
            regionId: tagParams.regionId || undefined,
            mapX: mapX,
            mapY: mapY,
            visited: false,
            locationType: locationType && Object.values(GameTemplates.LocationType).includes(locationType) ? locationType : GameTemplates.LocationType.DEFAULT,
        };
        newKb.discoveredLocations.push(newLocation);
        newVectorMetadata = { entityId: newLocation.id, entityType: 'location', text: formatLocationForEmbedding(newLocation) };
        
        systemMessages.push({
            id: 'location-discovered-' + newLocation.id,
            type: 'system',
            content: `Địa điểm mới được khám phá: ${name}.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }

    return { updatedKb: newKb, systemMessages, newVectorMetadata };
};

export const processSubLocation = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; newVectorMetadata?: VectorMetadata; } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    let newVectorMetadata: VectorMetadata | undefined = undefined;

    const name = tagParams.name;
    const description = tagParams.description;
    let parentLocationId = tagParams.parentLocationId;
    const locationType = tagParams.locationType as GameTemplates.AnyLocationType | undefined;

    if (!name || !description || !parentLocationId) {
        console.warn("SUBLOCATION: Missing name, description, or parentLocationId.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    let parentLocation = newKb.discoveredLocations.find(l => l.id === parentLocationId);

    if (!parentLocation) {
        let correctedParentFound = false;
        const aiIdParts = parentLocationId.split('-');
        if (aiIdParts.length > 2) {
            const aiNamePart = aiIdParts.slice(1, -1).join('-');
            const normalizedAiName = normalizeForIdComparison(aiNamePart);
            for (const potentialParent of newKb.discoveredLocations) {
                const existingIdParts = potentialParent.id.split('-');
                if (existingIdParts.length > 2) {
                    const existingNamePart = existingIdParts.slice(1, -1).join('-');
                    const normalizedExistingName = normalizeForIdComparison(existingNamePart);

                    if (normalizedAiName === normalizedExistingName) {
                        const originalIdFromAI = parentLocationId;
                        parentLocationId = potentialParent.id;
                        parentLocation = potentialParent;
                        correctedParentFound = true;
                        console.log(`[DEBUG] Đã tự động sửa lỗi ID của địa điểm cha cho "${name}". ID gốc từ AI: "${originalIdFromAI}", ID đã sửa: "${parentLocationId}".`);
                        break;
                    }
                }
            }
        }
        if (!correctedParentFound) {
            console.warn(`SUBLOCATION: Parent location with ID "${tagParams.parentLocationId}" not found for sub-location "${name}" (fuzzy match also failed).`);
            systemMessages.push({
                id: `parent-id-fail-${Date.now()}`,
                type: 'system',
                content: `[DEBUG] Lỗi tạo địa điểm phụ "${name}": Không tìm thấy địa điểm cha với ID "${tagParams.parentLocationId}", kể cả sau khi đã cố gắng sửa lỗi.`,
                timestamp: Date.now(),
                turnNumber: turnForSystemMessages
            });
            return { updatedKb: newKb, systemMessages };
        }
    }

    if (!newKb.discoveredLocations.find(l => l.name === name && l.parentLocationId === parentLocationId)) {
        const newLocation: GameLocation = {
            id: `loc-${name.replace(/\s+/g, '-')}-${Date.now()}`,
            name: name,
            description: description,
            isSafeZone: tagParams.isSafeZone?.toLowerCase() === 'true',
            parentLocationId: parentLocationId,
            locationType: locationType && (Object.values(GameTemplates.LocationType).includes(locationType as any) || Object.values(GameTemplates.EconomyLocationType).includes(locationType as any) || Object.values(GameTemplates.SubLocationType).includes(locationType as any))
                ? locationType
                : GameTemplates.SubLocationType.OTHER,
        };
        
        // Sub-locations don't get map coordinates, they are accessed via the parent.

        newKb.discoveredLocations.push(newLocation);
        newVectorMetadata = { entityId: newLocation.id, entityType: 'location', text: formatLocationForEmbedding(newLocation) };

        systemMessages.push({
            id: 'sublocation-discovered-' + newLocation.id,
            type: 'system',
            content: `Khu vực mới trong ${parentLocation!.name} được khám phá: ${name}.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }

    return { updatedKb: newKb, systemMessages, newVectorMetadata };
};

export const processLocationUpdate = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; updatedVectorMetadata?: VectorMetadata; } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const name = tagParams.name;
    const newName = tagParams.newName;
    const description = tagParams.description;
    const isSafeZone = tagParams.isSafeZone;
    const mapX = tagParams.mapX;
    const mapY = tagParams.mapY;
    // FIX: Changed type cast to AnyLocationType to allow for all valid location types.
    const locationType = tagParams.locationType as GameTemplates.AnyLocationType | undefined;
    let updatedVectorMetadata: VectorMetadata | undefined = undefined;

    if (!name) {
        console.warn("LOCATION_UPDATE: Missing name.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    const locIndex = newKb.discoveredLocations.findIndex(l => l.name === name);
    if (locIndex > -1) {
        const locToUpdate = newKb.discoveredLocations[locIndex];
        if (newName) locToUpdate.name = newName;
        if (description) locToUpdate.description = description;
        if (isSafeZone !== undefined) locToUpdate.isSafeZone = isSafeZone.toLowerCase() === 'true';
        if (mapX !== undefined && !isNaN(parseInt(mapX,10))) locToUpdate.mapX = parseInt(mapX, 10);
        if (mapY !== undefined && !isNaN(parseInt(mapY,10))) locToUpdate.mapY = parseInt(mapY, 10);
        // FIX: Check against all valid location types (main, sub, economy) to fix type error.
        if (locationType && (
            Object.values(GameTemplates.LocationType).includes(locationType as any) ||
            Object.values(GameTemplates.EconomyLocationType).includes(locationType as any) ||
            Object.values(GameTemplates.SubLocationType).includes(locationType as any)
        )) {
            locToUpdate.locationType = locationType;
        }
        systemMessages.push({
            id: 'location-updated-' + locToUpdate.id,
            type: 'system',
            content: `Thông tin về địa điểm ${name} đã được cập nhật.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
        updatedVectorMetadata = {
            entityId: locToUpdate.id,
            entityType: 'location',
            text: formatLocationForEmbedding(locToUpdate)
        };
    } else {
        console.warn(`LOCATION_UPDATE: Location "${name}" not found.`);
    }

    return { updatedKb: newKb, systemMessages, updatedVectorMetadata };
};

export const processLocationChange = async (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): Promise<{ updatedKb: KnowledgeBase; systemMessages: GameMessage[] }> => {
    let newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    const locationName = tagParams.name;

    if (!locationName) {
        console.warn("LOCATION_CHANGE: Missing location name.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    let targetLocationIndex = newKb.discoveredLocations.findIndex(l => l.name === locationName);

    // --- NEW: AUTO-CREATE SAFETY NET ---
    if (targetLocationIndex === -1) {
        console.log(`[Safety Net] Location "${locationName}" not found. Auto-creating...`);
        const { updatedKb: kbAfterAutoCreate, systemMessages: createMessages } = processMainLocation(newKb, {
            name: locationName,
            description: `Một địa điểm mới được phát hiện trong hành trình: ${locationName}.`,
            locationType: GameTemplates.LocationType.DEFAULT
        }, turnForSystemMessages);
        
        newKb = kbAfterAutoCreate;
        systemMessages.push(...createMessages);
        // Re-find index
        targetLocationIndex = newKb.discoveredLocations.findIndex(l => l.name === locationName);
    }
    // ------------------------------------

    if (targetLocationIndex > -1) {
        const targetLocation = newKb.discoveredLocations[targetLocationIndex];
        const locationChanged = newKb.currentLocationId !== targetLocation.id;
        
        if (locationChanged) {
            newKb.currentLocationId = targetLocation.id;
            systemMessages.push({
                id: 'location-changed-' + targetLocation.id,
                type: 'system',
                content: `Bạn đã di chuyển đến: ${locationName}.`,
                timestamp: Date.now(),
                turnNumber: turnForSystemMessages
            });

            // --- DUNGEON CRAWL MODE ACTIVATION ---
            const DANGEROUS_LOCATION_TYPES: GameTemplates.LocationTypeValues[] = [
                GameTemplates.LocationType.DUNGEON,
                GameTemplates.LocationType.CAVE,
                GameTemplates.LocationType.RUIN,
            ];
            if (targetLocation.locationType && DANGEROUS_LOCATION_TYPES.includes(targetLocation.locationType as any)) {
                // Only start a new crawl if not already in one.
                if (!newKb.dungeonCrawlState?.isActive) {
                    newKb.dungeonCrawlState = {
                        isActive: true,
                        dungeonLocationId: targetLocation.id,
                        dungeonName: targetLocation.name,
                        stage: 'entry', // Player has entered, so start at 'entry' stage
                        startTurn: turnForSystemMessages,
                        objective: `Bạn đã bước vào ${targetLocation.name}. Mục tiêu hiện tại là tìm lối đi sâu hơn.`
                    };
                    systemMessages.push({
                        id: `dungeon-start-${targetLocation.id}`,
                        type: 'system',
                        content: `Bạn đã bắt đầu thám hiểm ${targetLocation.name}!`,
                        timestamp: Date.now(),
                        turnNumber: turnForSystemMessages
                    });
                }
            } else {
                // If moving to a non-dungeon location, ensure dungeon mode is off
                if (newKb.dungeonCrawlState?.isActive) {
                    newKb.dungeonCrawlState = null;
                }
            }
            // --- END DUNGEON CRAWL ACTIVATION ---

            const { updatedKb: kbAfterEvents, systemMessages: eventMessages } = await handleLocationEntryEvents(newKb, targetLocation, turnForSystemMessages);
            newKb = kbAfterEvents;
            systemMessages.push(...eventMessages);
        }
    } else {
        console.warn(`LOCATION_CHANGE: Location "${locationName}" not found in discovered locations.`);
        systemMessages.push({
            id: 'location-change-error-' + Date.now(),
            type: 'system',
            content: `[DEBUG] Lỗi di chuyển: Không tìm thấy địa điểm "${locationName}".`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }

    return { updatedKb: newKb, systemMessages };
};

// FIX: Moved applyAutoLayout function here from gameLogicUtils.ts
/**
 * Applies a Hub-and-Spoke ("Pilgrim's Path") layout to the discovered locations.
 * This ensures that major locations (Hubs) form a spine, and minor locations (Spokes) orbit them.
 * @param kb The KnowledgeBase to modify (will return a new, modified copy).
 * @returns The updated KnowledgeBase with new map coordinates and connections.
 */
export const applyAutoLayout = (kb: KnowledgeBase): KnowledgeBase => {
    const newKb = JSON.parse(JSON.stringify(kb)) as KnowledgeBase;
    
    const mainLocations = newKb.discoveredLocations.filter(l => !l.parentLocationId);

    mainLocations.forEach(loc => {
        loc.connections = [];
    });

    const hubTypes: GameTemplates.LocationTypeValues[] = [
        GameTemplates.LocationType.CAPITAL,
        GameTemplates.LocationType.CITY,
        GameTemplates.LocationType.TOWN,
        GameTemplates.LocationType.SECT_CLAN,
    ];

    const hubs: GameLocation[] = [];
    const spokes: GameLocation[] = [];

    mainLocations.forEach(loc => {
        // FIX: Add type assertion to resolve TypeScript error about incompatible types in `includes`.
        if (loc.locationType && hubTypes.includes(loc.locationType as GameTemplates.LocationTypeValues)) {
            hubs.push(loc);
        } else {
            spokes.push(loc);
        }
    });

    if (hubs.length === 0 && spokes.length > 0) {
        hubs.push(...spokes.splice(0, Math.min(1, spokes.length))); // Start with just one hub if none exist
    }

    // Sort hubs to attempt a logical progression, e.g., by when they were discovered (implicit in array order)
    // or alphabetically. For now, we'll use the default order.

    const startX = 100;
    const startY = MAP_SIZES.SVG_VIEWBOX_HEIGHT / 2;
    const spacingX = 250; 
    const amplitudeY = 150;
    const freq = 0.8;

    hubs.forEach((hub, i) => {
        hub.mapX = startX + i * spacingX;
        hub.mapY = startY + Math.sin(i * freq) * amplitudeY;

        if (i > 0) {
            const prevHub = hubs[i - 1];
            if (prevHub.mapX !== undefined && prevHub.mapY !== undefined) {
                const dist = Math.round(Math.sqrt(Math.pow(hub.mapX - prevHub.mapX, 2) + Math.pow(hub.mapY - prevHub.mapY, 2)));
                const travelTime = Math.max(2, Math.round(dist / 100));

                if (!prevHub.connections) prevHub.connections = [];
                if (!hub.connections) hub.connections = [];

                if (!prevHub.connections.some(c => c.targetLocationId === hub.id)) {
                    prevHub.connections.push({ targetLocationId: hub.id, isDiscovered: true, travelTimeTurns: travelTime });
                }
                if (!hub.connections.some(c => c.targetLocationId === prevHub.id)) {
                    hub.connections.push({ targetLocationId: prevHub.id, isDiscovered: true, travelTimeTurns: travelTime });
                }
            }
        }
    });

    const assignments: Map<string, GameLocation[]> = new Map();
    hubs.forEach(h => assignments.set(h.id, []));

    spokes.forEach(spoke => {
        let nearestHub: GameLocation | null = null;
        let minDistance = Infinity;

        hubs.forEach(hub => {
             if (hub.mapX !== undefined && hub.mapY !== undefined) {
                const dist = Math.sqrt(Math.pow((spoke.mapX || hub.mapX) - hub.mapX, 2) + Math.pow((spoke.mapY || hub.mapY) - hub.mapY, 2));
                if (dist < minDistance) {
                    minDistance = dist;
                    nearestHub = hub;
                }
             }
        });
        
        if (!nearestHub && hubs.length > 0) nearestHub = hubs[hubs.length - 1];

        if (nearestHub) {
            assignments.get(nearestHub.id)?.push(spoke);
        }
    });

    const existingCoords = hubs.map(h => ({ x: h.mapX!, y: h.mapY! }));

    hubs.forEach(hub => {
        const mySpokes = assignments.get(hub.id) || [];
        if (mySpokes.length === 0) return;
        
        const baseRadius = 80;
        const radiusIncrement = 15;
        const actualRadius = baseRadius + (mySpokes.length - 1) * radiusIncrement;

        mySpokes.forEach((spoke, i) => {
            const angleStep = (2 * Math.PI) / mySpokes.length;
            const angle = (Math.PI / 4) + (i * angleStep); // Offset angle to avoid overlapping spine
            
            const spokeX = Math.round((hub.mapX || 0) + actualRadius * Math.cos(angle));
            const spokeY = Math.round((hub.mapY || 0) + actualRadius * Math.sin(angle));

            // FIX: This function is now locally available, resolving the "Cannot find name" error.
            const finalCoords = findUnoccupiedCoordinates(existingCoords, spokeX, spokeY);
            
            spoke.mapX = finalCoords.x;
            spoke.mapY = finalCoords.y;
            existingCoords.push(finalCoords);

             if (!hub.connections) spoke.connections = [];
             if (!spoke.connections) spoke.connections = [];
             
             const dist = Math.round(Math.sqrt(Math.pow(spoke.mapX - (hub.mapX || 0), 2) + Math.pow(spoke.mapY - (hub.mapY || 0), 2)));
             const travelTime = Math.max(1, Math.round(dist / 100));

             if (!hub.connections.some(c => c.targetLocationId === spoke.id)) {
                hub.connections.push({ targetLocationId: spoke.id, isDiscovered: true, travelTimeTurns: travelTime });
             }
             if (!spoke.connections.some(c => c.targetLocationId === hub.id)) {
                hub.connections.push({ targetLocationId: hub.id, isDiscovered: true, travelTimeTurns: travelTime });
             }
        });
    });

    return newKb;
};
