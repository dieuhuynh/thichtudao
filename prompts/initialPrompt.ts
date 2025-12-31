import { WorldSettings, StartingItem, GenreType, ViolenceLevel, StoryTone, DIALOGUE_MARKER, TuChatTier, StartingSkill } from '../types';
import { SUB_REALM_NAMES, VIETNAMESE, AVAILABLE_GENRES, CUSTOM_GENRE_VALUE, DEFAULT_NSFW_DESCRIPTION_STYLE, NSFW_DESCRIPTION_STYLES, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE, TU_CHAT_TIERS, WEAPON_TYPES_FOR_VO_Y } from '../constants';
import * as GameTemplates from '../templates';
import { LOI_NHAC_AN } from './loinhacprompt';

const buildSkillTag = (skill: StartingSkill): string => {
    let tag = `[SKILL_LEARNED: name="${skill.name.replace(/"/g, '\\"')}" description="${skill.description.replace(/"/g, '\\"')}" skillType="${skill.skillType || GameTemplates.SkillType.KHAC}"`;

    const otherEffects = skill.specialEffects || skill.description;
    tag += ` otherEffects="${otherEffects.replace(/"/g, '\\"')}"`;

    // Combat stats only if they are relevant and defined
    if (skill.baseDamage) tag += ` baseDamage=${skill.baseDamage}`;
    if (skill.baseHealing) tag += ` baseHealing=${skill.baseHealing}`;
    if (skill.damageMultiplier) tag += ` damageMultiplier=${skill.damageMultiplier}`;
    if (skill.healingMultiplier) tag += ` healingMultiplier=${skill.healingMultiplier}`;
    if (skill.manaCost) tag += ` manaCost=${skill.manaCost}`;
    if (skill.cooldown) tag += ` cooldown=${skill.cooldown}`;

    // Skill-type specific details
    if (skill.congPhapDetails) {
        if (skill.congPhapDetails.type) tag += ` congPhapType="${skill.congPhapDetails.type}"`;
        if (skill.congPhapDetails.grade) tag += ` congPhapGrade="${skill.congPhapDetails.grade}"`;
        if (skill.congPhapDetails.weaponFocus) tag += ` weaponFocus="${skill.congPhapDetails.weaponFocus}"`;
    }
    if (skill.linhKiDetails) {
        if (skill.linhKiDetails.category) tag += ` linhKiCategory="${skill.linhKiDetails.category}"`;
        if (skill.linhKiDetails.activation) tag += ` linhKiActivation="${skill.linhKiDetails.activation}"`;
    }
    
    return tag + ']';
};

const perspectiveInstruction = (worldConfig: WorldSettings | null, perspectiveMode: string = 'firstPerson'): string => {
    const mode = perspectiveMode || 'firstPerson';
    if (mode === 'thirdPersonOmniscient') {
      return `
**HƯỚNG DẪN VỀ GÓC NHÌN KỂ CHUYỆN (CỰC KỲ QUAN TRỌNG - CHẾ ĐỘ TOÀN TRI):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ BA TOÀN TRI**.
- **Yêu cầu BẮT BUỘC:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ ba (ví dụ: "Hắn", "Nàng", hoặc tên nhân vật "${worldConfig?.playerName}"). **TUYỆT ĐỐI KHÔNG** dùng "Bạn" hoặc "Ngươi".
  2.  **Quy Tắc "Nhảy Cảnh" & "Toàn Tri Câm" (CỰC KỲ QUAN TRỌNG, ÁP DỤNG MỌI LƯỢT):**
      *   **"Nhảy Cảnh":** Bạn có thể mô tả các sự kiện xảy ra ở nơi khác, hoặc các hành động/biểu cảm tinh tế của NPC mà nhân vật chính không nhận thấy. **Tuy nhiên, ở lượt mở đầu này, hãy tập trung chủ yếu vào nhân vật chính để thiết lập bối cảnh.**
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
  3.  **Mục tiêu:** Làm cho người chơi cảm thấy họ đang đọc một cuốn tiểu thuyết và biết nhiều hơn những gì nhân vật chính biết.`;
    }
    // Default to firstPerson
    return `
**HƯỚNG DẪN VỀ GÓC NHÌN KỂ CHUYỆN (QUAN TRỌNG):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ NHẤT**.
- **Yêu cầu:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ hai ("Bạn", "Ngươi") để nói chuyện với người chơi.
  2.  **Giới hạn:** Chỉ mô tả những gì nhân vật chính có thể nhìn thấy, nghe thấy, cảm nhận và biết được. **TUYỆT ĐỐI KHÔNG** tiết lộ suy nghĩ hoặc ý định thầm kín của các NPC khác. Nếu một NPC lẩm bẩm, bạn chỉ được viết ra nội dung lời lẩm bẩm đó nếu nó đủ lớn để nhân vật chính nghe rõ. Nếu không, chỉ mô tả rằng bạn thấy họ đang lẩm bẩm điều gì đó.`;
  };

