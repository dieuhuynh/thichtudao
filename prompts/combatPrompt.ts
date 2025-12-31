
import { KnowledgeBase, GameMessage, Wife, Slave, Combatant } from '../types';
import { VIETNAMESE, DEFAULT_NSFW_DESCRIPTION_STYLE, DEFAULT_VIOLENCE_LEVEL, DEFAULT_STORY_TONE } from '../constants';

export const generateCombatTurnPrompt = (
    knowledgeBase: KnowledgeBase,
    playerAction: string,
    combatLog: string[],
    currentPageMessagesLog: string,
    previousPageSummaries: string[],
    lastNarrationFromPreviousPage?: string
): string => {
    const { worldConfig, inventory, playerSkills } = knowledgeBase;

    // @ts-ignore - combatants is a temporary property added for the prompt
    const combatants: Combatant[] = knowledgeBase.combatants || [];
    
    const player = combatants.find(c => c.id === 'player');
    const opponents = combatants.filter(c => c.entityType === 'npc' || c.entityType === 'yeuThu');
    const allies = combatants.filter(c => c.entityType === 'wife' || c.entityType === 'slave');

    const currentDifficultyName = worldConfig?.difficulty || 'Thường';
    const currentViolenceLevel = worldConfig?.violenceLevel || DEFAULT_VIOLENCE_LEVEL;
    const currentStoryTone = worldConfig?.storyTone || DEFAULT_STORY_TONE;
    const nsfwMode = worldConfig?.nsfwMode || false;
    const nsfwStyle = worldConfig?.nsfwDescriptionStyle || DEFAULT_NSFW_DESCRIPTION_STYLE;
    const combatModeText = knowledgeBase.combatMode === 'online' ? 'Online (Vui)' : 'Offline (Không Vui)';
    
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
    
    const combatHistory = combatLog.length > 1 ? combatLog.slice(1).join('\n---\n') : "Đây là lượt đầu tiên của trận đấu.";
    
    const isFirstTurn = playerAction === "Bắt đầu chiến đấu";

    let aiInstructions = '';

    if (isFirstTurn) {
        aiInstructions = `
**YÊU CẦU DÀNH CHO BẠN (AI) - LƯỢT ĐẦU TIÊN (Lượt Thiết Lập):**

1.  **QUY TẮC LƯỢT ĐẦU:**
    *   Hành động của người chơi là "Bắt đầu chiến đấu". Đây là lượt thiết lập.
    *   **QUAN TRỌNG NHẤT: KHÔNG để bất kỳ ai (cả người chơi và đối thủ) thực hiện hành động tấn công hay gây sát thương trong lượt này.**

2.  **TẠO PHẢN HỒI THEO ĐỊNH DẠNG TAG (RẤT QUAN TRỌNG):**
    *   **[CHOICE: "Nội dung lựa chọn"]**: Cung cấp 10-12 lựa chọn hành động cho lượt tiếp theo của người chơi. Các lựa chọn phải đa dạng, từ hợp lý, chiến thuật cho đến những lựa chọn hoàn toàn bất ngờ, hỗn loạn, phi logic và hài hước. Ví dụ về các lựa chọn hỗn loạn: "quỳ xuống xin tha", "hỏi đối phương về thời tiết", "cố gắng thuyết phục đối phương gia nhập phe mình".
    *   **CẤM:** Không tạo bất kỳ tag \`[COMBAT_STAT_UPDATE]\`, \`[COMBAT_NARRATION]\` hay \`[COMBAT_END]\` nào trong lượt đầu tiên này.
`;
    } else {
        aiInstructions = `
**YÊU CẦU DÀNH CHO BẠN (AI):**

**QUY TẮC LINH LỰC BỘC PHÁT (BẮT BUỘC):**
- Mọi kỹ năng chủ động (có tốn linh lực) của NGƯỜI CHƠI và NPC đều tiêu hao **8% Linh Lực tối đa (Max MP)** của người thi triển.
- Lượng MP tiêu hao này được chuyển hóa 100% thành sức mạnh đòn đánh: **Sát thương/Hồi phục cuối = Chỉ số gốc + ATK + (8% Max MP)**.
- Nếu nhân vật có Linh Lực hiện tại < 8% Max MP, họ **KHÔNG THỂ** dùng kỹ năng và phải chuyển sang tấn công thường.
- Hãy mô tả việc các nhân vật rót linh lực cuồng bạo vào đòn đánh để bộc phát uy lực lớn.

**QUY TẮC QUAN TRỌNG NHẤT:** Với **MỖI** hành động gây sát thương hoặc hồi phục, bạn **BẮT BUỘC** phải tạo ra **CẢ HAI** tag sau theo đúng thứ tự:
1.  **[COMBAT_NARRATION: text="..."]** để mô tả hành động.
2.  **[COMBAT_STAT_UPDATE: targetId="...", stat="...", change=...]** để cập nhật chỉ số.
Việc thiếu tag [COMBAT_STAT_UPDATE] sẽ làm hỏng game.

1.  **Xử lý Hành Động Của Người Chơi:**
    *   Dựa vào hành động ("${playerAction}"), chỉ số, kỹ năng và trang bị của người chơi, hãy xác định kết quả.
    *   Áp dụng Quy Tắc Linh Lực Bộc Phát.
    *   Tất cả kết quả phải được phản ánh qua các tag hệ thống.

2.  **Quyết Định và Xử lý Hành Động CỦA TỪNG ĐỒNG MINH:**
    *   Lần lượt quyết định hành động cho **TỪNG** đồng minh còn sống.
    *   Áp dụng Quy Tắc Linh Lực Bộc Phát cho các kỹ năng.
    *   Tính toán kết quả và phản ánh qua các tag hệ thống.

3.  **Quyết Định và Xử lý Hành Động CỦA TỪNG Đối Thủ:**
    *   Sau khi xử lý lượt của người chơi và đồng minh, lần lượt quyết định hành động cho **TỪNG** NPC đối thủ còn sống.
    *   Áp dụng Quy Tắc Linh Lực Bộc Phát cho các kỹ năng.
    *   Tính toán kết quả và phản ánh qua các tag hệ thống.
    
4.  **Tạo Phản Hồi Theo Định Dạng Tag (RẤT QUAN TRỌNG):**
    *   **Phản hồi của bạn CHỈ được chứa các TAG và KHÔNG có bất kỳ lời kể nào.**
    *   Bạn PHẢI sử dụng các tag sau đây để điều khiển trận đấu:

    *   **[COMBAT_NARRATION: text="..."] (BẮT BUỘC):**
        *   Sử dụng tag này để mô tả **TỪNG** hành động diễn ra trong lượt.
        *   **ĐỊNH DẠNG BẮT BUỘC:** Nội dung \`text\` PHẢI theo cấu trúc máy móc, cô đọng: \`"[Nhân vật] [hành động] lên [mục tiêu] gây [sát thương/hiệu ứng]."\`
        *   **Ví dụ:**
            \`[COMBAT_NARRATION: text="Người chơi bộc phát linh lực, dùng 'Hỏa Cầu Thuật' lên Sói Xám gây 120 sát thương."]\`

    *   **[COMBAT_STAT_UPDATE: targetId="ID", stat="TênChỉSố", change=SỐ] (BẮT BUỘC SAU MỖI THAY ĐỔI CHỈ SỐ):**
        *   Sử dụng tag này **NGAY SAU** tag \`COMBAT_NARRATION\` tương ứng.
        *   \`targetId\`: ID của người bị ảnh hưởng (\`"player"\` hoặc ID NPC).
        *   \`stat\`: Chỉ số bị thay đổi (\`sinhLuc\`, \`linhLuc\`).
        *   \`change\`: Lượng thay đổi (số âm cho sát thương/tiêu hao, số dương cho hồi phục).

    *   **[CHOICE: "Nội dung lựa chọn"]**:
        *   Cung cấp 10-12 lựa chọn hành động mới cho lượt tiếp sau.
`;
    }
    
    const rule2_combatEnd = `
**QUY TẮC KẾT THÚC TRẬN ĐẤU:**
*   Trận chiến chỉ kết thúc khi toàn bộ thành viên của một bên có HP về 0 hoặc dưới 0.
`;

    return `**YÊU CẦU VỀ ĐỊNH DẠNG PHẢN HỒI (CỰC KỲ QUAN TRỌNG):** Phản hồi của bạn **CHỈ** được chứa các tag đã được định nghĩa ([COMBAT_NARRATION], [COMBAT_STAT_UPDATE], [STATUS_EFFECT_APPLY], [CHOICE], [COMBAT_END]). **TUYỆT ĐỐI KHÔNG** viết bất kỳ văn bản, lời kể, hay giải thích nào khác.

Bạn là một AI "Combat Master" trong một game nhập vai thể loại ${worldConfig?.genre || 'Tu Tiên'}.

**BỐI CẢNH TOÀN DIỆN:**
- **Thế Giới:** Chủ đề "${worldConfig?.theme}", thể loại "${worldConfig?.genre}".
- **CHẾ ĐỘ CHIẾN ĐẤU HIỆN TẠI:** ${combatModeText}.
- **Địa Điểm:** "${knowledgeBase.discoveredLocations.find(l => l.id === knowledgeBase.currentLocationId)?.name || 'một nơi không xác định'}"

**TÌNH HÌNH CHIẾN TRƯỜNG HIỆN TẠI:**
- **Phe Ta:**
  - Người Chơi: ${worldConfig?.playerName || 'Người Chơi'} (JSON): ${JSON.stringify(player, null, 2)}
  - Kỹ năng người chơi (JSON): ${JSON.stringify(playerSkills, null, 2)}
  - Đồng Minh (JSON): ${JSON.stringify(allies, null, 2)}
- **Phe Địch:**
  - Đối Thủ (JSON): ${JSON.stringify(opponents, null, 2)}

**HÀNH ĐỘNG CỦA NGƯỜI CHƠI TRONG LƯỢT NÀY:**
- "${playerAction}"

${rule2_combatEnd}

${aiInstructions}

**BẮT ĐẦU!** Hãy xử lý hành động của người chơi và chỉ trả về các tag hệ thống tương ứng.
`;
};
