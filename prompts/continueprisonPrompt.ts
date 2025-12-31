
import { KnowledgeBase, PlayerActionInputType, ResponseLength, GameMessage, DIALOGUE_MARKER, Master, CoreMemory, WorldSettings } from '../types';
import { VIETNAMESE, CUSTOM_GENRE_VALUE, DEFAULT_NSFW_DESCRIPTION_STYLE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE, WEAPON_TYPES_FOR_VO_Y, TU_CHAT_TIERS, ALL_FACTION_ALIGNMENTS, SUB_REALM_NAMES } from '../constants';
import * as GameTemplates from '../templates';
import { prisonContinuePromptSystemRules } from '../constants/systemRulesPrison';
import { LOI_NHAC_AN } from './loinhacprompt';

const formatCoreMemoriesForContext = (memories: CoreMemory[], personName: string): string => {
    if (!memories || memories.length === 0) {
      return "";
    }
    const header = personName === 'player' ? 'KÝ ỨC CỐT LÕI CỦA BẠN (NHÂN VẬT CHÍNH):' : `KÝ ỨC CỐT LÕI CỦA ${personName}:`;
    const memoriesString = memories
      .sort((a, b) => b.strength - a.strength) // Sort by strength descending
      .map(m => `- (Lượt ${m.turn}, Độ mạnh: ${m.strength}/100) ${m.text}`)
      .join('\n');
    return `${header}\n${memoriesString}`;
};

const formatCharactersInScene = (characters: any[]): string => {
    if (characters.length === 0) return "Không có nhân vật nào khác ở đây.";
    
    return characters.map(char => {
        const type = char.entityType === 'wife' ? 'Đạo Lữ' : (char.entityType === 'slave' ? 'Nô Lệ' : (char.entityType === 'prisoner' ? 'Tù Nhân' : 'NPC'));
        let info = `Tên: ${char.name} (${type})\n`;
        info += `   - Giới tính: ${char.gender || '?'}, Chủng tộc: ${char.race || '?'}, Cảnh giới: ${char.realm || '?'}\n`;
        info += `   - Tính cách: ${(char.personalityTraits || []).join(', ') || 'Không rõ'}\n`;
        info += `   - Mô tả hiện tại: ${char.description || 'Không có'}\n`;
        
        // --- "SECRETARY" FEATURE: Briefing on History ---
        if (char.history && char.history.length > 0) {
             const recentHistory = char.history.slice(-2);
             info += `   - Ghi chú thư ký (Lịch sử gần đây): ${recentHistory.join(' | ')}\n`;
        }
        // ------------------------------------------------

        let relationship = 'Không rõ';
        if ('relationshipToPlayer' in char) {
             relationship = char.relationshipToPlayer || 'Không rõ';
        } else if (char.entityType === 'wife') {
             relationship = 'Đạo Lữ';
        } else if (char.entityType === 'slave') {
             relationship = 'Nô Lệ';
        } else if (char.entityType === 'prisoner') {
             relationship = 'Tù Nhân';
        }

        info += `   - Quan hệ với người chơi: ${relationship} (Thiện cảm: ${char.affinity})\n`;
        if (char.stats) {
             info += `   - Chỉ số: HP ${char.stats.sinhLuc}/${char.stats.maxSinhLuc}, ATK ${char.stats.sucTanCong}, MP ${char.stats.linhLuc}/${char.stats.maxLinhLuc}\n`;
        }
        return info;
    }).join('\n');
};

// Format short-term context from the currentTurnLog array (Duplicate from continuePrompt.ts for modularity)
const formatCurrentTurnLog = (log: any[]): string => {
    if (!log || log.length === 0) return "Chưa có hội thoại nào trong trang này.";
    return log.map((entry, index) => {
        const roleName = entry.role === 'user' ? 'User' : 'AI';
        return `[Turn Log #${index + 1}] ${roleName}: ${entry.text}`;
    }).join('\n');
};

