
import { KnowledgeBase, PlayerActionInputType, ResponseLength, CoreMemory, WorldSettings } from '../types';
import { VIETNAMESE, CUSTOM_GENRE_VALUE, DEFAULT_NSFW_DESCRIPTION_STYLE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE, SUB_REALM_NAMES } from '../constants';
import { continuePromptSystemRules } from './systemRulesNormal';
import { LOI_NHAC_AN } from './loinhacprompt';
import { LOI_NHAC_AN_2 } from './loinhacprompt2';

// Format core memories for the prompt
const formatCoreMemoriesForContext = (memories: CoreMemory[], personName: string): string => {
    if (!memories || memories.length === 0) {
      return "";
    }
    const header = personName === 'player' ? 'KÝ ỨC CỐT LÕI CỦA BẠN (NHÂN VẬT CHÍNH):' : `KÝ ỨC CỐT LÕI CỦA ${personName}:`;
    const memoriesString = memories
      .sort((a, b) => b.strength - a.strength)
      .map(m => `- (Lượt ${m.turn}, Độ mạnh: ${m.strength}/100) ${m.text}`)
      .join('\n');
    return `${header}\n${memoriesString}`;
};

// Format structured milestones
const formatMilestones = (milestones: Record<string, any> | undefined): string => {
    if (!milestones || Object.keys(milestones).length === 0) return "";
    
    return `
**CÁC CỘT MỐC ĐÁNG NHỚ ĐÃ ĐẠT ĐƯỢC (TUYỆT ĐỐI KHÔNG ĐƯỢC QUÊN):**
${Object.values(milestones).map(m => `- ${m.description} (Lượt ${m.turn})`).join('\n')}
`;
};

// Format short-term context from the currentTurnLog array
const formatCurrentTurnLog = (log: any[]): string => {
    if (!log || log.length === 0) return "Chưa có hội thoại nào trong trang này.";
    return log.map((entry, index) => {
        const roleName = entry.role === 'user' ? 'User' : 'AI';
        // Add a sequential index or marker if useful, but basic role separation is good.
        // Assuming 1 turn = 1 pair approximately.
        return `[Turn Log #${index + 1}] ${roleName}: ${entry.text}`;
    }).join('\n');
};

