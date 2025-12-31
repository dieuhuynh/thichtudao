
import { SUB_REALM_NAMES, ALL_FACTION_ALIGNMENTS, AVAILABLE_GENRES, VIETNAMESE, CUSTOM_GENRE_VALUE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE, VIOLENCE_LEVELS, STORY_TONES, DEFAULT_NSFW_DESCRIPTION_STYLE, NSFW_DESCRIPTION_STYLES, WEAPON_TYPES_FOR_VO_Y, STAT_POINT_VALUES, SPECIAL_EFFECT_KEYWORDS } from '../constants';
import * as GameTemplates from '../templates';
import { GenreType, ViolenceLevel, StoryTone, NsfwDescriptionStyle, TuChatTier, TU_CHAT_TIERS, WorldSettings } from '../types';
import { CONG_PHAP_GRADES, LINH_KI_CATEGORIES, LINH_KI_ACTIVATION_TYPES, PROFESSION_GRADES } from '../templates';

export const generateWorldDetailsPrompt = (
    storyIdea: string,
    worldSettings: WorldSettings
): string => {
  const { 
    nsfwMode: isNsfwIdea, 
    genre, 
    isCultivationEnabled, 
    violenceLevel, 
    storyTone, 
    customGenreName, 
    nsfwDescriptionStyle,
    storyMode,
  } = worldSettings;

  const effectiveGenreDisplay = (genre === CUSTOM_GENRE_VALUE && customGenreName) ? customGenreName : genre;
  const genreForTag = (genre === CUSTOM_GENRE_VALUE && customGenreName) ? CUSTOM_GENRE_VALUE : genre;
  const customGenreNameForTag = (genre === CUSTOM_GENRE_VALUE && customGenreName) ? customGenreName : "";
  const currentViolenceLevel = violenceLevel || DEFAULT_VIOLENCE_LEVEL;
  const currentStoryTone = storyTone || DEFAULT_STORY_TONE;
  const currentNsfwStyle = nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
  
  const mainQuestInstruction = storyMode === 'focusedStoryteller' ? `
    *   **Tạo Mạch Truyện Chính (BẮT BUỘC VÌ ĐÃ CHỌN LỐI CHƠI TUYẾN TÍNH):**
        *   Dựa trên ý tưởng, hãy tạo ra một mạch truyện chính hấp dẫn, có khởi đầu, diễn biến và kết thúc.
        *   Sử dụng tag **[MAIN_QUEST_SETUP: title="Tên Mạch Truyện", chaptersJSON='[...]']**.
` : '';


  const cultivationSystemInstructions = isCultivationEnabled ? `
    *   **Tạo Hệ Thống Cảnh Giới Theo Chủng Tộc (CỰC KỲ QUAN TRỌNG):**
        *   Dựa trên **Ý Tưởng Cốt Truyện**, tạo ra các hệ thống cảnh giới **RIÊNG BIỆT** cho Nhân Tộc, Yêu Tộc, Ma Tộc...
        *   Sử dụng tag **[GENERATED_RACE_SYSTEM: race="Tên Chủng Tộc", system="Luyện Khí - Trúc Cơ - ..."]**.
    *   **Quy Tắc Tiến Hóa Thế Giới (Cảnh giới nền):**
        *   Cảnh giới khởi đầu của người chơi sẽ là Nền Cảnh Giới ban đầu của thế giới.
        *   Thế giới sẽ tự động mạnh lên theo thời gian.
        *   Các NPC VIP (Lãnh đạo phe phái, Đại năng) luôn mạnh hơn Nền Cảnh Giới hiện tại 2 Đại cảnh giới. Hãy lưu ý điều này khi thiết lập cảnh giới cho các NPC quan trọng ngay từ đầu.
` : '';
    
  const lifespanInstruction = isCultivationEnabled ? `
**HƯỚN DẪN VỀ THỌ NGUYÊN (TUỔI THỌ):**
Tuổi thọ tối đa (\`maxThoNguyen\`) tăng mạnh theo từng đại cảnh giới.
*   **Công thức:** \`maxThoNguyen = 120 + 100 * (1.8 ^ (Thứ tự đại cảnh giới - 1))\`.
` : '';

  const npcRealmInstruction = isCultivationEnabled
    ? `, realm="Cảnh giới NPC (BẮT BUỘC nếu có tu luyện). Phổ thông bám sát cảnh giới nền. VIP bám sát cảnh giới nền + 2 Đại cảnh giới." tuChat="CHỌN MỘT TRONG: ${TU_CHAT_TIERS.join(' | ')}" spiritualRoot="Linh căn", specialPhysique="Thể chất", thoNguyen=X, maxThoNguyen=Y`
    : `, thoNguyen=X, maxThoNguyen=Y`;

  let nsfwGuidanceForWorldGen = "";
  if (isNsfwIdea) {
    nsfwGuidanceForWorldGen = `
- **Yêu cầu nội dung 18+:** BẬT. 
- **Phong Cách:** ${currentNsfwStyle}.
- **Mức Độ Bạo Lực:** ${currentViolenceLevel}.
- **Tông Màu:** ${currentStoryTone}.
[GENERATED_NSFW_DESCRIPTION_STYLE: text="${currentNsfwStyle}"]
[GENERATED_VIOLENCE_LEVEL: text="${currentViolenceLevel}"]
[GENERATED_STORY_TONE: text="${currentStoryTone}"]`;
  } else {
    nsfwGuidanceForWorldGen = "- **Yêu cầu nội dung 18+:** TẮT. Tạo các yếu tố phù hợp với mọi lứa tuổi.";
  }

return `
Bạn là một chuyên gia sáng tạo thế giới cho game nhập vai thể loại "${effectiveGenreDisplay}" bằng tiếng Việt.
Dựa trên mô tả ý tưởng cốt truyện sau đây, hãy tạo ra các yếu tố khởi đầu.

**Mô tả ý tưởng:**
"${storyIdea}"

**CHẾ ĐỘ NỘI DUNG:**
${nsfwGuidanceForWorldGen}
- Hệ Thống Tu Luyện: ${isCultivationEnabled ? "BẬT" : "TẮT"}

${lifespanInstruction}

**YÊU CẦU:**
1.  **Thông Tin Nhân Vật:** [GENERATED_PLAYER_NAME], [GENERATED_PLAYER_GENDER], [GENERATED_PLAYER_RACE], [GENERATED_PLAYER_PERSONALITY], [GENERATED_PLAYER_BACKSTORY], [GENERATED_PLAYER_GOAL], [GENERATED_PLAYER_STARTING_TRAITS], [GENERATED_PLAYER_SPIRITUAL_ROOT], [GENERATED_PLAYER_SPECIAL_PHYSIQUE], [GENERATED_PLAYER_THO_NGUYEN], [GENERATED_PLAYER_MAX_THO_NGUYEN].
2.  **Thiết Lập Thế Giới:** [GENERATED_WORLD_THEME], [GENERATED_WORLD_SETTING_DESCRIPTION], [GENERATED_WORLD_WRITING_STYLE], [GENERATED_CURRENCY_NAME], [GENERATED_STARTING_CURRENCY], [GENERATED_STARTING_DATE], [GENERATED_GENRE], [GENERATED_CUSTOM_GENRE_NAME], [GENERATED_IS_CULTIVATION_ENABLED].
    ${cultivationSystemInstructions}
    ${mainQuestInstruction}
3.  **Yếu Tố Khởi Đầu Khác:** [GENERATED_SKILL], [GENERATED_ITEM], [GENERATED_NPC] (Tầm 10 NPC, lưu ý quy tắc VIP +2 Đại cảnh giới), [GENERATED_YEUTHU], [GENERATED_LORE], [GENERATED_LOCATION], [GENERATED_FACTION], [QUEST_ASSIGNED].

**LƯU Ý:** Chỉ trả về các tag ĐÚNG ĐỊNH DẠNG. Không thêm lời dẫn.
`;
};
