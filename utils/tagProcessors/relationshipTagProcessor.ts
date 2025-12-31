
import { KnowledgeBase, GameMessage, NPC, Wife, Slave, Prisoner, Master, VectorMetadata } from '../../types';
import { formatPersonForEmbedding } from '../ragUtils';
import { diceCoefficient, normalizeStringForComparison } from '../questUtils';

const SIMILARITY_THRESHOLD = 0.8;

const findEntityByName = (kb: KnowledgeBase, name: string): { entity: NPC | Wife | Slave | Prisoner | Master | null, type: string | null } => {
    if (!name) return { entity: null, type: null };
    
    // Prioritize explicit ID matches if user/AI uses them
    // ...

    const allEntities: { entity: NPC | Wife | Slave | Prisoner | Master, type: string }[] = [
        ...kb.discoveredNPCs.map(e => ({ entity: e, type: 'npc' })),
        ...kb.wives.map(e => ({ entity: e, type: 'wife' })),
        ...kb.slaves.map(e => ({ entity: e, type: 'slave' })),
        ...kb.prisoners.map(e => ({ entity: e, type: 'prisoner' })),
    ];
    if (kb.master) {
        allEntities.push({ entity: kb.master, type: 'master' });
    }

    let bestMatch = { entity: null as any, type: null as string | null, score: 0 };
    const normalizedName = normalizeStringForComparison(name);

    allEntities.forEach(item => {
        const score = diceCoefficient(normalizedName, normalizeStringForComparison(item.entity.name));
        if (score > bestMatch.score) {
            bestMatch = { entity: item.entity, type: item.type, score };
        }
    });

    if (bestMatch.entity && bestMatch.score >= SIMILARITY_THRESHOLD) {
        return { entity: bestMatch.entity, type: bestMatch.type };
    }
    
    return { entity: null, type: null };
};

export const processRelationshipUpdate = (
    currentKb: KnowledgeBase,
    tagParams: Record<string, string>,
    turnForSystemMessages: number
): { updatedKb: KnowledgeBase; systemMessages: GameMessage[]; updatedVectorMetadata?: VectorMetadata; } => {
    const newKb = JSON.parse(JSON.stringify(currentKb)) as KnowledgeBase;
    const systemMessages: GameMessage[] = [];
    let updatedVectorMetadata: VectorMetadata | undefined = undefined;

    const sourceName = tagParams.sourceName || tagParams.source; // "Nguyễn Văn A"
    const targetName = tagParams.targetName || tagParams.target; // "Nguyễn Thị B"
    const relType = tagParams.type; // "Cha", "Sư phụ", "Kẻ thù"
    const action = tagParams.action || 'add'; // "add" or "remove"

    if (!sourceName || !targetName || !relType) {
        console.warn("RELATIONSHIP_UPDATE: Missing required parameters.", tagParams);
        return { updatedKb: newKb, systemMessages };
    }

    // 1. Find Source Entity
    const { entity: sourceEntity, type: sourceType } = findEntityByName(newKb, sourceName);
    if (!sourceEntity) {
        console.warn(`RELATIONSHIP_UPDATE: Source entity "${sourceName}" not found.`);
        return { updatedKb: newKb, systemMessages };
    }

    // 2. Find Target Entity (Optional: If not found, we can still add a text-only relationship, but ideally we link IDs)
    // If target is "Player", we handle differently or just use a special ID? 
    // Actually, usually this tag is for NPC-NPC relationships. Player relationships are handled via `relationshipToPlayer` field.
    // But we can allow NPC -> Player relationships here too for display.
    
    let targetId = '';
    let finalTargetName = targetName;
    
    if (targetName.toLowerCase() === 'player' || targetName.toLowerCase() === 'người chơi' || targetName.toLowerCase() === newKb.worldConfig?.playerName?.toLowerCase()) {
        targetId = 'player';
        finalTargetName = newKb.worldConfig?.playerName || 'Người Chơi';
    } else {
        const { entity: targetEntity } = findEntityByName(newKb, targetName);
        if (targetEntity) {
            targetId = targetEntity.id;
            finalTargetName = targetEntity.name;
        } else {
             // If target not found, we generate a dummy ID or just leave it empty/abstract
             // For now, let's support abstract relationships (e.g. "Cha của hắn là một Tiên Đế (chưa gặp)")
             targetId = `abstract-${targetName.replace(/\s+/g, '-')}`;
        }
    }

    // 3. Initialize relationships array if missing
    if (!sourceEntity.relationships) {
        sourceEntity.relationships = [];
    }

    if (action === 'add' || action === 'update') {
        // Remove existing relationship with same target if exists to overwrite
        sourceEntity.relationships = sourceEntity.relationships.filter(r => r.targetId !== targetId && r.targetName !== finalTargetName);
        
        sourceEntity.relationships.push({
            targetId: targetId,
            targetName: finalTargetName,
            type: relType,
            note: tagParams.note
        });
        
        systemMessages.push({
            id: `rel-update-${Date.now()}`,
            type: 'system',
            content: `Mối quan hệ mới: ${sourceEntity.name} là ${relType} của ${finalTargetName}.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });

    } else if (action === 'remove') {
        sourceEntity.relationships = sourceEntity.relationships.filter(r => r.targetId !== targetId && r.targetName !== finalTargetName);
        
        systemMessages.push({
            id: `rel-remove-${Date.now()}`,
            type: 'system',
            content: `Mối quan hệ giữa ${sourceEntity.name} và ${finalTargetName} đã chấm dứt.`,
            timestamp: Date.now(),
            turnNumber: turnForSystemMessages
        });
    }
    
    // 4. Update RAG Vector
    updatedVectorMetadata = {
        entityId: sourceEntity.id,
        entityType: sourceType as any, 
        text: formatPersonForEmbedding(sourceEntity) // Ensure formatPersonForEmbedding includes relationships
    };

    return { updatedKb: newKb, systemMessages, updatedVectorMetadata };
};