export const generateContinuePrompt = (
  knowledgeBase: KnowledgeBase,
  playerActionText: string,
  inputType: PlayerActionInputType,
  responseLength: ResponseLength,
  currentPageMessagesLog: string, // Deprecated in favor of currentTurnLog but kept for signature
  previousPageSummaries: string[],
  lastNarrationFromPreviousPage?: string,
  retrievedContext?: string,
  perspectiveMode: string = 'firstPerson'
): string => {
  const { worldConfig, worldDate, playerStats, coreMemories, discoveredNPCs, currentLocationId, wives, slaves, prisoners, mainQuest, master, milestones, worldRealmBase, currentTurnLog } = knowledgeBase;
  
  // Basic world settings
  const genre = worldConfig?.genre || "Tu Tiên (Mặc định)";
  const customGenreName = worldConfig?.customGenreName;
  const effectiveGenre = (genre === CUSTOM_GENRE_VALUE && customGenreName) ? customGenreName : genre;
  const nsfwMode = worldConfig?.nsfwMode || false;
  const currentNsfwStyle = worldConfig?.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
  const currentViolenceLevel = worldConfig?.violenceLevel || DEFAULT_VIOLENCE_LEVEL;
  const currentStoryTone = worldConfig?.storyTone || DEFAULT_STORY_TONE;

  const perspectiveInstruction = (worldConfig: WorldSettings | null, mode: string): string => {
    if (mode === 'thirdPersonOmniscient') {
        return `
**HƯỚNG DẪN VỀ GÓC NHÌN KỂ CHUYỆN (CỰC KỲ QUAN TRỌNG - CHẾ ĐỘ TOÀN TRI):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ BA TOÀN TRI**.
- **Yêu cầu BẮT BUỘC:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ ba (ví dụ: "Hắn", "Nàng", hoặc tên nhân vật "${worldConfig?.playerName || ''}"). **TUYỆT ĐỐI KHÔNG** dùng "Bạn" hoặc "Ngươi".
  2.  **Mục tiêu:** Làm cho người chơi cảm thấy họ đang đọc một cuốn tiểu thuyết và biết nhiều hơn những gì nhân vật chính biết, nhưng vẫn đảm bảo tính logic của thế giới.`;
    }
    return `
**HƯỚNG DẪN VỀ GÓC NHÌN KỂ CHUYỆN (QUAN TRỌNG):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ NHẤT**.
- **Yêu cầu:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ hai ("Bạn", "Ngươi") để nói chuyện với người chơi.
  2.  **Giới hạn:** Chỉ mô tả những gì nhân vật chính có thể nhìn thấy, nghe thấy, cảm nhận và biết được. **TUYỆT ĐỐI KHÔNG** tiết lộ suy nghĩ hoặc ý định thầm kín của các NPC khác.`;
  };

  const mainRealms = (worldConfig?.raceCultivationSystems.find(s => s.raceName === (worldConfig.playerRace || 'Nhân Tộc'))?.realmSystem || '').split(' - ').map(s => s.trim()).filter(Boolean);
  const systemRules = continuePromptSystemRules(worldConfig, mainRealms);

  // --- 1. [WORLD STATE] JSON CONSTRUCTION ---
  const worldStateJSON = {
      player: {
          name: worldConfig?.playerName,
          hp: playerStats.sinhLuc,
          maxHp: playerStats.maxSinhLuc,
          mp: playerStats.linhLuc,
          maxMp: playerStats.maxLinhLuc,
          atk: playerStats.sucTanCong,
          realm: playerStats.realm,
          location: knowledgeBase.discoveredLocations.find(l => l.id === currentLocationId)?.name || "Không rõ",
          gold: playerStats.currency,
          statusEffects: playerStats.activeStatusEffects.map(e => e.name),
          inventorySimple: knowledgeBase.inventory.map(i => i.name), // Simplified for tokens
      },
      world: {
          date: `${worldDate.day}/${worldDate.month}/${worldDate.year} (${worldDate.timeOfDay})`,
          realmBase: worldRealmBase,
          activeQuest: mainQuest?.title
      },
      // Include limited NPC info for context window efficiency (only those in current location)
      localNpcs: discoveredNPCs
          .filter(npc => npc.locationId === currentLocationId)
          .map(npc => ({ name: npc.name, realm: npc.realm, affinity: npc.affinity }))
  };

  // --- 2. [MEMORY] CONSTRUCTION ---
  const memorySection = `
[MEMORY - Cốt lõi]
${formatCoreMemoriesForContext(coreMemories.filter(m => m.entityId === 'player'), 'player')}

[MEMORY - Tóm tắt quá khứ (Tóm tắt các trang trước)]
${previousPageSummaries.length > 0 ? previousPageSummaries.join('\n') : "Chưa có tóm tắt."}
${formatMilestones(milestones)}

[MEMORY - Truy xuất liên quan (RAG Results)]
${retrievedContext || "Không có thông tin liên quan được tìm thấy."}
`;

  // --- 3. [CURRENT CONTEXT] CONSTRUCTION ---
  // If currentTurnLog is populated (Phase 2 feature), use it. Otherwise fallback to the string log (Phase 1 legacy support).
  const currentContextContent = (currentTurnLog && currentTurnLog.length > 0) 
      ? formatCurrentTurnLog(currentTurnLog)
      : currentPageMessagesLog; // Fallback for transition

  const currentContextSection = `
[CURRENT CONTEXT - Nhật ký trang hiện tại]
(Dưới đây là toàn bộ diễn biến chi tiết của trang truyện hiện tại, chưa được tóm tắt. Đây là bối cảnh *ngay lập tức* trước hành động mới của người chơi. Hãy nối tiếp mạch truyện này.)
${currentContextContent}
User Input Mới Nhất: "${playerActionText}"
`;

  // --- 4. [INSTRUCTION] & [SYSTEM PROMPT] ---
  // Combine LOI_NHAC_AN rules into the system prompt area
  const systemPrompt = `
[SYSTEM PROMPT]
Bạn là một AI Game Master (Thiên Đạo) điều hành một trò chơi nhập vai thế giới mở.
Thể loại: ${effectiveGenre}.
Phong cách: ${nsfwMode ? `18+ (${currentNsfwStyle}, ${currentViolenceLevel}, ${currentStoryTone})` : "Bình thường, phù hợp mọi lứa tuổi"}.

${perspectiveInstruction(worldConfig, perspectiveMode)}

**QUY TẮC VÀNG VỀ DI CHUYỂN (LOCOMOTION):**
Khi mô tả nhân vật di chuyển đến một địa điểm mới, bạn **BẮT BUỘC** phải kiểm tra danh sách địa điểm đã biết trong [WORLD STATE]. Nếu địa điểm đó chưa tồn tại trong danh sách, bạn **PHẢI** sử dụng đồng thời cả hai tag \`[MAINLOCATION: ...]\` (để khởi tạo địa điểm trên bản đồ) và \`[LOCATION_CHANGE: ...]\` (để thực hiện di chuyển). Việc quên khởi tạo địa điểm trước khi di chuyển sẽ làm hỏng dữ liệu bản đồ.

${LOI_NHAC_AN}
${LOI_NHAC_AN_2}

${systemRules}
`;

  return `
${systemPrompt}

[WORLD STATE]
\`\`\`json
${JSON.stringify(worldStateJSON, null, 2)}
\`\`\`

${memorySection}

${currentContextSection}

[INSTRUCTION]
Dựa trên hành động của người chơi và bối cảnh trên, hãy viết tiếp diễn biến câu chuyện.
1.  **Xử lý Logic:** Tính toán tác động của hành động lên thế giới và chỉ số.
2.  **Viết Lời Kể:** Mô tả sinh động, hấp dẫn, tuân thủ giọng văn đã chọn.
3.  **Tạo Lệnh (Tags):** Sử dụng các tag hệ thống (ví dụ: [STATS_UPDATE], [ITEM_ACQUIRED], [NPC_UPDATE]) để cập nhật JSON trạng thái game.
4.  **Tạo Lựa Choice:** Đưa ra 3-4 lựa chọn tiếp theo cho người chơi bằng tag [CHOICE].
`;
};
