
import { KnowledgeBase, Skill, NPC, Wife, Slave, DIALOGUE_MARKER } from '../types';
import * as GameTemplates from '../templates';
import { VIETNAMESE, DEFAULT_NSFW_DESCRIPTION_STYLE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE } from '../constants';

export const generateCultivationSessionPrompt = (
    kb: KnowledgeBase,
    cultivationType: 'skill' | 'method',
    duration: number, // in turns
    currentPageMessagesLog: string,
    previousPageSummaries: string[],
    lastNarrationFromPreviousPage?: string,
    skill?: Skill, // for skill cultivation
    method?: Skill, // for method cultivation. It's also of type Skill
    partner?: NPC | Wife | Slave // for dual cultivation
): string => {
    const { playerStats, worldConfig } = kb;
    const isNsfw = worldConfig?.nsfwMode || false;
    const nsfwStyle = worldConfig?.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
    const currentDifficultyName = worldConfig?.difficulty || 'Thường';
    const currentViolenceLevel = worldConfig?.violenceLevel || DEFAULT_VIOLENCE_LEVEL;
    const currentStoryTone = worldConfig?.storyTone || DEFAULT_STORY_TONE;
    const currentLocation = kb.discoveredLocations.find(l => l.id === kb.currentLocationId);

    let difficultyGuidanceText = "";
    switch (currentDifficultyName) {
        case 'Dễ': difficultyGuidanceText = VIETNAMESE.difficultyGuidanceEasy; break;
        case 'Thường': difficultyGuidanceText = VIETNAMESE.difficultyGuidanceNormal; break;
        case 'Khó': difficultyGuidanceText = VIETNAMESE.difficultyGuidanceHard; break;
        case 'Ác Mộng': difficultyGuidanceText = VIETNAMESE.difficultyGuidanceNightmare; break;
        default: difficultyGuidanceText = VIETNAMESE.difficultyGuidanceNormal;
    }

    let nsfwGuidanceCombined = "";
    if (isNsfw) {
        let nsfwStyleGuidance = "";
        switch (nsfwStyle) {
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
**CHẾ ĐỘ NỘI DUNG VÀ PHONG CÁCH (QUAN TRỌNG):**
- **Yêu cầu nội dung 18+:** BẬT.
- **Phong Cách Miêu Tả Tình Dục:** ${nsfwStyle}.
  - ${nsfwStyleGuidance}
- **Mức Độ Miêu Tả Bạo Lực:** ${currentViolenceLevel}.
  - ${violenceGuidance}
- **Tông Màu Câu Chuyện:** ${currentStoryTone}.
  - ${toneGuidance}
Lưu ý: Hãy đảm bảo lời kể của bạn phản ánh đúng các cài đặt này.
**YÊU CẦU ĐẶC BIỆT VỀ CẢNH TÌNH DỤC (QUAN TRỌNG):**
- **Văn phong "Dục văn táo bạo":** Mô tả cảnh tình dục một cách chi tiết, không ngần ngại sử dụng các tình tiết khiêu dâm nặng đô. Tập trung vào âm thanh (tiếng da thịt "bạch bạch", rên rỉ, tiếng nước ướt át), các tư thế đa dạng, cảm xúc mãnh liệt, lời đối thoại khiêu dâm, và tình trạng làn da (mồ hôi ướt đẫm, ma sát...).
- **Cường độ mạnh bạo:** Các nhân vật đều làm tình một cách mạnh bạo, dứt khoát.
- **Không có hồi kết:** Cả hai bên liên tục phun trào dịch tình. Xuất tinh một lần không phải là kết thúc, mà có thể là khởi đầu cho hiệp tiếp theo.
- **Đối thoại và Rên rỉ:**
  - Trong khi bị côn thịt thúc mạnh, nhân vật nữ thường rên rỉ đứt quãng: "${DIALOGUE_MARKER}A...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Ưm...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Đau...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Chậm.. chậm lại...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Chờ... chờ đã...${DIALOGUE_MARKER}", "${DIALOGUE_MARKER}Nhanh quá... sắp ra...${DIALOGUE_MARKER}".
  - Nhân vật chính có thể có những cuộc giao tiếp đặc biệt, ví dụ hỏi đối tác một câu hỏi. Khi đối tác đang trả lời, nhân vật chính sẽ thúc mạnh, làm gián đoạn câu nói bằng những tiếng rên rỉ, nhưng đối tác vẫn sẽ cố gắng hoàn thành câu trả lời của mình qua những tiếng nấc.
`;
    } else {
        nsfwGuidanceCombined = "**CHẾ ĐỘ NỘI DUNG VÀ PHONG CÁCH:** Chế độ Người Lớn đang TẮT. Vui lòng tạo ra các vật phẩm có tên và mô tả phù hợp với mọi lứa tuổi.";
    }
    
    let header = `Bạn là một AI kể chuyện, chuyên mô tả lại quá trình tu luyện của nhân vật trong một thế giới tu tiên.`;
    let mainRequest = '';
    let successFactors = `- Cảnh giới của người chơi (${playerStats.realm})\n- Linh căn của người chơi (${playerStats.spiritualRoot})\n- Thể chất của người chơi (${playerStats.specialPhysique})\n- May mắn`;
    let failureFactors = `- Tâm ma quấy nhiễu\n- Vận rủi`;
    let partnerUpdateTag = '';

    if (cultivationType === 'skill') {
        header += ` Người chơi đang cố gắng tu luyện để tăng độ thuần thục của một Linh Kĩ.`;
        mainRequest = `**YÊU CẦU:**
- **Mục tiêu:** Tăng độ thuần thục cho Linh Kĩ: **${skill?.name || 'Không rõ'}**.
- **Mô tả kỹ năng:** ${skill?.description || 'Không rõ'}.
- **Độ thuần thục hiện tại:** ${skill?.proficiencyTier || 'Sơ Nhập'} (${skill?.proficiency || 0}/${skill?.maxProficiency || 100}).
- **Thời gian tu luyện:** ${duration} lượt.`;
        successFactors += `\n- Ngộ tính của người chơi\n- Sự tương thích của kỹ năng với linh căn/thể chất`;
        failureFactors += `\n- Công pháp tu luyện không phù hợp`;
    } else { // method
        if (partner) { // Dual cultivation
            header += ` Người chơi đang tiến hành song tu với ${partner.name}.`;
            mainRequest = `**YÊU CẦU:**
- **Mục tiêu:** Tu luyện theo công pháp Song Tu **${method?.name || 'Không rõ'}** cùng với **${partner.name}**.
- **Mô tả công pháp:** ${method?.description || 'Không rõ'}.
- **Thời gian tu luyện:** ${duration} lượt.`;
            successFactors += `\n- Sự phối hợp ăn ý giữa hai người\n- Độ thiện cảm cao giữa hai người (${partner.affinity})\n- Cảnh giới của bạn đồng tu (${partner.realm})`;
            failureFactors += `\n- Bất đồng trong quá trình tu luyện\n- Độ thiện cảm thấp`;
            partnerUpdateTag = `*   **Cập nhật bạn đồng tu:** Dùng tag \\\`[${(partner as any).entityType === 'wife' ? 'WIFE_UPDATE' : 'SLAVE_UPDATE'}: name="${partner.name}", affinity="+=X", statsJSON='{"kinhNghiem": "+=Y"}']\\\` để thể hiện sự tiến bộ của họ.`;
        } else { // Solo cultivation
            header += ` Người chơi đang bế quan tu luyện để tăng tu vi.`;
            mainRequest = `**YÊU CẦU:**
- **Mục tiêu:** Tăng trưởng kinh nghiệm/tu vi bằng cách tu luyện theo công pháp **${method?.name || 'Không rõ'}**.
- **Mô tả công pháp:** ${method?.description || 'Không rõ'}.
- **Thời gian tu luyện:** ${duration} lượt.`;
            successFactors += `\n- Chất lượng của công pháp tu luyện (${method?.congPhapDetails?.grade || 'Không rõ'})\n- Nồng độ linh khí tại ${currentLocation?.name || 'nơi tu luyện'}`;
            failureFactors += `\n- Bị ngoại cảnh quấy nhiễu`;
        }
    }

    const contextBlock = `
**BỐI CẢNH CÁC SỰ KIỆN GẦN ĐÂY (Để tham khảo và lấy cảm hứng):**
- **Tóm tắt các trang trước:**
${previousPageSummaries.length > 0 ? previousPageSummaries.join("\n\n") : "Không có."}
- **Diễn biến gần nhất (lượt trước):**
${lastNarrationFromPreviousPage || "Không có."}
- **Diễn biến chi tiết trang hiện tại:**
${currentPageMessagesLog || "Không có."}
`;
    
    const prompt = `
${header}

**BỐI CẢNH THẾ GIỚI:**
- **Chủ đề:** ${worldConfig?.theme || 'Chưa xác định'}
- **Độ khó:** ${currentDifficultyName}
${nsfwGuidanceCombined}
${contextBlock}

${mainRequest}

**NHIỆM VỤ CỦA BẠN (AI):**
1.  **VIẾT LỜI KỂ:**
    *   Mô tả chi tiết quá trình tu luyện trong ${duration} lượt.
    *   **QUY TẮC THÀNH BẠI:** Dựa vào **Độ khó** và các yếu tố bên dưới, hãy quyết định xem quá trình tu luyện có thuận lợi hay không.
        - **Yếu tố thành công:**\n${successFactors}
        - **Yếu tố thất bại:**\n${failureFactors}
    *   **Nội dung lời kể:**
        - Nếu thuận lợi: Mô tả cảm giác linh lực/kiến thức dồi dào, sự tiến bộ rõ rệt.
        - Nếu gặp trở ngại: Mô tả khó khăn (tẩu hỏa nhập ma nhẹ, tâm ma, bị quấy rầy) và cách nhân vật vượt qua (hoặc không).
        - Nếu là song tu và chế độ 18+ BẬT, hãy mô tả chi tiết cảnh ân ái hòa quyện với quá trình tu luyện theo phong cách "${nsfwStyle}".

2.  **TẠO TAGS HỆ THỐNG:**
    *   **Cập nhật thời gian:** Dùng tag \\\`[CHANGE_TIME: ngay=X]\`\\\` để thể hiện thời gian tu luyện đã trôi qua. **X** phải bằng với **số lượt / 3**. Ví dụ: 30 lượt = 10 ngày.
    *   **Cập nhật chỉ số người chơi:**
        - Nếu tu luyện công pháp: Dùng tag \\\`[STATS_UPDATE: kinhNghiem=+=X%]\`\\\` để tăng kinh nghiệm. **X** là một con số hợp lý, phản ánh kết quả tu luyện.
        - Nếu tu luyện kỹ năng: Dùng tag \\\`[SKILL_UPDATE: name="${skill?.name}", proficiency=+=Y]\`\\\` để tăng độ thuần thục. **Y** là một con số hợp lý.
    ${partnerUpdateTag}
    *   **Hậu quả thất bại:** Nếu tu luyện thất bại, có thể dùng các tag như \\\`[STATS_UPDATE: sinhLuc=-=Z]\`\\\` (tổn thương) hoặc \\\`[STATUS_EFFECT_APPLY: ...]\`\\\` (tẩu hỏa nhập ma).
    *   **KHÔNG** dùng tag [CHOICE].

**VÍ DỤ (Tu luyện công pháp thành công):**
(Lời kể bạn viết ra sẽ nằm ở đây)
Sau 10 ngày bế quan, linh lực trong cơ thể bạn trở nên tinh thuần hơn, tu vi cũng có chút tiến triển.
[CHANGE_TIME: ngay=10]
[STATS_UPDATE: kinhNghiem=+=25%]
`;
    // FIX: A function whose declared type is neither 'undefined', 'void', nor 'any' must return a value.
    return prompt;
};