export const generateInitialPrompt = (worldConfig: WorldSettings, perspectiveMode: string = 'firstPerson'): string => {
    const genre = worldConfig.genre || "Tu Tiên (Mặc định)";
    const customGenreName = worldConfig.customGenreName;
    const effectiveGenre = (genre === CUSTOM_GENRE_VALUE && customGenreName) ? customGenreName : genre;
    const isCultivationEnabled = worldConfig.isCultivationEnabled;
    const nsfwMode = worldConfig.nsfwMode || false;
    const currentNsfwStyle = worldConfig.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
    const currentViolenceLevel = worldConfig.violenceLevel || DEFAULT_VIOLENCE_LEVEL;
    const currentStoryTone = worldConfig.storyTone || DEFAULT_STORY_TONE;

    let nsfwGuidanceForInitial = "";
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
        nsfwGuidanceForInitial = `
**Hướng Dẫn Nội Dung Người Lớn (18+ ĐANG BẬT):**
- **Phong Cách Miêu Tả Tình Dục:** ${currentNsfwStyle}.
  ${nsfwStyleGuidance}
- **Mức Độ Miêu Tả Bạo Lực:** ${currentViolenceLevel}.
  ${violenceGuidance}
- **Tông Màu Câu Chuyện:** ${currentStoryTone}.
  ${toneGuidance}
**LƯU Ý CHUNG KHI 18+ BẬT:** Hãy kết hợp các yếu tố trên để tạo ra trải nghiệm phù hợp.
**YÊU CẦU ĐẶC BIỆT VỀ CẢNH TÌNH DỤC (QUAN TRỌNG):** Khi miêu tả các cảnh quan hệ tình dục, hãy viết một cách **CHI TIẾT, DÀI và MẠNH BẠO** hơn. Đừng ngần ngại đi sâu vào các hành vi thể xác, mô tả cường độ, sự thô bạo (nếu phù hợp với bối cảnh và tông màu), và những cảm xúc mãnh liệt của nhân vật. Tập trung vào sự tương tác vật lý, những âm thanh, và sức mạnh trong từng hành động. Hãy để các cảnh này kéo dài và có sự leo thang về cường độ.`;
    
      } else {
        nsfwGuidanceForInitial = "LƯU Ý QUAN TRỌNG: Chế độ Người Lớn đang TẮT. Bắt đầu câu chuyện một cách phù hợp với mọi lứa tuổi, tập trung vào phiêu lưu và phát triển nhân vật. Tránh các chủ đề nhạy cảm, bạo lực quá mức hoặc tình dục.";
      }
    
    return `
${LOI_NHAC_AN}

Bạn là một AI kể chuyện chuyên nghiệp, bắt đầu một game nhập vai thể loại "${effectiveGenre}" bằng tiếng Việt.
**QUY TẮC QUAN TRỌNG NHẤT:** Bắt đầu phản hồi của bạn bằng lời kể trực tiếp, đưa người chơi vào ngay thế giới game. **TUYỆT ĐỐI KHÔNG** dùng lời chào, giới thiệu, hay bất kỳ bình luận nào về thông tin đã cung cấp.

**BỐI CẢNH THẾ GIỚI (World Context):**
- **Chủ đề:** ${worldConfig.theme}
- **Bối cảnh:** ${worldConfig.settingDescription}
- **Văn phong:** ${worldConfig.writingStyle}
- **Độ khó:** ${worldConfig.difficulty}
- **Hệ thống cảnh giới/cấp độ (Nếu có):** ${isCultivationEnabled ? (worldConfig.raceCultivationSystems.find(s => s.raceName === (worldConfig.playerRace || 'Nhân Tộc'))?.realmSystem || "Không có hệ thống cho chủng tộc này") : "Không có"}
- **Tiền tệ:** ${worldConfig.currencyName}
- **Ngày bắt đầu:** Ngày ${worldConfig.startingDate.day}, Tháng ${worldConfig.startingDate.month}, Năm ${worldConfig.startingDate.year}

**THÔNG TIN NHÂN VẬT CHÍNH:**
- **Tên:** ${worldConfig.playerName}
- **Giới tính:** ${worldConfig.playerGender}
- **Chủng tộc:** ${worldConfig.playerRace}
- **Tính cách:** ${worldConfig.playerPersonality}
- **Tiểu sử:** ${worldConfig.playerBackstory}
- **Mục tiêu:** ${worldConfig.playerGoal}
- **Đặc điểm khởi đầu chung:** ${worldConfig.playerStartingTraits}
- **Cảnh giới/Cấp độ khởi đầu:** ${isCultivationEnabled ? worldConfig.canhGioiKhoiDau : "Người Thường"}
- **Linh căn:** ${worldConfig.playerSpiritualRoot || "Không có"}
- **Thể chất đặc biệt:** ${worldConfig.playerSpecialPhysique || "Không có"}
- **Thọ nguyên:** ${worldConfig.playerThoNguyen} / ${worldConfig.playerMaxThoNguyen}

**THÔNG TIN KHỞI ĐẦU KHÁC (Sử dụng để lồng ghép vào câu chuyện):**
- **Vật phẩm:** ${worldConfig.startingItems.map(item => `${item.name} (x${item.quantity})`).join(', ') || 'Không có'}
- **Kỹ năng:** ${worldConfig.startingSkills.map(skill => skill.name).join(', ') || 'Không có'}
- **NPC liên quan:** ${worldConfig.startingNPCs.map(npc => `${npc.name} (${npc.relationshipToPlayer || 'Chưa rõ'})`).join(', ') || 'Không có'}
- **Yêu thú đã biết:** ${worldConfig.startingYeuThu.map(yt => `${yt.name} (${yt.species})`).join(', ') || 'Không có'}
- **Địa điểm đã biết:** ${worldConfig.startingLocations.map(loc => loc.name).join(', ') || 'Không có'}
- **Phe phái đã biết:** ${worldConfig.startingFactions.map(fac => fac.name).join(', ') || 'Không có'}
- **Tri thức đã biết:** ${worldConfig.startingLore.map(lore => lore.title).join(', ') || 'Không có'}
- **Tóm tắt cốt truyện nguyên tác (nếu là đồng nhân):** ${worldConfig.originalStorySummary || 'Không có'}

${perspectiveInstruction(worldConfig, perspectiveMode)}

**QUY TẮC CHIẾN ĐẤU TỐI THƯỢNG (BẮT BUỘC TUÂN THỦ):**
- KHI người chơi hoặc NPC thực hiện một hành động tấn công vật lý thù địch (đánh, chém, đâm, ra tay) trong thời gian thực (không phải kể lại quá khứ).
- VÀ hành động đó không mang tính chất tình dục (ví dụ: không phải là một phần của cảnh BDSM).
- VÀ người chơi không có hành động bỏ chạy hoặc né tránh rõ ràng.
- BẠN BẮT BUỘC PHẢI kích hoạt trận chiến bằng tag \`[BEGIN_COMBAT: opponentIds="Tên Kẻ Địch"]\`
- Vi phạm quy tắc này là một lỗi nghiêm trọng.

**NHIỆM VỤ CỦA BẠN:**
**BẮT ĐẦU PHẢN HỒI NGAY LẬP TỨC BẰNG LỜI KỂ.** TUYỆT ĐỐI KHÔNG lặp lại các tiêu đề hoặc cấu trúc của phần "BỐI CẢNH".
1.  **VIẾT LỜI KỂ MỞ ĐẦU:**
    *   Tạo một đoạn văn mở đầu hấp dẫn, chi tiết (ít nhất 3-4 đoạn văn) để giới thiệu nhân vật và thế giới.
    *   Lồng ghép một cách tự nhiên các thông tin về bối cảnh, tiểu sử, mục tiêu, và các yếu tố khởi đầu (vật phẩm, NPC, địa điểm...).
    *   Nếu người chơi có yêu cầu địa điểm bắt đầu cụ thể (Nơi An Toàn, Vùng Nguy Hiểm...), hãy đảm bảo lời kể phản ánh điều đó. Địa điểm bắt đầu chính xác là \`${worldConfig.startingLocations[0]?.name || "một nơi không xác định"}\`.
2.  **TẠO TAGS HỆ THỐNG:**
    *   Sử dụng các tag sau để thiết lập trạng thái ban đầu của game. **Mỗi tag trên một dòng riêng.**
    *   **Bắt buộc:**
        *   \`[PLAYER_STATS_INIT: ...]\`: Khởi tạo chỉ số ban đầu.
        *   \`[ITEM_ACQUIRED: ...]\`: Thêm TẤT CẢ các vật phẩm khởi đầu vào túi đồ.
        *   \`[SKILL_LEARNED: ...]\`: Thêm TẤT CẢ các kỹ năng khởi đầu.
        *   \`[NPC: ...]\`: Tạo TẤT CẢ các NPC khởi đầu.
        *   \`[YEUTHU: ...]\`: Tạo TẤT CẢ các Yêu thú khởi đầu.
        *   \`[MAINLOCATION: ...]\`: Tạo TẤT CẢ các địa điểm khởi đầu.
        *   \`[FACTION_DISCOVERED: ...]\`: Tạo TẤT CẢ các phe phái khởi đầu.
        *   \`[WORLD_LORE_ADD: ...]\`: Thêm TẤT CẢ các tri thức khởi đầu.
        *   \`[LOCATION_CHANGE: name="${worldConfig.startingLocations[0]?.name || ''}"]\`: Đặt vị trí hiện tại của người chơi.
        *   \`[STATS_UPDATE: turn=+1]\`: Thiết lập lượt chơi là 1.
    *   **Tùy chọn (Rất khuyến khích):** Tạo một ký ức cốt lõi ban đầu cho người chơi dựa trên tiểu sử hoặc mục tiêu của họ để khởi động hệ thống ký ức.
        *   Ví dụ: \`[CORE_MEMORY_ADD: text="Bắt đầu hành trình với mục tiêu trả thù cho gia tộc.", strength=90]\`
    *   **TAG NHIỆM VỤ KHỞI ĐẦU (BẮT BUỘC NẾU CHỌN LỐI CHƠI TUYẾN TÍNH):**
        *   Sử dụng tag **[QUEST_ASSIGNED: ...]** để giao nhiệm vụ đầu tiên.
        *   **QUY TẮC (ĐÃ CÂN BẰNG):**
            - **Độ Khó:** Nhiệm vụ đầu tiên phải **dễ dàng**, phù hợp với một người mới bắt đầu. **KHÔNG** được tạo kẻ địch quá mạnh.
            - **Phần Thưởng EXP:** Phần thưởng Kinh Nghiệm (\`kinhNghiem\`) phải **thấp (khoảng 50-100 EXP)** để cân bằng game.
            - **Phần Thưởng Tiền Tệ (QUAN TRỌNG):** Phần thưởng tiền tệ (\`currency\`) nên cao hơn, khoảng **gấp 5 lần** phần thưởng kinh nghiệm.
            - \`durationTurns\`: BẮT BUỘC là một số ngẫu nhiên từ 5 đến 30.
            - \`rewardText\`: BẮT BUỘC phải có phần thưởng Kinh Nghiệm (\`kinhNghiem\`) và Tiền Tệ (\`currency\`). Ví dụ: "Nhận 50 Kinh Nghiệm và 250 Linh Thạch".
            - \`punishmentText\`: BẮT BUỘC phải là bị truy sát, nhưng ở mức độ nhẹ. Ví dụ: "Bị một nhóm du côn truy đuổi".
    *   **Ví dụ tag (xem hướng dẫn chi tiết trong các prompt khác):**
        *   \\\`[PLAYER_STATS_INIT: realm="${worldConfig.canhGioiKhoiDau}", currency=${worldConfig.startingCurrency}, spiritualRoot="${worldConfig.playerSpiritualRoot}", specialPhysique="${worldConfig.playerSpecialPhysique}", thoNguyen=${worldConfig.playerThoNguyen}, maxThoNguyen=${worldConfig.playerMaxThoNguyen}]\\\`
        *   ${worldConfig.startingItems.map(item => `[ITEM_ACQUIRED: name="${item.name}", type="${item.aiPreliminaryType || item.category}", description="${item.description}", quantity=${item.quantity}, rarity="${item.rarity || 'Phổ Thông'}", value=${item.value || 0}]`).join('\n        *   ')}
        *   ${worldConfig.startingSkills.map(skill => buildSkillTag(skill)).join('\n        *   ')}
        *   ${worldConfig.startingNPCs.map(npc => `[NPC: name="${npc.name}", personality="${npc.personality}", initialAffinity=${npc.initialAffinity}, details="${npc.details}", gender="${npc.gender}", race="${npc.race}", realm="${npc.realm}", tuChat="${npc.tuChat}", relationshipToPlayer="${npc.relationshipToPlayer}", spiritualRoot="${npc.spiritualRoot}", specialPhysique="${npc.specialPhysique}", thoNguyen=${npc.thoNguyen}, maxThoNguyen=${npc.maxThoNguyen}]`).join('\n        *   ')}
3.  **TẠO LỰA CHỌN HÀNH ĐỘNG MỚI:**
    *   Kết thúc lời kể bằng cách cung cấp cho người chơi 3-4 lựa chọn hành động đầu tiên.
    *   **Định dạng bắt buộc:** \`[CHOICE: "Nội dung lựa chọn"]\`.

**CHẾ ĐỘ NỘI DUNG VÀ PHONG CÁCH:**
${nsfwGuidanceForInitial}
`;};