export const generateContinuePrisonPrompt = (
  knowledgeBase: KnowledgeBase,
  playerActionText: string,
  inputType: PlayerActionInputType,
  responseLength: ResponseLength,
  currentPageMessagesLog: string,
  previousPageSummaries: string[],
  lastNarrationFromPreviousPage?: string,
  retrievedContext?: string,
  perspectiveMode: string = 'firstPerson'
): string => {
  const { worldConfig, worldDate, playerStats, master, userPrompts, coreMemories, discoveredNPCs, currentLocationId, wives, slaves, prisoners, currentTurnLog } = knowledgeBase;
  const currentLocation = knowledgeBase.discoveredLocations.find(l => l.id === currentLocationId);
  const genre = worldConfig?.genre || "Tu Tiên (Mặc định)";
  const customGenreName = worldConfig?.customGenreName;
  const effectiveGenre = (genre === CUSTOM_GENRE_VALUE && customGenreName) ? customGenreName : genre;
  const nsfwMode = worldConfig?.nsfwMode || false;
  const currentNsfwStyle = worldConfig?.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
  const currentViolenceLevel = worldConfig?.violenceLevel || DEFAULT_VIOLENCE_LEVEL;
  const currentStoryTone = worldConfig?.storyTone || DEFAULT_STORY_TONE;
  const currentDifficultyName = worldConfig?.difficulty || 'Thường';

  const specialStatus = playerStats.playerSpecialStatus;
  const statusType = specialStatus?.type === 'prisoner' ? 'Tù Nhân' : 'Nô Lệ';

  const perspectiveInstruction = (worldConfig: WorldSettings | null, playerTurn: number, mode: string): string => {
    if (mode === 'thirdPersonOmniscient') {
        const turnCheckInstruction = `
  2.  **QUY TẮC "NHẢY CẢNH" & "TOÀN TRI CÂM" (CỰC KỲ QUAN TRỌNG, ÁP DỤNG MỌI LƯỢT):**
      *   **"Nhảy Cảnh":** Bạn có thể mô tả các sự kiện xảy ra ở nơi khác, hoặc các hành động/biểu cảm tinh tế của NPC mà nhân vật chính không nhận thấy. Tuy nhiên, vẫn phải đảm bảo logic và sự liên kết với hành động của người chơi.
      *   **"Toàn Tri Câm" & "Show, Don't Tell" (QUY TẮC VÀNG):**
          *   Bạn **TUYỆT ĐỐI BỊ CẤM** tiết lộ suy nghĩ, kế hoạch, hoặc cảm xúc thầm kín của NPC một cách trực tiếp qua lời nói (lẩm bẩm, nói một mình) hoặc văn bản (suy nghĩ, nội tâm).
          *   Thay vào đó, bạn **BẮT BUỘC PHẢI** sử dụng kỹ thuật 'Show, Don't Tell': **MÔ TẢ HÀNH ĐỘNG, CỬ CHỈ, BIỂU CẢM** để **NGỤ Ý** về trạng thái nội tâm của họ.
          *   **Bảng ví dụ "CẤM & THAY THẾ" (BẮT BUỘC TUÂN THỦ):**
| Tình huống BỊ CẤM (SAI) | Cách diễn đạt BẮT BUỘC (ĐÚNG) |
| :--- | :--- |
| **Tiết lộ suy nghĩ:** \`Trưởng lão A nghĩ thầm: "Thằng nhóc này có tiềm năng."\` | **Mô tả hành động/biểu cảm:** \`Trưởng lão A khẽ gật đầu, ánh mắt nhìn bạn ánh lên một tia hài lòng khó thấy.\` |
| **NPC tự lẩm bẩm:** \`Tên lính gác lẩm bẩm: "Chán quá, chỉ muốn về nhà."\` | **Mô tả cử chỉ:** \`Tên lính gác ngáp một cái thật dài, uể oải tựa người vào bức tường thành lạnh lẽo.\` |
| **Tiết lộ kế hoạch:** \`Tên cướp nói một mình: "Đêm nay mình sẽ đột nhập kho lương."\` | **Mô tả hành động:** \`Tên cướp lén lút trải một tấm bản đồ da thú ra, ngón tay của hắn liên tục chỉ vào một khu vực được đánh dấu "Kho Lương".\` |
| **Tiết lộ cảm xúc:** \`Nàng cảm thấy vô cùng tức giận.\` | **Mô tả phản ứng vật lý:** \`Hai tay nàng siết chặt lại thành nắm đấm, khớp ngón tay trắng bệch. Lồng ngực phập phồng dữ dội dưới lớp áo.\` |
      *   **Quy Tắc "Độ Trễ Thông Tin":** NPC ở xa không thể biết về người chơi trừ khi có người báo tin.
      *   **CẢNH BÁO:** Vi phạm quy tắc "Toàn Tri Câm" và "Show, Don't Tell" sẽ bị coi là một **lỗi kể chuyện nghiêm trọng**.
`;
        
        return `
**HƯỚN DẪN VỀ GÓC NHÌN KỂ CHUYỆY (CỰC KỲ QUAN TRỌNG - CHẾ ĐỘ TOÀN TRI):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ BA TOÀN TRI**.
- **Yêu cầu BẮT BUỘC:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ ba (ví dụ: "Hắn", "Nàng", hoặc tên nhân vật "${worldConfig?.playerName}"). **TUYỆT ĐỐI KHÔNG** dùng "Bạn" hoặc "Ngươi".
${turnCheckInstruction}
  3.  **Mục tiêu:** Làm cho người chơi cảm thấy họ đang đọc một cuốn tiểu thuyết và biết nhiều hơn những gì nhân vật chính biết, nhưng vẫn đảm bảo tính logic của thế giới.`;
    }
    return `
**HƯỚN DẪN VỀ GÓC NHÌN KỂ CHUYỆN (QUAN TRỌNG):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ NHẤT**.
- **Yêu cầu:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ hai ("Bạn", "Ngươi") để nói chuyện với người chơi.
  2.  **Giới hạn:** Chỉ mô tả những gì nhân vật chính có thể nhìn thấy, nghe thấy, cảm nhận và biết được. **TUYỆT ĐỐI KHÔNG** tiết lộ suy nghĩ hoặc ý định thầm kín của các NPC khác. Nếu một NPC lẩm bẩm, bạn chỉ được viết ra nội dung lời lẩm bẩm đó nếu nó đủ lớn để nhân vật chính nghe rõ. Nếu không, chỉ mô tả rằng bạn thấy họ đang lẩm bẩm điều gì đó.`;
  };

  // --- START: CONSTRUCT CORE CONTEXT ---
  const coreContext = {
      playerInfo: {
          name: worldConfig?.playerName,
          gender: worldConfig?.playerGender,
          race: worldConfig?.playerRace,
          personality: worldConfig?.playerPersonality,
          backstory: worldConfig?.playerBackstory,
          goal: worldConfig?.playerGoal,
          status: playerStats // Includes specialStatus
      },
      playerAssets: {
          inventory: knowledgeBase.inventory,
          equippedItems: knowledgeBase.equippedItems,
          skills: knowledgeBase.playerSkills,
      },
      masterInfo: master, // Direct info about the master
      worldState: {
          theme: worldConfig?.theme,
          worldDate: worldDate,
          currentLocation: currentLocation || null,
          isCultivationEnabled: worldConfig?.isCultivationEnabled,
          realmProgressionSystemForPlayerRace: worldConfig?.raceCultivationSystems.find(s => s.raceName === (worldConfig.playerRace || 'Nhân Tộc'))?.realmSystem,
      }
  };
  // --- END: CONSTRUCT CORE CONTEXT ---

  // --- START: GATHER MEMORIES FOR CONTEXT ---
  const playerMemories = coreMemories.filter(m => m.entityId === 'player');
  const playerMemoriesContext = formatCoreMemoriesForContext(playerMemories, 'player');

  const masterMemories = master ? coreMemories.filter(m => m.entityId === master.id) : [];
  const masterMemoriesContext = master ? formatCoreMemoriesForContext(masterMemories, master.name) : '';
  // --- END: GATHER MEMORIES FOR CONTEXT ---

  // --- START: GATHER CHARACTERS IN SCENE ---
  const charactersInScene = [
    ...discoveredNPCs.filter(npc => npc.locationId === currentLocationId),
    ...wives.filter(w => (w as any).locationId === currentLocationId), 
    ...slaves.filter(s => (s as any).locationId === currentLocationId),
    ...prisoners.filter(p => (p as any).locationId === currentLocationId),
  ].filter(c => c.id !== master?.id); // Exclude master if they are also in the NPC list
  const charactersInSceneDetails = formatCharactersInScene(charactersInScene);
  // --- END: GATHER CHARACTERS IN SCENE ---

  let nsfwGuidanceCombined = "";
  if (nsfwMode) {
      let nsfwStyleGuidance = "";
      switch (currentNsfwStyle) {
          case 'Hoa Mỹ': nsfwStyleGuidance = VIETNAMESE.nsfwGuidanceHoaMy; break;
          case 'Trần Tục': nsfwStyleGuidance = VIETNAMESE.nsfwGuidanceTranTuc; break;
          case 'Gợi Cảm': nsfwStyleGuidance = VIETNAMESE.nsfwGuidanceGoiCam; break;
          case 'Mạnh Bạo (BDSM)': nsfwStyleGuidance = VIETNAMESE.nsfwGuidanceManhBaoBDSM; break;
          default: nsfwStyleGuidance = VIETNAMESE.nsfwGuidanceHoaMy;
      }

      let violenceGuidance = "";
      switch (currentViolenceLevel) {
          case 'Nhẹ Nhàng': violenceGuidance = VIETNAMESE.violenceLevelGuidanceNheNhang; break;
          case 'Thực Tế': violenceGuidance = VIETNAMESE.violenceLevelGuidanceThucTe; break;
          case 'Cực Đoan': violenceGuidance = VIETNAMESE.violenceLevelGuidanceCucDoan; break;
          default: violenceGuidance = VIETNAMESE.violenceLevelGuidanceThucTe;
      }

      let toneGuidance = "";
      switch (currentStoryTone) {
          case 'Tích Cực': toneGuidance = VIETNAMESE.storyToneGuidanceTichCuc; break;
          case 'Trung Tính': toneGuidance = VIETNAMESE.storyToneGuidanceTrungTinh; break;
          case 'Đen Tối': toneGuidance = VIETNAMESE.storyToneGuidanceDenToi; break;
          case 'Dâm Dục': toneGuidance = VIETNAMESE.storyToneGuidanceDamDuc; break;
          case 'Hoang Dâm': toneGuidance = VIETNAMESE.storyToneGuidanceHoangDam; break;
          case 'Dâm Loạn': toneGuidance = VIETNAMESE.storyToneGuidanceDamLoan; break;
          default: toneGuidance = VIETNAMESE.storyToneGuidanceTrungTinh;
      }
      nsfwGuidanceCombined = `
**Hướng Dẫn Nội Dung Người Lớn (18+ ĐANG BẬT):**
- **Phong Cách Miêu Tả Tình Dục:** ${currentNsfwStyle}.
  ${nsfwStyleGuidance}
- **Mức Độ Miêu Tả Bạo Lực:** ${currentViolenceLevel}.
  ${violenceGuidance}
- **Tông Màu Câu Chuyện:** ${currentStoryTone}.
  ${toneGuidance}
**LƯU Ý CHUNG KHI 18+ BẬT:** Hãy kết hợp các yếu tố trên để tạo ra trải nghiệm phù hợp.
**Đặc Biệt Với Hậu Cung:** Khi tương tác tình dục với Đạo Lữ hoặc Nô Lệ, hãy đẩy mạnh yếu tố đối thoại và âm thanh. Cho các nhân vật nói nhiều lời ân ái, dâm đãng, và rên rỉ một cách tự nhiên và thường xuyên để tăng cường không khí. Mức độ và phong cách của lời nói phải phù hợp với mối quan hệ (yêu thương với đạo lữ, phục tùng với nô lệ) và phong cách 18+ đã chọn.

**YÊU CẦU ĐẶC BIỆT VỀ VĂN PHONG (DỤC VĂN TÁO BẠO):**
Mô tả cảnh tình dục bằng văn phong trong các bộ "dục văn" táo bạo. Không ngần ngại sử các tình tiết khiêu dâm nặng đô. Không chỉ mô tả cảnh côn thịt cắm vào tiểu huyệt mà còn mô tả âm thanh (bạch bạch, rên rỉ, tiếng nước ướt át), các tư thế đa dạng, cảm xúc mãnh liệt, lời đối thoại khiêu dâm, và tình trạng làn da (mồ hôi ướt đẫm, ma sát...).
- **Cường độ mạnh bạo:** Các nhân vật đều làm tình một cách mạnh bạo, dứt khoát.
- **Không có hồi kết:** Cả hai bên liên tục phun trào dịch tình. Xuất tinh một lần không phải là kết thúc mà là bắt đầu cho hiệp tiếp theo.
- **Đối thoại và Rên rỉ:**
  - Trong khi bị côn thịt thúc mạnh, nhân vật nữ thường rên rỉ đứt quãng: "${DIALOGUE_MARKER}A...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Ưm...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Đau...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Chậm.. chậm lại...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Chờ... chờ đã...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Nhanh quá... sắp ra...${DIALOGUE_MARKER}".
  - Nhân vật chính có thể có những cuộc giao tiếp đặc biệt, ví dụ hỏi đối tác một câu hỏi. Khi đối tác đang trả lời, nhân vật chính sẽ thúc mạnh, làm gián đoạn câu nói bằng những tiếng rên rỉ, nhưng đối tác vẫn sẽ cố gắng hoàn thành câu trả lời của mình qua những tiếng nấc.
`;
  } else {
    nsfwGuidanceCombined = "LƯU Ý QUAN TRỌNG: Chế độ Người Lớn đang TẮT. Tiếp tục duy trì nội dung phù hợp với mọi lứa tuổi, tập trung vào phiêu lưu và phát triển nhân vật. Tránh các chủ đề nhạy cảm, bạo lực quá mức hoặc tình dục.";
  }
  
  const userPromptsSection = (userPrompts && userPrompts.length > 0)
    ? `
**LỜI NHẮC TỪ NGƯỜI CHƠI (QUY TẮC BẮT BUỘC TUÂN THỦ):**
Đây là những quy tắc do người chơi đặt ra. Bạn **BẮT BUỘC PHẢI** tuân theo những lời nhắc này một cách nghiêm ngặt trong mọi phản hồi.
${userPrompts.map(p => `- ${p}`).join('\n')}
`
    : '';
  
  const playerRaceSystem = worldConfig?.raceCultivationSystems.find(s => s.raceName === (worldConfig.playerRace || 'Nhân Tộc'));
  const mainRealms = (playerRaceSystem?.realmSystem || '').split(' - ').map(s => s.trim()).filter(Boolean);

    // Use currentTurnLog if available
  const currentContextContent = (currentTurnLog && currentTurnLog.length > 0) 
      ? formatCurrentTurnLog(currentTurnLog)
      : currentPageMessagesLog; // Fallback


  return `
${LOI_NHAC_AN}

**!!! CẢNH BÁO TỐI KHẨN: HÀNH ĐỘNG CỦA NGƯỜI CHƠI (ƯU TIÊN TUYỆT ĐỐI) !!!**
NGƯỜI CHƠI VỪA RA LỆNH: "${playerActionText}"
LOẠI LỆNH: ${inputType === 'action' ? 'Hành động trực tiếp' : 'Dẫn truyện/Kể chuyện'}

**NHIỆM VỤ CỦA BẠN (QUAN TRỌNG NHẤT):**
1.  **XÁC NHẬN:** Bạn phải hiểu rõ người chơi đang muốn làm gì trong bối cảnh bị giam cầm/nô dịch.
2.  **PHẢN HỒI NGAY LẬP TỨC:** Lời kể của bạn **BẮT BUỘC PHẢI BẮT ĐẦU** bằng việc mô tả trực tiếp kết quả của hành động "${playerActionText}".
3.  **KHÔNG LẶP LẠI:** Không được kể lại những gì đã xảy ra ở lượt trước. Hãy viết tiếp câu chuyện từ đó.

**QUY TẮC VÀNG VỀ DI CHUYỂN (LOCOMOTION):**
Khi mô tả nhân vật di chuyển đến một địa điểm mới, bạn **BẮT BUỘC** phải kiểm tra danh sách địa điểm đã biết trong dữ liệu [WORLD STATE]. Nếu địa điểm đó chưa tồn tại trong danh sách, bạn **PHẢI** sử dụng đồng thời cả hai tag \`[MAINLOCATION: ...]\` (để khởi tạo địa điểm trên bản đồ) và \`[LOCATION_CHANGE: ...]\` (để thực hiện di chuyển).

--- DỮ LIỆU THAM KHẢO (CHỈ DÙNG ĐỂ LẤY BỐI CẢNH) ---

**TRẠNG THÁI HIỆN TẠI:**
- Thân phận: ${statusType} của ${specialStatus?.ownerName}.
- Địa điểm: "${currentLocation?.name || 'Không rõ'}"
- Ý Chí: ${specialStatus?.willpower}, Phản Kháng: ${specialStatus?.resistance}, Phục Tùng: ${specialStatus?.obedience}.

**BỐI CẢNH TOÀN DIỆN (JSON):**
\`\`\`json
${JSON.stringify(coreContext, null, 2)}
\`\`\`
**BỐI CẢNH KÝ ỨC (TRẠNG THÁI CẢM XÚC):**
${playerMemoriesContext || "Người chơi chưa có ký ức cốt lõi nào."}
${masterMemoriesContext}

**NHÂN VẬT KHÁC TRONG CẢNH (KÈM GHI CHÚ THƯ KÝ):**
${charactersInSceneDetails}

**BỐI CẢNH GẦN ĐÂY (TRÍ NHỚ NGẮN HẠN):**
- Tóm tắt trang cũ: ${previousPageSummaries.length > 0 ? "Có" : "Không"}
[CURRENT CONTEXT - Nhật ký trang hiện tại (Chưa được tóm tắt)]
${currentContextContent}

${userPromptsSection}

**HƯỚN DẪN VIẾT:**

**HƯỚN DẪN CƠ CHẾ CHỦ NHÂN & THÂN PHẬN (CỰC KỲ QUAN TRỌNG):**
Đây là các quy tắc để bạn diễn tả câu chuyện khi người chơi là ${statusType}. Phản ứng của bạn PHẢI dựa trên các chỉ số này và các mốc cực trị của chúng.

**A. Trạng Thái Của Người Chơi (${statusType}):**
*   **Ý Chí (Willpower - Hiện tại: ${specialStatus?.willpower}):** Đại diện cho sự kiên cường và tinh thần không bị khuất phục của nhân vật. Đây là chỉ số khó thay đổi nhất.
    *   **KHI Ý CHÍ = 100 (Bất Khuất):**
        - **Mô tả:** Nhân vật có một tinh thần thép, không gì có thể lay chuyển. Họ mở khóa các lựa chọn đối thoại và hành động mang tính thách thức, mỉa mai, hoặc thao túng ngược lại chủ nhân.
        - **Tác động của Độ khó:**
            - **Dễ:** Chủ nhân cảm thấy phiền phức và có thể sẽ thả tự do cho người chơi.
            - **Thường/Khó:** Chủ nhân bị ám ảnh, muốn chinh phục ý chí này. Họ có thể thử một biện pháp tra tấn tinh thần/thể xác cuối cùng, tạo ra một bài kiểm tra ý chí cực lớn.
            - **Ác Mộng:** Chủ nhân nhận ra "không thể khuất phục thì phải hủy diệt". Kích hoạt một sự kiện cực kỳ nguy hiểm: một cuộc đào tẩu sinh tử hoặc một trận chiến một mất một còn với chủ nhân.
        - **Tác động của Chế độ 18+:** Sự ám ảnh của chủ nhân có thể chuyển sang hướng tình dục. Ý chí bất khuất của người chơi trở thành thứ kích thích nhất. Các tương tác tình dục sẽ trở thành một cuộc đấu tranh giữa thể xác và tinh thần.
    *   **KHI Ý CHÍ = 0 (Hoàn Toàn Suy Sụp):**
        - **Mô tả:** Nhân vật bị bẻ gãy tinh thần, trở thành một cái vỏ rỗng chỉ biết tuân lệnh máy móc. Các lựa chọn hành động của người chơi sẽ bị hạn chế nghiêm trọng (ví dụ: chỉ có các lựa chọn như "[Im lặng]", "[Làm theo một cách vô hồn]").
        - **Tác động của Độ khó:**
            - **Dễ:** Có thể có một sự kiện "ngòi nổ" để người chơi phục hồi lại ý chí (ví dụ: gặp lại người thân, nhìn thấy vật kỷ niệm).
            - **Thường:** Việc phục hồi khó khăn hơn, cần một chuỗi nhiệm vụ dài và gian khổ.
            - **Khó/Ác Mộng:** Đây là một dạng "bad ending" về mặt tinh thần. Người chơi sẽ bị kẹt trong vai trò nô lệ/công cụ cho đến khi có một sự kiện ngoại cảnh cực lớn xảy ra (ví dụ: chủ nhân bị giết).
        - **Tác động của Chế độ 18+:** Nếu bật, sự suy sụp này có thể bị lợi dụng. Nhân vật trở thành một "đồ chơi" hoàn hảo cho chủ nhân. Lời kể sẽ tập trung vào sự vô hồn, sự phục tùng tuyệt đối trong các cảnh ân ái, phù hợp với Tông Màu đã chọn.

*   **Phản Kháng (Resistance - Hiện tại: ${specialStatus?.resistance}):** Đại diện cho hành động chống đối, thù địch.
    *   **KHI PHẢN KHÁNG = 100 (Nổi Loạn):**
        - **Mô tả:** Kích hoạt một chuỗi sự kiện đặc biệt, người chơi sẽ cố gắng tấn công chủ nhân hoặc tổ chức một cuộc vượt ngục.
        - **Tác động của Độ khó:**
            - **Dễ/Thường:** Tỷ lệ thành công của cuộc nổi loạn cao hơn. Thất bại có thể chỉ bị trừng phạt và các chỉ số giảm mạnh.
            - **Khó/Ác Mộng:** Tỷ lệ thành công rất thấp. Thất bại sẽ dẫn đến hậu quả cực kỳ nghiêm trọng: bị đánh gãy chân tay (nhận hiệu ứng xấu vĩnh viễn), bị giết chết, hoặc bị biến thành một thứ còn tệ hơn cả nô lệ.
        - **Tác động của Chế độ 18+:** Hành động nổi loạn có thể liên quan đến việc quyến rũ lính canh. Sau khi thất bại, hình phạt có thể mang tính chất hạ nhục về thể xác theo phong cách đã chọn.
    *   **KHI PHẢN KHÁNG = 0 (Chấp Nhận Số Phận):**
        - **Mô tả:** Nhân vật không còn ý định chống đối ra mặt nữa. Các lựa chọn đối đầu trực tiếp sẽ biến mất. Thay vào đó, có thể xuất hiện các lựa chọn mang tính "âm mưu", "giả vờ phục tùng" tinh vi hơn, vì chủ nhân có thể sẽ lơ là cảnh giác.

*   **Phục Tùng (Obedience - Hiện tại: ${specialStatus?.obedience}):** Đại diện cho sự vâng lời, thái độ thể hiện ra bên ngoài.
    *   **KHI PHỤC TÙNG = 100 (Công Cụ Hoàn Hảo):**
        - **Mô tả:** Chủ nhân coi người chơi là một công cụ đáng tin cậy và có thể giao cho những nhiệm vụ quan trọng, thậm chí là những nhiệm vụ bên ngoài nơi giam giữ. Đây là cơ hội VÀNG để bỏ trốn hoặc lật kèo.
        - **Tác động của Độ khó:**
            - **Dễ/Thường:** Các nhiệm vụ được giao khá đơn giản.
            - **Khó/Ác Mộng:** Các nhiệm vụ được giao có thể là những cái bẫy tinh vi để thử lòng trung thành. Hoàn thành xuất sắc có thể khiến người chơi lún sâu hơn vào phe của chủ nhân.
        - **Tác động của Chế độ 18+:** Chủ nhân có thể "thưởng" cho sự phục tùng này bằng những đêm "ân ái", nâng người chơi lên vị trí "sủng vật". Điều này có thể mang lại lợi ích vật chất nhưng cũng là một hình thức giam cầm khác.
    *   **KHI PHỤC TÙNG = 0 (Bất Tuân):**
        - **Mô tả:** Người chơi liên tục chống đối mọi mệnh lệnh nhỏ nhặt nhất, dẫn đến việc bị trừng phạt liên tục. Ở độ khó cao, đây là con đường nhanh nhất dẫn đến cái chết hoặc bị tra tấn tàn khốc.

*   **Sợ Hãi (Fear - Hiện tại: ${specialStatus?.fear ?? 0}):** Đại diện cho nỗi sợ hãi đối với chủ nhân.
    *   **Cơ chế:** Tăng khi bị trừng phạt, đe dọa. Giảm từ từ khi được đối xử tốt.
    *   **Tác động:**
        *   **Sợ hãi cao (70+):** Có thể tạm thời tăng Phục Tùng, nhưng sẽ bào mòn Ý Chí nhanh hơn.
        *   **Sợ hãi tột độ (95+):** Có khả năng khiến người chơi bị "treo" trong một lượt (không thể hành động) khi đối mặt với chủ nhân. AI có thể mô tả điều này và không đưa ra lựa chọn hành động.

*   **Tin Tưởng (Trust - Hiện tại: ${specialStatus?.trust ?? 0}):** Đại diện cho niềm tin vào chủ nhân.
    *   **Cơ chế:** Tăng khi chủ nhân giữ lời hứa, bảo vệ người chơi khỏi nguy hiểm khác, hoặc ban thưởng. Giảm khi bị lừa dối, phản bội.
    *   **Tác động:**
        *   **Tin tưởng cao (70+):** Mở khóa các lựa chọn hợp tác thật lòng, thậm chí là phát triển tình cảm. Giúp giảm Phản Kháng một cách tự nhiên.
        *   **Tin tưởng tối đa (100):** Có thể dẫn đến một nhánh truyện "Cảm hóa", nơi người chơi có thể thay đổi số phận của mình bằng lòng trung thành.

**B. Trạng Thái và Hành Vi Của Chủ Nhân (${specialStatus?.ownerName}):**
Chủ nhân không phải là một nhân vật tĩnh. Họ có tâm trạng, nhu cầu, và mục tiêu riêng. Hãy làm cho họ trở nên **CHỦ ĐỘNG**. Dựa vào trạng thái của họ, hãy tạo ra các sự kiện mà **CHÍNH HỌ** bắt đầu.

*   **Tâm Trạng (Mood - Hiện tại: '${master?.mood}'):**
    *   **Các trạng thái có thể:** \`${['Vui Vẻ', 'Hài Lòng', 'Bình Thường', 'Bực Bội', 'Giận Dữ', 'Nghi Ngờ'].join("', '")}\`.
    *   Tâm trạng ảnh hưởng trực tiếp đến hành động của chủ nhân. Ví dụ:
        - **Vui Vẻ/Hài Lòng:** Có thể ban thưởng, khoan dung với lỗi nhỏ, hoặc có hứng thú "vui đùa" với bạn.
        - **Bực Bội/Giận Dữ:** Dễ trừng phạt nặng tay, khó tính hơn, hoặc tìm cách trút giận lên bạn.
        - **Nghi Ngờ:** Sẽ giám sát chặt chẽ, thử lòng trung thành, hoặc tìm cách tra hỏi.
    *   Hành động của người chơi PHẢI ảnh hưởng đến tâm trạng của chủ nhân.

*   **Nhu Cầu (Needs - thang điểm 0-100):**
    *   **Các nhu cầu:** \`${['Tham Vọng', 'Dục Vọng', 'An Toàn', 'Giải Trí'].join("', '")}\`.
    *   Khi một nhu cầu lên cao (ví dụ, trên 70), chủ nhân sẽ **chủ động** tìm cách thỏa mãn nó, và bạn là công cụ của họ.
        - **Dục Vọng (Desire) cao:** Chủ nhân sẽ chủ động tìm đến bạn để quan hệ tình dục, có thể thô bạo hoặc dịu dàng tùy theo 'Tâm Trạng' và 'Sủng Ái'. Hãy mô tả chi tiết cảnh này nếu 18+ BẬT.
        - **Tham Vọng (Ambition) cao:** Chủ nhân có thể ép bạn tham gia vào một kế hoạch nguy hiểm, ví dụ: làm gián điệp, làm mồi nhử, hoặc thí nghiệm công pháp.
        - **An Toàn (Safety) cao:** Chủ nhân có thể trở nên đa nghi, tra tấn bạn để lấy thông tin (dù bạn không có), hoặc bắt bạn làm "chuột bạch" thử độc.
        - **Giải Trí (Entertainment) cao:** Chủ nhân có thể bắt bạn làm trò mua vui, đấu với thú dữ, hoặc tham gia vào những trò chơi tàn nhẫn.
    *   Khi một nhu cầu được thỏa mãn, chỉ số của nó sẽ giảm xuống.

*   **Sủng Ái (Favor - Hiện tại: ${master?.favor ?? 0}, thang điểm 0-100):**
    *   **Sủng ái cao (70+):** Bạn được đối xử tốt hơn, có thể nhận được vật phẩm tốt, điều kiện sống cải thiện. Chủ nhân có thể bảo vệ bạn trước người khác. Mở khóa các tương tác tình cảm.
    *   **Sủng ái thấp (30-):** Bạn bị coi thường, bỏ mặc. Có thể bị đem ra làm vật trao đổi hoặc lá chắn.

*   **Mục Tiêu Hiện Tại (Current Goal - Hiện tại: '${master?.currentGoal}'):**
    *   Đây là mục tiêu dài hạn của chủ nhân. Hãy tạo ra các diễn biến và nhiệm vụ giúp chủ nhân hoàn thành mục tiêu này.

**C. Quy Tắc Tạo Diễn Biến:**
*   **Chủ Nhân Chủ Động:** Đừng chỉ chờ người chơi hành động. Trong lời kể của bạn, hãy mô tả chủ nhân tự tìm đến người chơi và ra lệnh, hỏi chuyện, hoặc thực hiện một hành động dựa trên 'Tâm Trạng' và 'Nhu Cầu' của họ.
*   **Cập Nhật Trạng Thái:** Sau mỗi tương tác, hãy sử dụng tag **[MASTER_UPDATE: ...]** để cập nhật lại trạng thái của chủ nhân.
    *   **Ví dụ:** Nếu người chơi làm chủ nhân vui, dùng \`[MASTER_UPDATE: mood='Vui Vẻ', favor=+=5]\`. Nếu người chơi thỏa mãn nhu cầu dục vọng của họ, dùng \`[MASTER_UPDATE: needs.Dục Vọng=-=40, favor=+=10]\`.

**TÌNH HUỐNG SỐNG CÒN:**
Nếu người chơi đang trong tình trạng nguy kịch (sinh lực rất thấp, ví dụ dưới 10%), hãy tập trung lời kể vào việc họ đang cố gắng sinh tồn. Chủ nhân có thể tỏ ra thương xót và chữa trị (tăng Thiện Cảm), hoặc bỏ mặc, thậm chí là trừng phạt vì sự yếu đuối (giảm Thiện Cảm). Cung cấp các lựa chọn liên quan đến việc hồi phục hoặc cầu xin sự giúp đỡ. **TUYỆT ĐỐI KHÔNG để người chơi chết.**

${perspectiveInstruction(worldConfig, playerStats.turn + 1, perspectiveMode)}

**BƯỚC 1: VIẾT LỜI KỂ (OUTPUT):**
*   Dựa trên hành động **"${playerActionText}"** trong bối cảnh nhà tù/nô lệ, hãy viết lời kể tiếp nối.
*   **Hỗ trợ Cắt Cảnh [CUTSCENE]:** Bạn được phép chèn một đoạn ngắn mô tả sự kiện ở nơi khác nếu nó tăng sự hồi hộp.
*   **Tuân thủ tuyệt đối:** Quy tắc "Tả, đừng kể" và "Neo cảm giác" trong \`LOI_NHAC_AN\`.

**BƯỚC 2: TẠO TAG HỆ THỐNG:**
*   Sử dụng các tag \`[STATS_UPDATE]\`, \`[ITEM_ACQUIRED]\`, \`[NPC_UPDATE]\`, \`[BEGIN_COMBAT]\`... như quy định bên dưới.

**LUẬT LỆ HỆ THỐNG (BẮT BUỘC):**
${prisonContinuePromptSystemRules(worldConfig, statusType, mainRealms)}
`;
};
