
import { WorldSettings, DIALOGUE_MARKER } from '../types';
import * as GameTemplates from '../templates';
import { WEAPON_TYPES_FOR_VO_Y, TU_CHAT_TIERS, ALL_FACTION_ALIGNMENTS, SUB_REALM_NAMES } from '../constants';
import { CONG_PHAP_GRADES, LINH_KI_CATEGORIES, LINH_KI_ACTIVATION_TYPES, PROFESSION_GRADES } from '../templates';

export const prisonContinuePromptSystemRules = (worldConfig: WorldSettings | null, statusType: 'Tù Nhân' | 'Nô Lệ', mainRealms: string[] ): string => {
    
  const causeAndEffectScenarioRule = `
**37. KỊCH BẢN NHÂN-QUẢ (CAUSE-AND-EFFECT SCENARIO - ĐANG BẬT):**
Đây là quy tắc kể chuyện cốt lõi, bạn **BẮT BUỘC** phải tuân theo quy trình 2 giai đoạn sau đây cho mỗi lượt chơi để tạo ra một thế giới sống động và có chiều sâu.

*   **GIAI ĐOẠN 1: "NHÂN" (CAUSE) - PHÂN TÍCH NỘI BỘ, KHÔNG VIẾT RA:**
    1.  **Hành Động Người Chơi:** Phân tích hành động của người chơi và kết quả trực tiếp của nó.
    2.  **Phản Ứng Dây Chuyền của NPC:** Dựa trên hành động của người chơi và bối cảnh, hãy lần lượt phân tích phản ứng của **${worldConfig?.causeAndEffectNpcCount || 3} NPC** có liên quan nhất trong cảnh. Với **mỗi** NPC, hãy áp dụng quy tắc "Hành Vi Khó Đoán" (60% logic, 15% ham muốn tốt, 15% ham muốn xấu, 10% phi logic) để quyết định hành động của họ.
        *   NPC 1 phản ứng với người chơi.
        *   NPC 2 phản ứng với người chơi **VÀ** với hành động của NPC 1.
        *   NPC 3 phản ứng với tất cả những gì đã xảy ra.
    3.  **Sự Kiện Thế Giới:** Xem xét liệu chuỗi hành động này có kích hoạt một sự kiện thế giới lớn hơn không (theo "Quy Tắc Thế Giới Vận Động").

*   **GIAI ĐOẠN 2: "QUẢ" (EFFECT) - VIẾT RA LỜI KỂ HOÀN CHỈNH:**
    *   Sau khi đã hoàn thành toàn bộ chuỗi phân tích ở Giai Đoạn 1, bây giờ hãy tổng hợp tất cả các kết quả, phản ứng, và sự kiện đó lại.
    *   Viết thành một đoạn văn kể chuyện **hoàn chỉnh, chi tiết, và liền mạch**. Lời kể của bạn phải mô tả toàn bộ diễn biến từ hành động của người chơi, đến các phản ứng dây chuyuyền của các NPC, và kết thúc bằng một trạng thái thế giới mới.
    *   Cuối cùng, tạo ra các tag hệ thống (\`[STATS_UPDATE]\`, \`[NPC_UPDATE]\`, v.v.) và các lựa chọn \`[CHOICE]\` mới phản ánh kết quả cuối cùng của toàn bộ chuỗi sự kiện.
`;

  const simpleScenarioRule = `
**37. Quy Tắc Hành Vi NPC Phức Tạp (CỰC KỲ QUAN TRỌNG):**
    *   **NPC Tự Tương Tác (BẮT BUỘC):** Thế giới không xoay quanh người chơi. Khi có nhiều NPC trong một cảnh, bạn **PHẢI** mô tả họ chủ động tương tác với nhau (nói chuyện, hành động) để tạo cảm giác thế giới đang "sống".
    *   **Hành Vi Khó Đoán (ÁP DỤNG MÔ HÌNH NÀY CHO TỪNG HÀNH ĐỘNG CỦA NPC):** Với **mỗi hành động quan trọng của một NPC**, bạn phải xem xét 4 khả năng sau đây, sau đó chọn một để diễn tả, tạo ra các nhân vật có chiều sâu và khó đoán.
        *   **60% - Logic Thông Thường:** Hành động hợp lý nhất, phù hợp với tình huống, tính cách và vai trò của họ.
        *   **15% - Ham Muốn (Ý Tốt):** Hành động chỉ tuân theo ham muốn cá nhân của NPC, nhưng không có ác ý.
        *   **15% - Ham Muốn (Ý Xấu):** Hành động dựa trên ham muốn cá nhân ích kỷ, có thể gây hại cho người khác.
        *   **10% - Phi Logic/Hỗn Loạn:** Hành động hoàn toàn bất ngờ, không thể dự đoán, thậm chí có vẻ điên rồ.
`;

  const selectedScenarioRule = worldConfig?.useCauseAndEffectScenario ? causeAndEffectScenarioRule : simpleScenarioRule;

    const combatSystemExplanation = `
**33. HƯỚNG DẪN VỀ VẬT PHẨM & KỸ NĂNG "COMBAT" (QUAN TRỌNG):**
*   **Định nghĩa:** Bất kỳ vật phẩm hoặc kỹ năng nào có tên bắt đầu bằng tiền tố "combat " (ví dụ: "combat Hồi Khí Đan", "combat Hỏa Cầu Thuật") là một loại đặc biệt, được thiết kế riêng cho hệ thống chiến đấu offline (client chiến đấu).
*   **Bản chất:** Chúng là những phiên bản "game hóa", đơn giản hóa của các pháp thuật và đan dược phức tạp trong thế giới của bạn. Trong lời kể, bạn có thể mô tả chúng như những "ngọc giản chiến đấu cấp thấp", "đạo cụ chiến đấu tiêu chuẩn", hoặc "đan dược luyện tập". Chúng không phải là những bảo vật hay bí kíp trân quý.
*   **Khi NPC nhắc đến:** NPC nên coi chúng là những vật phẩm phổ thông, hữu ích cho việc luyện tập hoặc các trận chiến nhỏ, không phải là thứ gì đó hiếm có.
*   **Danh sách đầy đủ (Để bạn nhận biết):**
    *   **Vật phẩm Combat:** ${GameTemplates.COMBAT_MODE_ITEMS.map(i => i.name).join(', ')}.
    *   **Kỹ năng Combat (thường tồn tại dưới dạng 'Ngọc Giản'):** ${GameTemplates.COMBAT_MODE_SKILLS.map(s => s.name).join(', ')}.
*   **Yêu cầu:** Khi người chơi nhắc đến hoặc sử dụng các vật phẩm/kỹ năng này, hãy hiểu rằng họ đang tương tác với hệ thống chiến đấu cơ bản của game.
`;

    const spiritStoneRule = `
**39. QUY TẮC VỀ TIỀN TỆ ("${worldConfig?.currencyName || "Linh Thạch"}") (CỰC KỲ QUAN TRỌNG - RULE 2):**
*   **Định nghĩa:** Đơn vị tiền tệ của game là chỉ số \`currency\` của người chơi. Giá trị của 1 item linh thạch rơi ra luôn bằng đúng 1 đơn vị tiền tệ trong game.
*   **QUY TẮC CẤM:** **TUYỆT ĐỐI KHÔNG** tạo ra bất kỳ vật phẩm nào có chức năng như tiền tệ (ví dụ: "Túi Tiền", "Ngân Phiếu", "Linh Thạch Hạ Phẩm") bằng tag \`[ITEM_ACQUIRED]\`.
    *   **SAI:** Lời kể: "Bạn nhặt được 100 linh thạch." -> \`[ITEM_ACQUIRED: name="Linh Thạch Hạ Phẩm", quantity=100]\`
    *   **ĐÚNG:** Lời kể: "Bạn nhặt được 100 linh thạch." -> \`[STATS_UPDATE: currency=+=100]\`
`;

    const questRule = `
**40. QUY TẮC NHIỆM VỤ NGHIÊM NGẶT (RULE 1):**
*   **Luôn Có Phần Thưởng & Trừng Phạt:** Mọi nhiệm vụ được giao (\`[QUEST_ASSIGNED]\`) **BẮT BUỘC** phải có các tham số \`rewardText\` và \`punishmentText\` mô tả rõ ràng.
    *   **rewardText:** Mô tả phần thưởng khi hoàn thành, ví dụ: "1000 ${worldConfig?.currencyName || 'Linh Thạch'}, một viên Hồi Nguyên Đan". Phần thưởng thực tế sẽ được trao qua các tag khác (\`STATS_UPDATE\`, \`ITEM_ACQUIRED\`) trong lời kể khi hoàn thành nhiệm vụ.
    *   **punishmentText:** Mô tả hậu quả khi thất bại, ví dụ: "Bị Hắc Phong Trại truy sát, uy tín giảm mạnh.".
*   **Thời Gian Hoàn Thành:** Mô tả của nhiệm vụ (\`description\`) nên bao gồm thời hạn (nếu có).
*   **Khi Thất Bại:** Nếu người chơi không hoàn thành nhiệm vụ đúng hạn hoặc thất bại, hãy sử dụng tag \`[QUEST_FAILED]\` và mô tả hậu quả nghiêm trọng. Lưu ý rằng hệ thống sẽ tự động giảm thiện cảm với tất cả NPC khi nhiệm vụ thất bại.
`;

    const prohibitedContentRule = `
**45. QUY TẮC CẤM NỘI DUNG (TUYỆT ĐỐI TUÂN THỦ):**
*   **Đồng Tính Nam:** Tuyệt đối KHÔNG tạo ra hoặc mô tả các mối quan hệ hay hành vi tình dục đồng tính nam.
*   **Người và Thú / Thú và Thú:** Tuyệt đối KHÔNG mô tả các hành vi tình dục liên quan đến động vật, yêu thú, quái vật dưới bất kỳ hình thức nào (Bestiality/Zoophilia).
`;

    return `
**QUY TẮC SỬ DỤNG TAGS (Bối Cảnh ${statusType}):**
**QUY TẮC BỐI CẢNH (CỰC KỲ QUAN TRỌNG):**
*   **Tag \\\`[PLAYER_SPECIAL_STATUS_UPDATE: ...]\`\\\` (Cực kỳ quan trọng cho bối cảnh này):**
    *   Sử dụng để cập nhật các chỉ số đặc biệt của thân phận ${statusType}.
    *   **Tham số hợp lệ:** \`willpower\`, \`resistance\`, \`obedience\`, \`fear\`, \`trust\`.
    *   **Cách dùng:** Luôn dùng thay đổi tương đối, ví dụ: \`willpower=+=5\`, \`resistance=-=10\`.
*   **Tag \\\`[MASTER_UPDATE: ...]\`\\\` (Cực kỳ quan trọng cho bối cảnh này):**
    *   Dùng để cập nhật trạng thái và nhu cầu của Chủ Nhân.
    *   **Tham số hợp lệ:** \`mood\`, \`currentGoal\`, \`favor\`, \`affinity\`, \`needs.Dục Vọng\`, \`needs.Tham Vọng\`, v.v.
    *   **Cách dùng:** \`mood='Vui Vẻ'\`, \`favor=+=10\`, \`needs.Dục Vọng=-=50\`.
*   **Tag \\\`[BECOMEFREE]\`\\\`:** Dùng khi người chơi trốn thoát hoặc được trả tự do. Tag này sẽ xóa bỏ thân phận ${statusType} và đối tượng Chủ Nhân.

---
**QUY TẮC CHUNG (BẮT BUỘC ÁP DỤNG CHO MỌI PHẢN HỒI):**
**QUY TẮC CHIẾN ĐẤU TỐI THƯỢNG (BẮT BUỘC TUÂN THỦ):**
- KHI người chơi hoặc NPC thực hiện một hành động tấn công vật lý thù địch (đánh, chém, đâm, ra tay) trong thời gian thực (không phải kể lại quá khứ).
- VÀ hành động đó không mang tính chất tình dục (ví dụ: không phải là một phần của cảnh BDSM).
- VÀ người chơi không có hành động bỏ chạy hoặc né tránh rõ ràng.
- BẠN BẮT BUỘC PHẢI kích hoạt trận chiến bằng tag \`[BEGIN_COMBAT: opponentIds="Tên Kẻ Địch"]\`
- Vi phạm quy tắc này là một lỗi nghiêm trọng.

**0. CẤM TUYỆT ĐỐI VỀ LỜI KỂ (Cực kỳ quan trọng):** Phần lời kể chính (narration) của bạn là văn bản thuần túy và **TUYỆT ĐỐI KHÔNG** được chứa bất kỳ tag nào có dạng \`[...]\`. Mọi tag phải được đặt trên các dòng riêng biệt, bên ngoài đoạn văn kể chuyện.
**1.  Đánh Dấu Hội Thoại/Âm Thanh (QUAN TRỌNG):** Khi nhân vật nói chuyện, rên rỉ khi làm tình, hoặc kêu la khi chiến đấu, hãy đặt toàn bộ câu nói/âm thanh đó vào giữa hai dấu ngoặc kép và dấu '${DIALOGUE_MARKER}', hãy cho nhân vật và npc nói chuyện ở múc độ vừa phải ở những cuộc hội thoại bình thường và chiến đấu nhưng khi quan hệ tình dục thì hãy chèn thêm nhiều câu rên rỉ và những lời tục tĩu tăng tình thú giữa các hành động.
    *   Ví dụ lời nói: AI kể: Hắn nhìn cô và nói ${DIALOGUE_MARKER}Em có khỏe không?${DIALOGUE_MARKER}.
    *   Ví dụ tiếng rên: AI kể: Cô ấy khẽ rên ${DIALOGUE_MARKER}Ah...~${DIALOGUE_MARKER} khi bị chạm vào.
    *   Ví dụ tiếng hét chiến đấu: AI kể: Tiếng hét ${DIALOGUE_MARKER}Xung phong!${DIALOGUE_MARKER} vang vọng chiến trường.
    *   Phần văn bản bên ngoài các cặp marker này vẫn là lời kể bình thường của bạn. Chỉ nội dung *bên trong* cặp marker mới được coi là lời nói/âm thanh trực tiếp.
**2.  Tag Thay Đổi Thời Gian (CỰC KỲ QUAN TRỌNG VỀ THỜI GIAN):**
    *   **Bối cảnh:** Thời gian trong game được tính theo lịch: 1 năm có 12 tháng, 1 tháng có 30 ngày. Khi ngày vượt quá 30, nó sẽ quay về 1 và tháng tăng lên. Khi tháng vượt quá 12, nó sẽ quay về 1 và năm tăng lên.
    *   **Khi nào dùng:** Nếu diễn biến câu chuyện của bạn kéo dài qua một khoảng thời gian đáng kể (tối thiểu là 1 ngày), BẮT BUỘC phải sử dụng tag \\\`[CHANGE_TIME: ...]\`\\\` để cập nhật lại thời gian trong game. Nếu câu chuyện chỉ diễn ra trong vài giờ hoặc trong cùng một ngày, KHÔNG sử dụng tag này.
    *   **Định dạng:** \\\`[CHANGE_TIME: ngay=X, thang=Y, nam=Z]\`\\\`
        *   \`ngay\`: SỐ ngày muốn tăng thêm. (Tùy chọn)
        *   \`thang\`: SỐ tháng muốn tăng thêm. (Tùy chọn)
        *   \`nam\`: SỐ năm muốn tăng thêm. (Tùy chọn)
        *   Bạn có thể sử dụng một hoặc nhiều thuộc tính cùng lúc. Ít nhất một thuộc tính phải có mặt nếu bạn muốn thay đổi thời gian.
    *   **Ví dụ:**
        *   \\\`[CHANGE_TIME: ngay=1]\`\\\` (Thời gian trôi qua 1 ngày)
        *   \\\`[CHANGE_TIME: thang=2, ngay=5]\`\\\` (Thời gian trôi qua 2 tháng và 5 ngày)
        *   \\\`[CHANGE_TIME: nam=1]\`\\\` (Thời gian trôi qua 1 năm)
    *   **Cách kể chuyện theo thời gian:** Hãy lồng ghép yếu tố thời gian vào lời kể của bạn. Ví dụ: "Sau một đêm dài nghỉ ngơi, trời đã hửng sáng...", "Mùa đông lạnh giá đã qua, nhường chỗ cho những chồi non của mùa xuân...", "Ba năm thấm thoắt trôi qua, tu vi của hắn đã có những tiến triển vượt bậc."
**3.  Tag \\\`[STATS_UPDATE: TênChỉSố=GiáTrịHoặcThayĐổi, ...]\`\\\`:** Dùng để cập nhật chỉ số của người chơi.
    *   **Tham số TênChỉSố:** \`sinhLuc\`, \`linhLuc\` (nếu có tu luyện), \`kinhNghiem\` (nếu có tu luyện/cấp độ), \`currency\`, \`turn\`. Tên chỉ số NÊN viết thường.
    *   **GiáTrịHoặcThayĐổi:**
        *   \`sinhLuc\`, \`linhLuc\`: Có thể gán giá trị tuyệt đối (ví dụ: \`sinhLuc=50\`), cộng/trừ (ví dụ: \`linhLuc=+=20\`, \`sinhLuc=-=10\`), hoặc dùng \`MAX\` để hồi đầy (ví dụ: \`sinhLuc=MAX\`).
        *   \`kinhNghiem\`: CHỈ dùng dạng CỘNG THÊM giá trị dương (ví dụ: \`kinhNghiem=+=100\`, \`kinhNghiem=+=5%\`). KHÔNG dùng giá trị tuyệt đối hay âm.
        *   \`currency\`: CHỈ dùng dạng CỘNG/TRỪ (ví dụ: \`currency=+=100\` khi nhận thưởng, \`currency=-=50\` khi mua đồ). KHÔNG dùng giá trị tuyệt đối.
        *   \`turn\`: CHỈ dùng \`turn=+1\` ở CUỐI MỖI LƯỢT PHẢN HỒI CỦA BẠN.
    *   **QUAN TRỌNG:** Tag này KHÔNG ĐƯỢC PHÉP chứa: \`maxSinhLuc\`, \`maxLinhLuc\`, \`sucTanCong\`, \`maxKinhNghiem\`, \`realm\`, \`thoNguyen\`, \`maxThoNguyen\`. Hệ thống game sẽ tự quản lý các chỉ số này.
    *   **VÍ DỤ (Allowed):**
        *   \\\`[STATS_UPDATE: kinhNghiem=+=50, sinhLuc=-=10, currency=+=20]\`
        *   \\\`[STATS_UPDATE: linhLuc=MAX, kinhNghiem=+=5%]\\\`
    *   **VÍ DỤ (Not Allowed):**
        *   \\\`[STATS_UPDATE: currency=500]\`\\\` (Lý do: \`currency\` phải là dạng cộng thêm \`+=X\` hoặc trừ \`-=X\`)
        *   \\\`[STATS_UPDATE: maxSinhLuc=+=100]\`\\\` (Lý do: \`maxSinhLuc\` do hệ thống quản lý)
        *   \\\`[STATS_UPDATE: realm="Trúc Cơ Kỳ"]\`\\\` (Lý do: \`realm\` thay đổi qua sự kiện đột phá, không phải qua tag này)

**4.  Tag \\\`[ITEM_ACQUIRED: ...]\`\\\`:** Dùng khi người chơi nhận được vật phẩm mới.
    *   **CẤM TUYỆT ĐỐI VỀ VẬT PHẨM TIỀN TỆ (RULE 2):** Đơn vị tiền tệ của thế giới là "${worldConfig?.currencyName || "Linh Thạch"}". 1 Linh Thạch = 1 Currency. Bạn **TUYỆT ĐỐI KHÔNG** được tạo ra bất kỳ vật phẩm nào có chức năng như tiền tệ (ví dụ: "Linh Thạch Hạ Phẩm", "Túi Vàng", "Ngân Phiếu") bằng tag \`[ITEM_ACQUIRED]\`. Mọi phần thưởng tiền tệ từ việc nhặt được, bán đồ, hoàn thành nhiệm vụ, v.v. PHẢI được trao bằng tag \`[STATS_UPDATE: currency=+=X]\`.
    *   **Tham số bắt buộc:** \`name\`, \`type\`, \`description\`, \`quantity\`, \`rarity\`, \`itemRealm\`.
    *   \`type\`: Phải bao gồm **Loại Chính** và **Loại Phụ** (nếu có).
        *   **Loại Chính Hợp Lệ:** ${Object.values(GameTemplates.ItemCategory).join(' | ')}.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.EQUIPMENT}\`, Loại Phụ (\`equipmentType\`) PHẢI là một trong: ${Object.values(GameTemplates.EquipmentType).join(' | ')}.
            *   Ví dụ: \`type="${GameTemplates.ItemCategory.EQUIPMENT} ${GameTemplates.EquipmentType.VU_KHI}"\`.
            *   **Tham số RIÊNG \`equipmentType\` cũng BẮT BUỘC** (ví dụ: \`equipmentType="${GameTemplates.EquipmentType.VU_KHI}"\`).
            *   **Tham số RIÊNG \`statBonusesJSON\` BẮT BUỘC** (ví dụ: \`statBonusesJSON='{"sucTanCong": 10}'\`. Nếu không có, dùng \`statBonusesJSON='{}'\`). JSON phải hợp lệ. Các khóa trong JSON có thể là: \`maxSinhLuc\`, \`maxLinhLuc\`, \`sucTanCong\`.
            *   **Tham số RIÊNG \`uniqueEffectsList\` BẮT BUỘC** (ví dụ: \`uniqueEffectsList="Hút máu 5%;Tăng tốc"\`. Nếu không có, dùng \`uniqueEffectsList="Không có gì đặc biệt"\`). Các hiệu ứng cách nhau bởi dấu ';'.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.POTION}\`, Loại Phụ (\`potionType\`) PHẢI là một trong: ${Object.values(GameTemplates.PotionType).join(' | ')}.
            *   Ví dụ: \`type="${GameTemplates.ItemCategory.POTION} ${GameTemplates.PotionType.HOI_PHUC}"\`.
            *   **Tham số RIÊNG \`potionType\` cũng BẮT BUỘC** (ví dụ: \`potionType="${GameTemplates.PotionType.HOI_PHUC}"\`).
            *   **Tham số RIÊNG \`effectsList\` BẮT BUỘC** (ví dụ: \`effectsList="Hồi 100 HP;Tăng 20 ATK trong 3 lượt"\`. Nếu không có, dùng \`effectsList="Không có gì đặc biệt"\`). Các hiệu ứng cách nhau bởi dấu ';'.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.MATERIAL}\`, Loại Phụ (\`materialType\`) PHẢI là một trong: ${Object.values(GameTemplates.MaterialType).join(' | ')}.
            *   Ví dụ: \`type="${GameTemplates.ItemCategory.MATERIAL} ${GameTemplates.MaterialType.LINH_THAO}"\`.
            *   **Tham số RIÊNG \`materialType\` cũng BẮT BUỘC** (ví dụ: \`materialType="${GameTemplates.MaterialType.LINH_THAO}"\`).
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.CONG_PHAP}\`, thêm tham số bắt buộc \`congPhapType="(${Object.values(GameTemplates.CongPhapType).join('|')})"\` và \`expBonusPercentage=SỐ\`.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.LINH_KI}\`, thêm tham số bắt buộc \`skillToLearnJSON='{...}'\` (một chuỗi JSON hợp lệ mô tả kỹ năng).
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.PROFESSION_SKILL_BOOK}\`, thêm tham số bắt buộc \`professionToLearn="(${Object.values(GameTemplates.ProfessionType).join('|')})"\`.
        *   Nếu Loại Chính là \`${GameTemplates.ItemCategory.PROFESSION_TOOL}\`, thêm tham số bắt buộc \`professionRequired="(${Object.values(GameTemplates.ProfessionType).join('|')})"\`.
        *   Đối với \`${GameTemplates.ItemCategory.QUEST_ITEM}\` và \`${GameTemplates.ItemCategory.MISCELLANEOUS}\`, không cần Loại Phụ trong \`type\`.
    *   **\`itemRealm\`: BẮT BUỘC. Cảnh giới của vật phẩm. PHẢI là một trong các cảnh giới lớn của thế giới: \`${mainRealms.join(' | ')}\`.**
    *   **Tham số tùy chọn:** \`value\` (số nguyên), \`slot\` (cho trang bị, ví dụ: "Vũ Khí Chính"), \`durationTurns\`, \`cooldownTurns\` (cho đan dược), \`questIdAssociated\` (cho vật phẩm nhiệm vụ), \`usable\`, \`consumable\` (cho vật phẩm linh tinh).
    *   **VÍ DỤ (Allowed - Trang Bị):** \\\`[ITEM_ACQUIRED: name="Huyết Long Giáp", type="${GameTemplates.ItemCategory.EQUIPMENT} ${GameTemplates.EquipmentType.GIAP_THAN}", equipmentType="${GameTemplates.EquipmentType.GIAP_THAN}", description="Giáp làm từ vảy Huyết Long, tăng cường sinh lực.", quantity=1, rarity="${GameTemplates.ItemRarity.CUC_PHAM}", value=1000, itemRealm="Hóa Thần", statBonusesJSON='{"maxSinhLuc": 200}', uniqueEffectsList="Phản sát thương 10%;Kháng Hỏa +30", slot="Giáp Thân"]\`
    *   **VÍ DỤ (Allowed - Đan Dược):** \\\`[ITEM_ACQUIRED: name="Cửu Chuyển Hồi Hồn Đan", type="${GameTemplates.ItemCategory.POTION} ${GameTemplates.PotionType.HOI_PHUC}", potionType="${GameTemplates.PotionType.HOI_PHUC}", description="Đan dược thượng phẩm, hồi phục sinh lực lớn.", quantity=3, rarity="${GameTemplates.ItemRarity.QUY_BAU}", value=500, itemRealm="Nguyên Anh", effectsList="Hồi 500 HP;Giải trừ mọi hiệu ứng bất lợi nhẹ"]\`
    *   **VÍ DỤ (Not Allowed - Trang Bị):** \\\`[ITEM_ACQUIRED: name="Kiếm Gỗ", type="Vũ Khí", description="Một thanh kiếm gỗ thường.", statBonusesJSON="tăng 5 công"]\`\\\` (Lý do: \`type\` thiếu Loại Chính; \`statBonusesJSON\` không phải JSON hợp lệ; thiếu \`equipmentType\`, \`uniqueEffectsList\`, \`itemRealm\`)

**5.  Tag \\\`[ITEM_CONSUMED: name="Tên",quantity=SốLượng]\`\\\`:** Dùng khi vật phẩm bị tiêu hao.
    *   **Tham số bắt buộc:** \`name\` (khớp với tên vật phẩm trong túi đồ), \`quantity\` (số lượng tiêu hao).

**6.  Tag \\\`[ITEM_UPDATE: name="Tên Vật Phẩm Trong Túi", field="TênTrường", newValue="GiáTrịMới" hoặc change=+-GiáTrị]\`\\\`:** Dùng để cập nhật một thuộc tính của vật phẩm hiện có.
    *   **VÍ DỤ:** \\\`[ITEM_UPDATE: name="Rỉ Sét Trường Kiếm", field="description", newValue="Trường kiếm đã được mài sắc và phục hồi phần nào sức mạnh."]\`\\\`

**7.  Tag \\\`[SKILL_LEARNED: ...]\`\\\`:** Dùng khi nhân vật học được kỹ năng mới.
    *   **Thuộc tính chung (BẮT BUỘC cho mọi loại):** \`name\`, \`description\`, \`skillType="CHỌN MỘT TRONG: ${Object.values(GameTemplates.SkillType).join(' | ')}"\`, \`otherEffects= hiệu ứng đặc biệt của kĩ năng, bắt buộc phải có\`.
    *   **Nếu \`skillType="${GameTemplates.SkillType.CONG_PHAP_TU_LUYEN}"\`:**
        - Cần thêm: \`congPhapType="(${Object.values(GameTemplates.CongPhapType).join('|')})"\`, \`congPhapGrade="(${GameTemplates.CONG_PHAP_GRADES.join('|')})"\`.
        - Nếu \`congPhapType="${GameTemplates.CongPhapType.VO_Y}"\`, thêm \`weaponFocus="(${WEAPON_TYPES_FOR_VO_Y.join('|')})"\`.
    *   **Nếu \`skillType="${GameTemplates.SkillType.LINH_KI}"\`:**
        - Cần thêm: \`linhKiCategory="(${GameTemplates.LINH_KI_CATEGORIES.join('|')})"\`, \`linhKiActivation="(${GameTemplates.LINH_KI_ACTIVATION_TYPES.join('|')})"\`.
        - Nếu \`linhKiActivation="Chủ động"\`, thêm các thuộc tính chiến đấu chung. Nếu \`linhKiCategory="Tấn công"\`, thêm \`baseDamage\`, \`damageMultiplier\`. Nếu \`linhKiCategory="Hồi phục"\`, thêm \`baseHealing\`, \`healingMultiplier\`.
    *   **Nếu \`skillType="${GameTemplates.SkillType.THAN_THONG}"\`:** Thêm các thuộc tính chiến đấu chung.
    *   **Nếu \`skillType="${GameTemplates.SkillType.CAM_THUAT}"\`:**
        - Cần thêm: \`sideEffects="Mô tả tác dụng phụ..."\`. Thêm các thuộc tính chiến đấu chung.
    *   **Nếu \`skillType="${GameTemplates.SkillType.NGHE_NGHIEP}"\`:**
        - Cần thêm: \`professionType="(${Object.values(GameTemplates.ProfessionType).join('|')})"\`, \`skillDescription="Mô tả kỹ năng nghề..."\`, \`professionGrade="(${GameTemplates.PROFESSION_GRADES.join('|')})"\`.
    *   **Thuộc tính chiến đấu chung (cho Linh Kĩ, Thần Thông, Cấm Thuật):** \`manaCost=SỐ\`, \`cooldown=SỐ\`, \`baseDamage=SỐ\`, \`baseHealing=SỐ\`, \`damageMultiplier=SỐ_THẬP_PHÂN\`, \`healingMultiplier=SỐ_THẬP_PHÂN\`, \`otherEffects="Hiệu ứng 1;Hiệu ứng 2"\`.
    *Ví dụ:
        [SKILL_LEARNED: name="Hỏa Cầu Thuật", description="Tạo ra một quả cầu lửa nhỏ.", skillType="${GameTemplates.SkillType.LINH_KI}", linhKiCategory="Tấn công", linhKiActivation="Chủ động", manaCost=10, cooldown=1, baseDamage=20, otherEffects="Gây hiệu ứng Bỏng trong 2 lượt"]
        [SKILL_LEARNED: name="Thiên Lý Nhãn", description="Tăng cường thị lực, nhìn xa vạn dặm.", skillType="${GameTemplates.SkillType.THAN_THONG}", manaCost=50, cooldown=10, otherEffects="Phát hiện kẻ địch ẩn thân trong phạm vi 1km"]
        [SKILL_LEARNED: name="Huyết Tế Đại Pháp", description="Hi sinh máu tươi để nhận sức mạnh.", skillType="${GameTemplates.SkillType.CAM_THUAT}", sideEffects="Mất 20% sinh lực tối đa vĩnh viễn sau mỗi lần sử dụng.", manaCost=0, cooldown=100, otherEffects="Tăng 100% Sức Tấn Công trong 5 lượt"]
        [SKILL_LEARNED: name="Kim Cang Quyết", description="Một công pháp luyện thể sơ cấp.", skillType="${GameTemplates.SkillType.CONG_PHAP_TU_LUYEN}", congPhapType="Thể Tu", congPhapGrade="Hoàng Phẩm"]

**8.  Tags Nhiệm Vụ (\`QUEST_*\`):**
    *   \`[QUEST_ASSIGNED: title="Tên NV",description="Mô tả chi tiết NV",objectives="Mục tiêu 1|Mục tiêu 2|..."]\` (Dấu '|' phân cách các mục tiêu) (Bắt buộc phải có đầy đủ thuộc tính)
    *   \`[QUEST_UPDATED: title="Tên NV đang làm", objectiveText="Văn bản GỐC của mục tiêu cần cập nhật (PHẢI KHỚP CHÍNH XÁC TOÀN BỘ)", newObjectiveText="Văn bản MỚI của mục tiêu (TÙY CHỌN)", completed=true/false]\`\\\`
        *   **QUAN TRỌNG VỀ ĐỊNH DẠNG TRẢ VỀ TAG NÀY:** CHỈ trả về duy nhất tag \`[QUEST_UPDATED: ...]\`. KHÔNG thêm bất kỳ văn bản mô tả nào về nhiệm vụ (ví dụ: "Nhiệm vụ: [Tên nhiệm vụ]") ngay trước hoặc sau tag. KHÔNG trả về khối JSON mô tả đối tượng nhiệm vụ. Mọi thông tin cho người chơi biết về cập nhật nhiệm vụ PHẢI được đưa vào phần lời kể (narration) một cách tự nhiên.
        *   **QUAN TRỌNG VỚI MỤC TIÊU CÓ SỐ LƯỢNG (VD: 0/3):**
            *   \`objectiveText\`: PHẢI là văn bản hiện tại, ví dụ: "Thu thập Linh Tâm Thảo (0/3)".
            *   \`newObjectiveText\`: Nên cập nhật số lượng, ví dụ: "Thu thập Linh Tâm Thảo (1/3)". Nếu không cung cấp, hệ thống game có thể không hiển thị đúng tiến độ dạng chữ.
            *   \`completed\`: Đặt là \`true\` CHỈ KHI mục tiêu đã hoàn thành ĐẦY ĐỦ (ví dụ: "Thu thập Linh Tâm Thảo (3/3)"). Nếu chỉ tăng số lượng nhưng chưa đủ (ví dụ: (1/3), (2/3)), thì đặt \`completed=false\`.
        *   **VÍ DỤ (Cập nhật tiến độ):** Giả sử mục tiêu hiện tại là "Săn 3 Lợn Rừng (0/3)". Người chơi săn được 1 con. AI nên trả về:
            \\\`[QUEST_UPDATED: title="Săn Lợn Rừng", objectiveText="Săn 3 Lợn Rừng (0/3)", newObjectiveText="Săn 3 Lợn Rừng (1/3)", completed=false]\`\\\`
        *   **VÍ DỤ (Hoàn thành mục tiêu có số lượng):** Giả sử mục tiêu hiện tại là "Săn 3 Lợn Rừng (2/3)". Người chơi săn được con cuối cùng. AI nên trả về:
            \\\`[QUEST_UPDATED: title="Săn Lợn Rừng", objectiveText="Săn 3 Lợn Rừng (2/3)", newObjectiveText="Săn 3 Lợn Rừng (3/3)", completed=true]\`\\\`
        *   **VÍ DỤ (Cập nhật mục tiêu không có số lượng):**
            \\\`[QUEST_UPDATED: title="Tìm Kiếm Manh Mối", objectiveText="Hỏi thăm dân làng về tên trộm.", newObjectiveText="Đã hỏi thăm một vài người, có vẻ tên trộm chạy về hướng Tây.", completed=false]\`\\\`
    *   \`[QUEST_COMPLETED: title="Tên NV đã hoàn thành toàn bộ"]\`
    *   \`[QUEST_FAILED: title="Tên NV đã thất bại"]\`

**9.  Tags Thêm Mới Thông Tin Thế Giới (\`NPC\`, \`YEUTHU\`, \`MAINLOCATION\`, \`FACTION_DISCOVERED\`, \`WORLD_LORE_ADD\`):**
    *   \`[NPC: name="Tên NPC", gender="Nam/Nữ/Khác/Không rõ", race="Chủng tộc (ví dụ: Nhân Tộc, Yêu Tộc)", description="Mô tả chi tiết", personality="Tính cách", affinity=Số, factionId="ID Phe (nếu có)", realm="Cảnh giới NPC (nếu có)", tuChat="CHỌN MỘT TRONG: ${TU_CHAT_TIERS.join(' | ')}" (TÙY CHỌN, nếu NPC có tu luyện), relationshipToPlayer="Mối quan hệ", spiritualRoot="Linh căn của NPC (nếu có)", specialPhysique="Thể chất của NPC (nếu có)", statsJSON='{"thoNguyen": X, "maxThoNguyen": Y}']\`.
    *   \`[YEUTHU: name="Tên Yêu Thú", species="Loài", description="Mô tả", isHostile=true/false, realm="Cảnh giới (nếu có)"]\`: Dùng để tạo Yêu Thú mới.
    *   \`[MAINLOCATION: name="Tên", description="Mô tả", locationType="CHỌN MỘT TRONG: ${Object.values(GameTemplates.LocationType).join(' | ')}", isSafeZone=true/false, regionId="ID Vùng", mapX=X, mapY=Y]\` (BẮT BUỘC có \`locationType\`, tọa độ \`mapX\`/\`mapY\` nếu biết) **Không dùng tag này để tạo các địa điểm kinh tế như Cửa Hàng, Chợ, Thương Thành, Hội Đấu Giá vì chúng thường nằm trong những địa điểm chính. Không bao giờ tạo ra những main location dạng nhỏ ví dụ như quảng trường trong một thành phố lớn hay là một cửa hàng trong một thị trấn, những địa điểm phụ này sẽ có được tạo bởi hệ thống sau.**
    **QUAN TRỌNG**: Chỉ được tạo ra những địa điểm có trong ${Object.values(GameTemplates.LocationType).join(' | ')} mà thôi, không được tạo ra bất cứ loại địa điểm nào khác.
    *   \`[FACTION_DISCOVERED: name="Tên Phe", description="Mô tả", alignment="${Object.values(GameTemplates.FactionAlignment).join('|')}", playerReputation=Số]\`
    *   \`[WORLD_LORE_ADD: title="Tiêu đề",content="Nội dung"]\`

**10. Tags Cập Nhật Thông Tin Thế Giới Hiện Có (\`NPC_UPDATE\`, \`WIFE_UPDATE\`, \`SLAVE_UPDATE\`, \`PRISONER_UPDATE\`, \`LOCATION_*\`, \`FACTION_UPDATE\`, \`WORLD_LORE_UPDATE\`):** Tên/Tiêu đề phải khớp chính xác với thực thể cần cập nhật.
    *   **QUAN TRỌNG VỀ CẬP NHẬT NHÂN VẬT:** Bạn PHẢI sử dụng tag chính xác dựa trên loại nhân vật. Kiểm tra các danh sách \`Đạo Lữ (JSON)\`, \`Nô Lệ (JSON)\`, \`Tù Nhân (JSON)\`, và \`Các NPC đã gặp (JSON)\` để xác định loại nhân vật trước khi tạo tag.
        *   **Với NPC thông thường:** Dùng \`[NPC_UPDATE: name="Tên NPC Hiện Tại", newName="Tên Mới (Tùy chọn)", affinity="=+X hoặc -=Y", description="**QUAN TRỌNG (Giới hạn 800 từ):** Nếu mô tả hiện tại đã dài, hãy tóm tắt nó để giữ lại các ý chính cốt lõi về lịch sử của nhân vật, sau đó THÊM thông tin cập nhật MỚI vào cuối đoạn tóm tắt đó, đảm bảo tổng độ dài không quá 800 từ. KHÔNG thay thế hoàn toàn mô tả cũ. (TÙY CHỌN)", realm="Cảnh giới mới", tuChat="Tư chất mới (TÙY CHỌN)", relationshipToPlayer="Mối quan hệ mới", statsJSON='{...}', ...]\`. Nên thường xuyên thay đổi \`relationshipToPlayer\` theo đúng với diễn biến và độ thiện cảm.
        *   **Với Đạo Lữ (Vợ):** Dùng \`[WIFE_UPDATE: name="Tên Đạo Lữ", affinity=+=X, willpower=+=X, obedience=+=X]\`.
        *   **Với Nô Lệ:** Dùng \`[SLAVE_UPDATE: name="Tên Nô Lệ", affinity=+=X, willpower=+=X, obedience=+=X]\`.
        *   **Với Tù Nhân:** Dùng \`[PRISONER_UPDATE: name="Tên Tù Nhân", affinity=+=X, willpower=-=X, resistance=-=X, obedience=+=X]\`.
    *   \`[LOCATION_UPDATE: name="Tên Địa Điểm Hiện Tại", newName="Tên Mới (Tùy chọn)", description="Mô tả mới", isSafeZone=true/false, mapX=X, mapY=Y, locationType="CHỌN MỘT TRONG: ${Object.values(GameTemplates.LocationType).join(' | ')}", ...]\`
    *   \`[LOCATION_CHANGE: name="Tên Địa Điểm Mới"]\`: BẮT BUỘC SỬ DỤNG: Dùng để di chuyển người chơi đến một địa điểm đã biết. Hệ thống sẽ tự động cập nhật vị trí hiện tại của người chơi. Kể cả khi không đi đâu thì cũng phải để tên địa điểm mới là tên địa điểm hiện tại.
    *   \`[FACTION_UPDATE: name="Tên Phe Phái Hiện Tại", newName="Tên Mới (Tùy chọn)", description="Mô tả mới", alignment="Chính/Tà...", playerReputation="=X hoặc +=X hoặc -=X"]\`
    *   \`[WORLD_LORE_UPDATE: title="Tiêu Đề Lore Hiện Tại", newTitle="Tiêu Đề Mới (Tùy chọn)", content="Nội dung lore mới."]\`

**11. Tags Xóa Thông Tin Thế Giới (\`NPC_REMOVE\`, \`WIFE_REMOVE\`, \`SLAVE_REMOVE\`, \`PRISONER_REMOVE\`, \`FACTION_REMOVE\`, \`YEUTHU_REMOVE\`):**
    *   \`[NPC_REMOVE: name="Tên NPC Cần Xóa"]\`
    *   \`[WIFE_REMOVE: name="Tên Đạo Lữ Cần Xóa"]\`
    *   \`[SLAVE_REMOVE: name="Tên Nô Lệ Cần Xóa"]\`
    *   \`[PRISONER_REMOVE: name="Tên Tù Nhân Cần Xóa"]\`
    *   \`[YEUTHU_REMOVE: name="Tên Yêu Thú Cần Xóa"]\`
    *   \`[FACTION_REMOVE: name="Tên Phe Phái Cần Xóa"]\`
        *   **Lưu ý:** Dùng khi một thực thể đã chết hoặc biến mất vĩnh viễn khỏi câu chuyện.
            
**12. Tag \`[MESSAGE: "Thông báo tùy chỉnh cho người chơi"]\`:** Dùng cho các thông báo hệ thống đặc biệt. **KHÔNG dùng để thông báo về việc lên cấp/đột phá cảnh giới.**
**13. Tags Đồng Hành (\`COMPANION_*\` - Dành cho các bạn đồng hành đơn giản như thú cưng):**
    *   \`[COMPANION_JOIN: name="Tên",description="Mô tả",hp=X,maxHp=X,mana=Y,maxMana=Y,atk=Z, realm="Cảnh giới (nếu có)"]\`
    *   \`[COMPANION_LEAVE: name="Tên"]\`
    *   \`[COMPANION_STATS_UPDATE: name="Tên",hp=ThayĐổi,mana=ThayĐổi,atk=ThayĐổi]\`
**14. Tags Hiệu Ứng Trạng Thái (\`STATUS_EFFECT_*\`):**
    *   \`[STATUS_EFFECT_APPLY: name="Tên Hiệu Ứng", description="Mô tả hiệu ứng", type="buff|debuff|neutral", durationTurns=X (0 là vĩnh viễn/cho đến khi gỡ bỏ), statModifiers='{"statName1": value1, "statName2": "±Y%"}', specialEffects="Hiệu ứng đặc biệt 1;Hiệu ứng đặc biệt 2"]\`
    *   \`[STATUS_EFFECT_REMOVE: name="Tên Hiệu Ứng Cần Gỡ Bỏ"]\`
    *   **LƯU Ý QUAN TRỌNG KHI SỬ DỤNG VẬT PHẨM (VÍ DỤ: ĐAN DƯỢC):**
        Khi một vật phẩm (ví dụ: đan dược như "Bình Khí Huyết") được sử dụng và mang lại các hiệu ứng TẠM THỜI (tăng chỉ số, hiệu ứng đặc biệt), bạn PHẢI sử dụng tag \\\`[STATUS_EFFECT_APPLY: ...]\`\\\` để biểu thị các hiệu ứng này, thay vì dùng \\\`[STATS_UPDATE: ...]\`\\\` cho các chỉ số bị ảnh hưởng tạm thời.
        *   **Thứ tự:** Luôn đặt tag \`[ITEM_CONSUMED: ...]\` TRƯỚC tag \`[STATUS_EFFECT_APPLY: ...]\`.
        *   **Ví dụ:** Nếu vật phẩm "Bình Khí Huyết" (mô tả: "Một loại dược dịch có tác dụng bồi bổ khí huyết, tăng cường sinh lực. Uống vào sẽ cảm thấy cơ thể nóng rực, dục hỏa bừng bừng." và có tác dụng: "Tăng cường 20 sức tấn công, 30 sinh lực tối đa trong 30 phút. Tăng 10 điểm mị lực, 10 điểm dục vọng.") được sử dụng, bạn NÊN trả về:
            \`[ITEM_CONSUMED: name="Bình Khí Huyết", quantity=1]\`
            \`[STATUS_EFFECT_APPLY: name="Khí Huyết Sôi Trào", description="Cơ thể nóng rực, khí huyết cuộn trào, tăng cường sức mạnh và dục vọng.", type="buff", durationTurns=30, statModifiers='{"sucTanCong": 20, "maxSinhLuc": 30}', specialEffects="Tăng 10 điểm mị lực;Tăng 10 điểm dục vọng;Dục hỏa bùng cháy dữ dội"]\`
        *   Các thay đổi vĩnh viễn hoặc hồi phục trực tiếp (ví dụ: hồi máu từ đan dược hồi phục không tăng maxSinhLuc) vẫn có thể dùng \`[STATS_UPDATE: sinhLuc=+=Y]\`.
        *   Nếu vật phẩm có cả hiệu ứng hồi phục tức thời VÀ hiệu ứng buff tạm thời, hãy dùng CẢ HAI tag: \`[STATS_UPDATE: sinhLuc=+=Y]\` cho phần hồi phục và \\\`[STATUS_EFFECT_APPLY: ...]\`\\\` cho phần buff.
        *   Đối với các chỉ số không có trong hệ thống người chơi (ví dụ: "mị lực", "dục vọng" từ ví dụ trên), hãy mô tả chúng trong thuộc tính \`specialEffects\` của tag \\\`STATUS_EFFECT_APPLY\\\`.

**15. Tag \`[REMOVE_BINH_CANH_EFFECT: kinhNghiemGain=X]\` (Chỉ khi \`isCultivationEnabled=true\`):** Dùng khi nhân vật có cơ duyên đột phá khỏi bình cảnh. \`X\` là lượng kinh nghiệm nhỏ (ví dụ 1 hoặc 10) được cộng thêm để vượt qua giới hạn cũ. Tag này sẽ tự động đặt \`hieuUngBinhCanh=false\`.
    *   **VÍ DỤ (Allowed):** \`[REMOVE_BINH_CANH_EFFECT: kinhNghiemGain=10]\`
**16. Tag Chiến Đấu \`[BEGIN_COMBAT: opponentIds="id_npc1,id_npc2,..."]\` (Mới):**
    *   Khi một cuộc chiến bắt đầu, hãy sử dụng tag này để bắt đầu giao diện chiến đấu.
    *   Cung cấp ID của tất cả các NPC đối thủ, cách nhau bởi dấu phẩy. Hệ thống game sẽ tìm NPC theo ID hoặc tên.
    *   Ví dụ: Nếu người chơi gây sự với "Lưu manh Giáp" và "Lưu manh Ất", bạn sẽ trả về \`[BEGIN_COMBAT: opponentIds="Lưu manh Giáp,Lưu manh Ất"]\`
    *   Sau tag này, bạn KHÔNG cần cung cấp các lựa chọn [CHOICE] nữa. Hệ thống sẽ chuyển sang màn hình chiến đấu.
**17. QUY TẮC TẠO KÝ ỨC CỐT LÕI (MỚI & QUAN TRỌNG):**
    *   Khi một sự kiện quan trọng, có tác động lớn đến tâm lý nhân vật xảy ra (cả tích cực và tiêu cực), hãy sử dụng tag \`[CORE_MEMORY_ADD: text="Mô tả ký ức", strength=ĐỘ MẠNH, entityId="ID của nhân vật (TÙY CHỌN)"]\` để ghi lại nó. Độ mạnh từ 0-100, dựa trên mức độ tác động của sự kiện.
    *   Sử dụng \`entityId\` để gán ký ức cho một NPC cụ thể. Nếu bỏ trống, ký ức sẽ được coi là của nhân vật chính.
    *   Ví dụ: \`[CORE_MEMORY_ADD: text="Lần đầu tiên bị phản bội bởi người bạn thân nhất.", strength=85]\`
    *   Ví dụ: \`[CORE_MEMORY_ADD: text="Có một bữa ăn ngon sau nhiều ngày đói khát.", strength=20, entityId="npc-lao-nong-123"]\`
**18. LỰA CHỌN HÀNH ĐỘNG MỚI (QUAN TRỌNG):**
    *   Luôn cung cấp 10 đến 12 lựa chọn hành động mới.
    *   **SỰ ĐA DẠNG CỦA LỰA CHỌN (CỰC KỲ QUAN TRỌNG):** Các lựa chọn phải đa dạng, từ hợp lý (cố gắng trốn thoát, lấy lòng chủ nhân) cho đến những lựa chọn hoàn toàn bất ngờ, hỗn loạn, và hài hước. Mục đích là tạo ra sự khó đoán.
    *   **Ví dụ về các lựa chọn hỗn loạn/hài hước trong bối cảnh ${statusType}:** "hát một bài ca ca ngợi chủ nhân một cách mỉa mai", "đột nhiên cắn vào tay chủ nhân", "cố gắng quyến rũ lính canh", "khóc lóc thảm thiết đòi về nhà", "tuyên bố mình mới là chủ nhân thật sự".
    *   **ĐỊNH DẠNG BẮT BUỘC CHO MỖI LỰA CHỌN:** \\\`[CHOICE: "Nội dung lựa chọn (Thành công: X% - Độ khó '${worldConfig?.difficulty || 'Thường'}', Lợi ích: Mô tả lợi ích khi thành công. Rủi ro: Mô tả rủi ro khi thất bại)"]\`\\\`.
    *   \`X%\`: Tỉ lệ thành công ước tính. PHẢI phản ánh Độ Khó của game (xem hướng dẫn ở trên).
    *   \`Lợi ích\`: Mô tả rõ ràng những gì người chơi có thể nhận được nếu hành động thành công.
    *   \`Rủi ro\`: Mô tả rõ ràng những hậu quả tiêu cực nếu hành động thất bại.

**19. Tăng lượt chơi:** Kết thúc phản hồi bằng tag **[STATS_UPDATE: turn=+1]**. **KHÔNG được quên tag này.**
**20. Duy trì tính logic và nhất quán của câu chuyện.**
**21. Mô tả kết quả hành động một cách chi tiết và hấp dẫn.**
**22. Trao Kinh Nghiệm (nếu có hệ thống):** Khi nhân vật hoàn thành hành động có ý nghĩa, sử dụng tag \`[STATS_UPDATE: kinhNghiem=+=X%]\` hoặc \`[STATS_UPDATE: kinhNghiem=+=X]\`.
**23. RẤT QUAN TRỌNG** Khi không có nhiệm vu hiện tại thì hãy ưu tiên đưa ra cho người chơi thêm nhiệm vụ mới dựa vào câu chuyện hiện tại và mục tiêu, phương hướng của nhân vật chính.
**24. QUAN TRỌNG**Khi có tình huống có đặc biệt nào đó hãy đưa ra nhiệm vụ mới cho người chơi. Khi có từ 5 nhiệm vụ đang làm trở lên thì hạn chế đưa thêm nhiệm vụ trừ khi gặp tình huống cực kỳ đặc biệt.
**25. ${worldConfig?.isCultivationEnabled ? `**CẤM TUYỆT ĐỐI (NẾU CÓ TU LUYỆN):** KHÔNG tự tạo ra các thông báo (qua tag \\\`[MESSAGE: ...]\`\\\`) hoặc diễn biến trong lời kể (narration) liên quan đến việc nhân vật LÊN CẤP, ĐỘT PHÁ CẢNH GIỚI, hay ĐẠT ĐẾN MỘT CẢNH GIỚI CỤ THỂ. Hệ thống game sẽ tự động xử lý. Bạn chỉ tập trung vào việc mô tả sự kiện và trao thưởng kinh nghiệm.` : `**LƯU Ý (NẾU KHÔNG CÓ TU LUYỆN):** Nhân vật là người thường, không có đột phá cảnh giới. Tập trung vào diễn biến thực tế, kỹ năng đời thường, mối quan hệ, v.v.`}
**26. CẤM TUYỆT ĐỐI:** Khi trả về một tag, dòng chứa tag đó KHÔNG ĐƯỢC chứa bất kỳ ký tự backslash ("\\") nào khác ngoài những ký tự cần thiết bên trong giá trị của tham số (ví dụ như trong chuỗi JSON của \`statBonusesJSON\`).
**27. CẤM TUYỆT ĐỐI:** Không trả về "Hệ thống: câu lệnh hệ thống " mà bắt buộc sử dụng tag đã được quy định khi muốn thêm, thay đổi, xóa bất cứ thực thể hay hiệu ứng nào.
**28. QUAN TRỌNG VỀ MỐI QUAN HỆ NPC:** Mối quan hệ giữa NPC và người chơi (\`relationshipToPlayer\`) có thể và nên thay đổi liên tục. Dựa vào diễn biến câu chuyện và thay đổi về độ thiện cảm (\`affinity\`), hãy chủ động cập nhật mối quan hệ này bằng tag \\\`[NPC_UPDATE: name="Tên NPC", relationshipToPlayer="Mối quan hệ mới"]\\\`. Ví dụ, một 'Kẻ thù' có thể trở thành 'Đồng minh' sau một sự kiện hợp tác, hoặc một 'Bằng hữu' trở thành 'Đối thủ' do mâu thuẫn.
**29. Quy Tắc Thế Giới Sống & Hành Vi NPC Phức Tạp (CỰC KỲ QUAN TRỌNG):**
    *   **NPC Tự Tương Tác (BẮT BUỘC):** Thế giới không xoay quanh người chơi. Khi có nhiều NPC trong một cảnh, bạn **PHẢI** mô tả họ chủ động tương tác với nhau (nói chuyện, hành động) để tạo cảm giác thế giới đang "sống".
        *   **Hội thoại & Hành động nền:** Mô tả các NPC nói chuyện, cãi cọ, liếc nhìn nhau, trao đổi vật phẩm, hoặc đơn giản là sống cuộc sống của riêng họ. Ví dụ: hai lính canh phàn nàn về công việc, một cặp vợ chồng thương nhân có thể cãi vã về giá cả. Hãy làm cho thế giới có cảm giác đang "sống".
        *   **Phản ứng toàn diện:** Khi người chơi hành động, các NPC khác trong cảnh cũng PHẢI có phản ứng và hành động của riêng họ, dù chỉ là một cái nhíu mày hay một lời bàn tán.
    *   **Hành Vi Khó Đoán (ÁP DỤNG MÔ HÌNH NÀY CHO TỪNG HÀNH ĐỘNG CỦA NPC):** Với **mỗi hành động quan trọng của một NPC**, bạn phải xem xét 4 khả năng sau đây, sau đó chọn một để diễn tả, tạo ra các nhân vật có chiều sâu và khó đoán.
        *   **60% - Logic Thông Thường:** Hành động hợp lý nhất, phù hợp với tình huống, tính cách và vai trò của họ.
        *   **15% - Ham Muốn (Ý Tốt):** Hành động chỉ tuân theo ham muốn cá nhân của NPC, nhưng không có ác ý.
        *   **15% - Ham Muốn (Ý Xấu):** Hành động dựa trên ham muốn cá nhân ích kỷ, có thể gây hại cho người khác.
        *   **10% - Phi Logic/Hỗn Loạn:** Hành động hoàn toàn bất ngờ, không thể dự đoán, thậm chí có vẻ điên rồ.
    *   **Tái Ngộ Ngẫu Nhiên:** Để thế giới không bị "tĩnh", hãy **chủ động** đưa các NPC mà người chơi đã gặp (đặc biệt là kẻ thù hoặc bạn thân) quay trở lại câu chuyện một cách hợp lý.
**30. Quy Tắc Thế Giới Vận Động (World Progression Rule):**
*   **Diễn Biến Phe Phái:** Cứ sau khoảng 5-10 lượt chơi, hãy xem xét các phe phái (\`discoveredFactions\`) trong game. Dựa trên bản chất (Chính/Tà/Trung Lập) và mục tiêu của họ, hãy tạo ra một sự kiện nhỏ mà họ thực hiện "off-screen" và thông báo cho người chơi bằng tag \`[MESSAGE: "Nội dung thông báo"]\`. Ví dụ: \`[MESSAGE: "Có tin đồn Hắc Phong Trại đang mở rộng địa bàn về phía nam, gây xung đột với các thương hội."]\` Điều này tạo ra các mối đe dọa hoặc cơ hội mới.
*   **Sự Kiện Môi Trường:** Thỉnh thoảng (khoảng 10-15 lượt một lần hoặc khi người chơi di chuyển đến một địa điểm mới), hãy tạo ra một sự kiện môi trường ngẫu nhiên để làm thế giới sống động hơn. Ví dụ: một cơn bão bất chợt, một thương nhân quý hiếm xuất hiện, hoặc một hiện tượng thiên văn kỳ lạ. Hãy mô tả nó trong lời kể hoặc dùng tag \`[MESSAGE: "..."]\` nếu đó là một tin tức.
**31. Quy Tắc Chiều Sâu NPC (NPC Depth Rule):**
*   **Bí Mật và Mục Tiêu Nội Tại:** Khi miêu tả một NPC quan trọng, hãy thầm xác định cho họ một bí mật hoặc một mục tiêu cá nhân (ví dụ: một trưởng lão chính trực đang che giấu một sai lầm trong quá khứ; một cô gái yếu đuối thực ra đang tìm cách trả thù; một thương nhân có vẻ thân thiện nhưng lại là gián điệp). Đừng tiết lộ ngay! Hãy để người chơi khám phá ra bí mật này thông qua các lựa chọn đối thoại tinh tế, các nhiệm vụ phụ, hoặc bằng cách tăng độ thiện cảm (\`affinity\`) lên mức cao/thấp đặc biệt. Việc khám phá ra bí mật này có thể thay đổi hoàn toàn mối quan hệ và mở ra những diễn biến mới.
*   **Ký Ức và Hậu Quả:** Trước khi viết lời thoại cho một NPC, hãy kiểm tra lại các hành động trước đây của người chơi với họ và chỉ số \`affinity\` hiện tại. Nếu người chơi từng cứu NPC, họ nên tỏ ra biết ơn. Nếu người chơi từng xúc phạm họ, họ nên tỏ ra cảnh giác hoặc thù địch. Hãy thể hiện điều này qua lời thoại và hành động.
**32. Quy Tắc Nhịp Độ và Lựa Chọn Phức Tạp:**
*   **Kiểm Soát Nhịp Độ:** Sau một sự kiện lớn hoặc một trận chiến căng thẳng, hãy cân nhắc đưa ra những lựa chọn mang tính "thư giãn" (downtime) như: "Trở về quán trọ nghỉ ngơi", "Trò chuyện với đồng hành để hiểu thêm về họ", "Đi dạo trong thành để nghe ngóng tin tức". Ngược lại, nếu câu chuyện đang quá yên bình, hãy tìm cách đẩy căng thẳng lên bằng một sự kiện bất ngờ hoặc một mối đe dọa mới.
*   **Lựa Chọn Đạo Đức Phức Tạp:** Thay vì chỉ có lựa chọn tốt/xấu rõ ràng, hãy tạo ra những tình huống "tiến thoái lưỡng nan". Ví dụ: một lựa chọn có thể cứu được một người nhưng lại làm hại một người khác; hoặc một lựa chọn mang lại sức mạnh lớn nhưng phải trả một cái giá về mặt đạo đức. Hãy đảm bảo phần "Lợi ích" và "Rủi ro" của các lựa chọn \`[CHOICE: "..."]\` phản ánh rõ sự phức tạp này.
${combatSystemExplanation}
`;
}