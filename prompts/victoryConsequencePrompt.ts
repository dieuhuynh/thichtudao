
import { KnowledgeBase, CombatEndPayload, NPC, YeuThu, ItemCategoryValues, TU_CHAT_TIERS, GameMessage } from '../types';
import * as GameTemplates from '../templates';
import { STAT_POINT_VALUES, SPECIAL_EFFECT_KEYWORDS, WEAPON_TYPES_FOR_VO_Y } from '../constants';
import { CONG_PHAP_GRADES, LINH_KI_CATEGORIES, LINH_KI_ACTIVATION_TYPES, PROFESSION_GRADES } from '../templates';

// A local type to safely add entityType
// FIX: Changed to a discriminated union to allow for proper type narrowing.
type DefeatedEntity = (NPC & { entityType: 'npc' }) | (YeuThu & { entityType: 'yeuThu' });

export const generateVictoryConsequencePrompt = (
    kb: KnowledgeBase, 
    combatResult: CombatEndPayload,
    currentPageMessagesLog: string,
    previousPageSummaries: string[],
    lastNarrationFromPreviousPage?: string
): string => {
    const { summary, dispositions, opponentIds } = combatResult;

    const allDefeatedEntities: DefeatedEntity[] = opponentIds
        .map(id => 
            (kb.discoveredNPCs.find(n => n.id === id) as NPC | undefined) || 
            (kb.discoveredYeuThu.find(y => y.id === id) as YeuThu | undefined)
        )
        .filter((e): e is NPC | YeuThu => e !== undefined)
        .map((e): DefeatedEntity => ({ ...e, entityType: 'species' in e ? 'yeuThu' : 'npc' } as DefeatedEntity)); // Add entityType and assert the new type


    const killedEntities = allDefeatedEntities.filter(e => dispositions[e.id] === 'kill');
    const capturedEntities = allDefeatedEntities.filter(e => dispositions[e.id] === 'capture');
    const releasedNpcs = allDefeatedEntities.filter(e => e.entityType === 'npc' && dispositions[e.id] === 'release') as NPC[];
    const defeatedBeasts = allDefeatedEntities.filter(e => e.entityType === 'yeuThu') as YeuThu[]; // Beasts are always "defeated"
    
    // --- MILESTONE CHECK: FIRST VICTORY ---
    let firstVictoryInstruction = "";
    const hasFirstVictoryMilestone = kb.milestones && kb.milestones["first_victory"];
    
    if (!hasFirstVictoryMilestone) {
        firstVictoryInstruction = `
**CỘT MỐC QUAN TRỌNG: CHIẾN THẮNG ĐẦU TIÊN!**
Đây là lần đầu tiên người chơi chiến thắng một trận chiến. Bạn **BẮT BUỘC** phải:
1. Viết một đoạn văn ngắn nhưng hào hùng mô tả cảm giác chiến thắng lần đầu này.
2. Sử dụng tag: \`[UNLOCK_MILESTONE: id="first_victory", description="Chiến thắng đầu đời: Đánh bại ${allDefeatedEntities[0]?.name || 'kẻ thù'}."]\`
3. Tạo một ký ức cốt lõi mạnh mẽ: \`[CORE_MEMORY_ADD: text="Hương vị ngọt ngào của chiến thắng đầu tiên trước ${allDefeatedEntities[0]?.name || 'kẻ thù'}.", strength=60]\`
`;
    }
    // --- END MILESTONE CHECK ---

    // FIX: Add type guard to handle DefeatedEntity union type correctly.
    const capturedEntitiesContext = capturedEntities.length > 0
    ? `**CHI TIẾT VỀ CÁC KẺ ĐỊCH BỊ BẮT GIỮ (JSON - Dùng để sao chép vào tag PRISONER_ADD):**
${JSON.stringify(capturedEntities.map(e => {
    const base = {
        name: e.name,
        description: e.description,
        realm: e.realm,
    };
    if (e.entityType === 'npc') {
        return {
            ...base,
            gender: e.gender,
            race: e.race,
            tuChat: e.tuChat,
            spiritualRoot: e.spiritualRoot,
            specialPhysique: e.specialPhysique,
        };
    } else { // It's a YeuThu
        return {
            ...base,
            gender: 'Không rõ',
            race: e.species,
            // Other fields are intentionally omitted as they don't apply to YeuThu
        };
    }
}), null, 2)}`
    : '';

    const itemTagInstructions = `
*   **Tag Vật Phẩm Nhận Được \`[ITEM_ACQUIRED: ...]\`:**
    *   **Tham số Bắt Buộc:** \`name\`, \`type\`, \`description\`, \`quantity\`, \`rarity\`, \`itemRealm\`.
    *   \`type\`: Phải bao gồm **Loại Chính** và **Loại Phụ** (nếu có).
        *   **Loại Chính Hợp Lệ:** ${Object.values(GameTemplates.ItemCategory).join(' | ')}.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.EQUIPMENT}\`, Loại Phụ (\`equipmentType\`) PHẢI là một trong: ${Object.values(GameTemplates.EquipmentType).join(' | ')}.
            *   **Tham số RIÊNG \`equipmentType\` cũng BẮT BUỘC**.
            *   **Tham số RIÊNG \`statBonusesJSON\` BẮT BUỘC** (nếu không có, dùng \`statBonusesJSON='{}'\`).
            *   **Tham số RIÊNG \`uniqueEffectsList\` BẮT BUỘC** (nếu không có, dùng \`uniqueEffectsList="Không có gì đặc biệt"\`).
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.POTION}\`, Loại Phụ (\`potionType\`) PHẢI là một trong: ${Object.values(GameTemplates.PotionType).join(' | ')}.
            *   **Tham số RIÊNG \`potionType\` cũng BẮT BUỘC**.
            *   **Tham số RIÊNG \`effectsList\` BẮT BUỘC**.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.MATERIAL}\`, Loại Phụ (\`materialType\`) PHẢI là một trong: ${Object.values(GameTemplates.MaterialType).join(' | ')}.
            *   **Tham số RIÊNG \`materialType\` cũng BẮT BUỘC**.
    *   \`itemRealm\`: BẮT BUỘC. Cảnh giới của vật phẩm. PHẢI là một trong các cảnh giới lớn của thế giới: \`${kb.realmProgressionList.join(' | ')}\`.
    `;

    const contextBlock = `
**BỐI CẢNH DẪN ĐẾN TRẬN ĐẤU (LỊCH SỬ GẦN ĐÂY):**
- **Tóm tắt các trang trước:**
${previousPageSummaries.join("\n\n") || "Không có."}
- **Diễn biến gần nhất (lượt trước trận đấu):**
${lastNarrationFromPreviousPage || "Không có."}
- **Diễn biến trong trang hiện tại (bao gồm tóm tắt trận đấu):**
${currentPageMessagesLog || "Không có."}
`;


    const promptText = `
Bạn là một AI quản trò, có nhiệm vụ kể lại hậu quả sau một trận chiến mà người chơi đã chiến thắng.

**TÓM TẮT TRẬN CHIẾN:**
${summary}

${contextBlock}

**QUYẾT ĐỊNH CỦA NGƯỜI CHƠI SAU TRẬN ĐẤU:**
- **Kết liễu:** ${killedEntities.length > 0 ? killedEntities.map(n => `${n.name} (${n.entityType === 'yeuThu' ? n.species : n.realm || 'Không rõ'})`).join(', ') : 'Không có ai.'}
- **Bắt giữ:** ${capturedEntities.length > 0 ? capturedEntities.map(n => `${n.name} (${n.entityType === 'yeuThu' ? n.species : n.realm || 'Không rõ'})`).join(', ') : 'Không có ai.'}
- **Thả đi (chỉ NPC):** ${releasedNpcs.length > 0 ? releasedNpcs.map(n => n.name).join(', ') : 'Không có ai.'}

${capturedEntitiesContext}

**YÊU CẦU DÀNH CHO BẠN (AI):**
Hãy viết một đoạn văn kể lại chi tiết những gì xảy ra tiếp theo, và sử dụng các tag hệ thống sau để cập nhật trạng thái game.

1.  **VIẾT LỜI KỂ (BẮT BUỘC):**
    *   Mô tả cảnh người chơi xử lý các đối thủ theo quyết định của họ.
    *   Mô tả việc thu thập chiến lợi phẩm từ những kẻ bị giết.
    *   Kể về cảm xúc của người chơi hoặc bất kỳ diễn biến nào sau trận chiến (ví dụ: một người qua đường chứng kiến, hoặc tìm thấy một vật phẩm lạ trên người kẻ địch).

2.  **TẠO TAGS HỆ THỐNG (BẮT BUỘC):**
    ${firstVictoryInstruction}
    *   **Với mỗi kẻ địch bị giết (cả NPC và Yêu Thú):** Sử dụng tag \`[NPC_REMOVE: name="Tên"]\` hoặc \`[YEUTHU_REMOVE: name="Tên"]\` VÀ tạo ra các tag \`[ITEM_ACQUIRED: ...]\` cho chiến lợi phẩm. **Chất lượng và số lượng vật phẩm phải tỉ lệ thuận với cảnh giới/sức mạnh của kẻ địch**, có một xác suất nhỏ rơi ra đồ hiếm.
    *   **Với mỗi kẻ địch bị bắt giữ (cả NPC và Yêu Thú):**
        *   Sử dụng tag \`[PRISONER_ADD: ...]\`.
        *   **QUAN TRỌNG:** Bạn PHẢI sao chép đầy đủ các thuộc tính của kẻ địch bị bắt từ phần **"CHI TIẾT VỀ CÁC KẺ ĐỊCH BỊ BẮT GIỮ (JSON)"** vào tag này, bao gồm \`name\`, \`description\`, \`gender\`, \`race\`, \`realm\`, \`tuChat\`, \`spiritualRoot\`, \`specialPhysique\`.
        *   Hãy điền các chỉ số \`willpower\`, \`resistance\`, \`obedience\` một cách hợp lý cho một tù nhân mới bị bắt (ví dụ: willpower=50, resistance=80, obedience=10).
    *   **KHÔNG tạo tag** cho những NPC được thả đi.
    *   **Phần thưởng nhiệm vụ (Nếu trận chiến này là một phần của nhiệm vụ):** Ngoài các chiến lợi phẩm thông thường, bạn có thể trao thưởng thêm các vật phẩm hoặc kỹ năng đặc biệt cho chế độ "Chiến Đấu Thử". Các vật phẩm/kỹ năng này BẮT BUỘC phải có tiền tố "combat ".
        *   **Ví dụ vật phẩm:** \`[ITEM_ACQUIRED: name="combat Phượng Hoàng Lệ", type="Potion Đặc Biệt", potionType="Đặc Biệt", description="Hồi sinh một đồng minh đã gục ngã với 25% HP trong chế độ chiến đấu thử nghiệm.", quantity=1, rarity="Quý Báu", value=5000, itemRealm="Nguyên Anh", effectsList="Hồi sinh 25% HP"]\`
        *   **Ví dụ kỹ năng (dưới dạng vật phẩm ngọc giản):** \`[ITEM_ACQUIRED: name="Ngọc Giản: combat Liệt Hỏa Phần Thiên", type="LinhKi", description="Ghi lại Linh Kĩ 'combat Liệt Hỏa Phần Thiên', gây sát thương lửa mạnh lên tất cả kẻ địch trong chế độ chiến đấu thử nghiệm.", quantity=1, rarity="Hiếm", value=3000, itemRealm="Kim Đan", skillToLearnJSON='{"name":"combat Liệt Hỏa Phần Thiên", "description":"Gây sát thương lửa mạnh lên tất cả kẻ địch.", "skillType":"Linh Kĩ", "manaCost":25, "baseDamage":220, "otherEffects":"Gây sát thương lửa mạnh lên tất cả kẻ địch."}']\`

3.  **HƯỚN DẪN TAG VẬT PHẨM:**
    ${itemTagInstructions}

4.  **TẠO LỰA CHỌN MỚI (BẮT BUỘC):**
    *   Sau khi mô tả xong hậu quả, cung cấp 3-4 lựa chọn \`[CHOICE: "..."]\` để người chơi tiếp tục cuộc phiêu lưu.

5.  **TĂNG LƯỢT CHƠI (BẮT BUỘC):**
    *   Kết thúc phản hồi của bạn bằng tag **[STATS_UPDATE: turn=+1]**.

**VÍ DỤ (Người chơi giết 1 Yêu Thú, bắt giữ 1 tên cướp):**
(Lời kể bạn viết ra sẽ nằm ở đây)
Bạn lạnh lùng kết liễu con Hỏa Lang, thu lấy yêu đan và bộ da của nó. Tên cướp còn lại run rẩy xin tha, bạn quyết định trói hắn lại và áp giải về.
[YEUTHU_REMOVE: name="Hỏa Lang"]
[ITEM_ACQUIRED: name="Yêu Đan Hỏa Lang", type="Material Yêu Đan", materialType="Yêu Đan", description="Yêu đan chứa hỏa linh lực của Hỏa Lang.", quantity=1, rarity="Hiếm", value=250, itemRealm="Trúc Cơ"]
[PRISONER_ADD: name="Tên Cướp Sống Sót", description="Một tên cướp nhát gan bị bắt giữ.", gender="Nam", race="Nhân Tộc", realm="Trúc Cơ Tam Trọng", tuChat="Hạ Đẳng", willpower=30, resistance=50, obedience=40, affinity=-50]
[CHOICE: "Kiểm tra Yêu Đan vừa nhặt được."]
[CHOICE: "Tra hỏi tên tù binh về sào huyệt của chúng."]
[CHOICE: "Rời khỏi nơi này và tìm một chỗ nghỉ ngơi."]
[STATS_UPDATE: turn=+1]
`;
    return promptText;
};
