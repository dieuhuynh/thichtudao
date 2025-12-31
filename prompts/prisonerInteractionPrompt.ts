import { KnowledgeBase, Prisoner, WorldSettings } from '../types';
import { VIETNAMESE, DEFAULT_NSFW_DESCRIPTION_STYLE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE } from '../constants';

const perspectiveInstruction = (worldConfig: WorldSettings | null, perspectiveMode: string = 'firstPerson'): string => {
    const mode = perspectiveMode || 'firstPerson';
    if (mode === 'thirdPersonOmniscient') {
      return `
**HƯỚNG DẪN VỀ GÓC NHÌN KỂ CHUYỆN (CỰC KỲ QUAN TRỌNG - CHẾ ĐỘ TOÀN TRI):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ BA TOÀN TRI**.
- **Yêu cầu BẮT BUỘC:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ ba (ví dụ: "Hắn", "Nàng", hoặc tên nhân vật "${worldConfig?.playerName}"). **TUYỆT ĐỐI KHÔNG** dùng "Bạn" hoặc "Ngươi".
  2.  **Quy Tắc "Nhảy Cảnh" & "Toàn Tri Câm" (CỰC KỲ QUAN TRỌNG, ÁP DỤNG MỌI LƯỢT):**
      *   **"Nhảy Cảnh":** Bạn có thể mô tả các hành động/biểu cảm tinh tế của tù nhân mà nhân vật chính không nhận thấy, hoặc hành động của lính canh/tù nhân khác ở gần đó.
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
  3.  **Mục tiêu:** Làm cho người chơi cảm thấy họ đang đọc một cuốn tiểu thuyết.`;
    }
    // Default to firstPerson
    return `
**HƯỚNG DẪN VỀ GÓC NHÌN KỂ CHUYỆN (QUAN TRỌNG):**
- **Góc Nhìn:** Người chơi đã chọn **GÓC NHÌN THỨ NHẤT**.
- **Yêu cầu:**
  1.  **Ngôi kể:** Sử dụng ngôi thứ hai ("Bạn", "Ngươi") để nói chuyện với người chơi.
  2.  **Giới hạn:** Chỉ mô tả những gì nhân vật chính có thể nhìn thấy, nghe thấy, cảm nhận và biết được. **TUYỆT ĐỐI KHÔNG** tiết lộ suy nghĩ hoặc ý định thầm kín của các NPC khác. Nếu một NPC lẩm bẩm, bạn chỉ được viết ra nội dung lời lẩm bẩm đó nếu nó đủ lớn để nhân vật chính nghe rõ. Nếu không, chỉ mô tả rằng bạn thấy họ đang lẩm bẩm điều gì đó.`;
};

export const generatePrisonerInteractionPrompt = (
    kb: KnowledgeBase, 
    prisoner: Prisoner, 
    action: string,
    currentPageMessagesLog: string,
    previousPageSummaries: string[],
    lastNarrationFromPreviousPage?: string,
    retrievedContext?: string,
    perspectiveMode: string = 'firstPerson'
): string => {
    const { worldConfig, playerStats } = kb;
    const nsfwMode = worldConfig?.nsfwMode || false;
    const nsfwStyle = worldConfig?.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
    const currentDifficultyName = worldConfig?.difficulty || 'Thường';
    const currentViolenceLevel = worldConfig?.violenceLevel || DEFAULT_VIOLENCE_LEVEL;
    const currentStoryTone = worldConfig?.storyTone || DEFAULT_STORY_TONE;
    const currentLocation = kb.discoveredLocations.find(l => l.id === kb.currentLocationId);

    let nsfwGuidanceCombined = "";
    if (nsfwMode) {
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
**Hướng Dẫn Nội Dung Người Lớn (18+ ĐANG BẬT):**
- **Phong Cách Miêu Tả Tình Dục:** ${nsfwStyle}.
  ${nsfwStyleGuidance}
- **Mức Độ Miêu Tả Bạo Lực:** ${currentViolenceLevel}.
  ${violenceGuidance}
- **Tông Màu Câu Chuyện:** ${currentStoryTone}.
  ${toneGuidance}
**LƯU Ý CHUNG KHI 18+ BẬT:** Hãy kết hợp các yếu tố trên để tạo ra trải nghiệm phù hợp.
**Đặc Biệt Với Tù Nhân:** Khi tương tác tình dục với tù nhân, hãy để họ và người chơi sử dụng nhiều lời nói dâm đãng, tục tĩu, và tiếng rên rỉ hơn. Thể hiện sự thống trị của người chơi và sự phục tùng (hoặc miễn cưỡng) của tù nhân qua lời nói. Mức độ tục tĩu phải phù hợp với phong cách đã chọn.

**YÊU CẦU ĐẶC BIỆT VỀ VĂN PHONG (DỤC VĂN TÁO BẠO):**
Mô tả cảnh tình dục bằng văn phong trong các bộ "dục văn" táo bạo. Không ngần ngại sử các tình tiết khiêu dâm nặng đô. Không chỉ mô tả cảnh côn thịt cắm vào tiểu huyệt mà còn mô tả âm thanh (bạch bạch, rên rỉ, tiếng nước), tư thế, cảm xúc đối thoại, làn da ma sát. Các nhân vật đều làm tình mạnh bạo đến mồ hôi ướt đẫm người. Cả hai bên liên tục phun trào dịch tình, xuất tinh một lần không phải là kết thúc mà là bắt đầu cho hiệp tiếp theo.

**CẤU TRÚC DIỄN BIẾN CẢNH 18+ (QUAN TRỌNG: TUYỆT ĐỐI KHÔNG VIẾT TIÊU ĐỀ GIAI ĐOẠN VÀO LỜI KỂ):**
Hãy viết liền mạch, tự nhiên, không chia tách bằng các thẻ header như #Giai Đoạn 1.

1. **Khởi Đầu & Dẫn Dắt:** Xây dựng sự căng thẳng tình dục, lý do dẫn đến hành động. Mô tả bối cảnh, ánh sáng, mùi hương.
2. **Dạo Đầu & Leo Thang:** Tăng dần mức độ thân mật. Mô tả chi tiết việc cởi đồ, vuốt ve, hôn, oral sex. Tập trung vào phản ứng cơ thể (run rẩy, ửng hồng).
3. **Thân Mật Chính (Giao Hợp):** Mô tả quá trình thâm nhập và hành động chính. Thay đổi nhịp điệu, tư thế. Mô tả chi tiết sự va chạm của bộ phận sinh dục, tiếng ướt át, tiếng rên rỉ dâm đãng.
4. **Lên Đỉnh (Cao Trào):** Đẩy cảm xúc và khoái cảm lên đỉnh điểm. Mô tả sự co giật, sung sướng tột độ, sự phun trào của dịch thể (tinh dịch, dâm thủy). Bắt buộc phải mô tả nhân vật nữ đạt cực khoái nhiều lần.
5. **Kết Thúc & Hậu Vị:** Không kết thúc đột ngột. Mô tả những gì xảy ra ngay sau đó (ôm ấp, thở dốc, làm sạch cơ thể, hoặc tiếp tục hiệp sau).
`;
    } else {
        nsfwGuidanceCombined = "LƯU Ý QUAN TRỌNG: Chế độ Người Lớn đang TẮT. Tiếp tục duy trì nội dung phù hợp với mọi lứa tuổi, tập trung vào phiêu lưu và phát triển nhân vật. Tránh các chủ đề nhạy cảm, bạo lực quá mức hoặc tình dục.";
    }
    
    return `
Bạn là một AI kể chuyện chuyên về các tương tác phức tạp với nhân vật trong một thế giới game.
Người chơi đang tương tác với một tù nhân.

**BỐI CẢNH TOÀN DIỆN:**
- **Thế Giới:** Chủ đề "${worldConfig?.theme}", thể loại "${worldConfig?.genre}".
- **Địa điểm:** "${currentLocation?.name || 'Ngục tối'}"
- **Người chơi:**
  - Tên: ${worldConfig?.playerName || 'Người chơi'}
  - Cảnh giới: ${kb.playerStats.realm}
  - Tính cách: ${worldConfig?.playerPersonality || 'Không rõ'}
  - Mục tiêu: ${worldConfig?.playerGoal || 'Không rõ'}
- **Tù nhân:** ${prisoner.name}
  - Mô tả: ${prisoner.description}
  ${prisoner.history && prisoner.history.length > 0 ? `- Lịch sử/Ghi chú cũ: ${prisoner.history.join(' | ')}` : ''}
  - Chủng tộc: ${prisoner.race || 'Không rõ'}
  - Cảnh giới: ${prisoner.realm}
  - Các chỉ số quan trọng (thang điểm 0-100):
    - Thiện cảm với người chơi: ${prisoner.affinity}
    - Ý chí (Mức độ kiên cường): ${prisoner.willpower}
    - Phản kháng (Mức độ thù địch): ${prisoner.resistance}
    - Phục tùng (Mức độ nghe lời): ${prisoner.obedience}
- **Chế độ 18+:** ${nsfwMode ? `BẬT (Phong cách: ${nsfwStyle})` : 'TẮT'}

${retrievedContext ? `**THÔNG TIN TRUY XUẤT LIÊN QUAN (RAG):**\n${retrievedContext}\n` : ""}

**TÓM TẮT CÁC DIỄN BIẾN TRANG TRƯỚC (NẾU CÓ):**
${previousPageSummaries.length > 0
    ? previousPageSummaries.map((summary, index) => {
        const pageNumberForSummary = index + 1;
        const startTurnOfSummaryPage = kb.currentPageHistory?.[pageNumberForSummary - 1];
        const endTurnOfSummaryPage = (kb.currentPageHistory?.[pageNumberForSummary] || playerStats.turn + 1) - 1;
        return `Tóm tắt Trang ${pageNumberForSummary} (Lượt ${startTurnOfSummaryPage}-${endTurnOfSummaryPage}):\n${summary}`;
      }).join("\n\n")
    : "Không có tóm tắt từ các trang trước."}
${lastNarrationFromPreviousPage ? `
**DIỄN BIẾN GẦN NHẤT (LƯỢT TRƯỚC - Lượt ${playerStats.turn}):**
${lastNarrationFromPreviousPage}` : ""}

**DIỄN BIẾN CHI TIẾT TRANG HIỆN TẠI (TỪ LƯỢT ${kb.currentPageHistory?.[(kb.currentPageHistory?.length || 1) - 1] || 1} ĐẾN LƯỢT ${playerStats.turn}):**
${currentPageMessagesLog || "Chưa có diễn biến nào trong trang này."}

**HÀNH ĐỘNG CỦA NGƯỜI CHƠI:**
- "${action}"

${perspectiveInstruction(worldConfig, perspectiveMode)}

**LUẬT LỆ TỐI CAO: "AI KỂ CHUYỆN"**
Lời kể của bạn PHẢI là sự tiếp nối trực tiếp và hợp lý cho hành động của người chơi. Hãy đọc kỹ hành động của họ, phân tích bối cảnh của nhân vật đang tương tác, và mô tả kết quả cũng như phản ứng của họ đối với hành động đó.

**HƯỚNG DẪN VỀ ĐỘ KHÓ (Rất quan trọng để AI tuân theo):**
- **Dễ:** ${VIETNAMESE.difficultyGuidanceEasy}
- **Thường:** ${VIETNAMESE.difficultyGuidanceNormal}
- **Khó:** ${VIETNAMESE.difficultyGuidanceHard}
- **Ác Mộng:** ${VIETNAMESE.difficultyGuidanceNightmare}
Hiện tại người chơi đang ở độ khó: **${currentDifficultyName}**. Hãy điều chỉnh kết quả tương tác (ví dụ, mức độ thay đổi ý chí, phản kháng, phục tùng) và phản ứng của tù nhân một cách hợp lý với độ khó này.

**CHẾ ĐỘ NỘI DUNG VÀ PHONG CÁCH:**
${nsfwGuidanceCombined}

**NHIỆM VỤ CỦA BẠN (AI):**

1.  **VIẾT LỜI KỂ:**
    *   Mô tả chi tiết và hợp lý kết quả của hành động "${action}".
    *   Phản ứng của tù nhân (${prisoner.name}) phải dựa trên các chỉ số của họ (Thiện cảm, Ý chí, Phản kháng, Phục tùng).
    *   Nếu hành động thành công (ví dụ: tra hỏi được thông tin, thuyết phục thành công), hãy mô tả điều đó.
    *   Nếu hành động thất bại (ví dụ: bị chống đối, bị lừa), hãy mô tả hậu quả.
    *   Nếu chế độ 18+ BẬT và hành động mang tính chất tình dục, hãy mô tả cảnh đó theo phong cách "${nsfwStyle}" đã được chỉ định.

2.  **TẠO TAG CẬP NHẬT (QUAN TRỌNG):**
    *   Sử dụng các tag sau để cập nhật trạng thái game.
    *   **Cập nhật chỉ số tù nhân (Luôn dùng):** \`[PRISONER_UPDATE: name="${prisoner.name}", affinity="+=X", willpower="-=Y", ...]\` để thay đổi trạng thái của họ.
    *   **Dạy Kỹ Năng (Nếu dùng Ngọc Giản):** Nếu hành động là dùng vật phẩm "Ngọc Giản" (loại 'LinhKi'), bạn **BẮT BUỘC** phải tạo thêm tag \`[SKILL_LEARNED: targetName="${prisoner.name}", ...]\` với các thông tin kỹ năng từ vật phẩm.
    *   **Tiêu thụ vật phẩm:** Nếu dùng vật phẩm, đừng quên dùng tag \`[ITEM_CONSUMED: name="Tên vật phẩm", quantity=1]\`.
    *   **Hồi Phục (NẾU CÓ):** Nếu hành động của người chơi là chăm sóc, chữa trị, hoặc cho nghỉ ngơi, bạn CÓ THỂ sử dụng tham số \`statsJSON='{"sinhLuc": "MAX", "linhLuc": "MAX"}'\` trong tag \`PRISONER_UPDATE\`.
    *   **HƯỚNG DẪN THAY ĐỔI CHỈ SỐ:**
       *   **Thiện Cảm (affinity):** Tăng khi người chơi có hành động tử tế. Giảm mạnh khi bị tra tấn.
       *   **Phục Tùng (obedience):** Tăng khi người chơi thể hiện quyền lực hiệu quả. Giảm nếu tù nhân thấy người chơi yếu đuối.
       *   **Phản Kháng (resistance):** CHỈ tăng khi người chơi tàn bạo quá mức. Sẽ giảm dần khi được đối xử tốt.
       *   **Ý Chí (willpower):** CHỈ giảm khi bị tra tấn tâm lý hoặc thể xác tàn nhẫn, kéo dài.
    *   **CẤM:** Không tạo các tag không liên quan như \`[QUEST_ASSIGNED]\`, \`[CHOICE]\`, \`[LOCATION_CHANGE]\`.

3.  **QUY TẮC:**
    *   KHÔNG sử dụng tag [CHOICE: ...].
    *   KHÔNG sử dụng tag [STATS_UPDATE: turn=+1]. Lượt chơi không tăng trong màn hình này.

**VÍ DỤ (Hành động: "Đưa cho hắn một ít thức ăn và nước uống sạch"):**
(Lời kể bạn viết ra sẽ nằm ở đây)
${prisoner.name} cảnh giác nhìn bát cháo nóng và bình nước trong bạn đưa tới. Sau một hồi do dự, cơn đói đã chiến thắng. Hắn ngấu nghiến ăn sạch, ánh mắt nhìn bạn bớt đi vài phần thù địch, dù vẫn không nói một lời.
[PRISONER_UPDATE: name="${prisoner.name}", affinity="+=5", resistance="-=2"]
`;
};
