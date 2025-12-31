import { KnowledgeBase, NPC, Wife, Slave, Prisoner } from '../types';

export const generateTimeSkipSummaryPrompt = (
    kb: KnowledgeBase,
    duration: { days: number, months: number, years: number },
    // FIX: Included Prisoner in the type definition to match the data being passed.
    allNpcs: (NPC | Wife | Slave | Prisoner)[],
    top3Npcs: (NPC | Wife | Slave | Prisoner)[]
): string => {
    const totalDays = duration.days + (duration.months * 30) + (duration.years * 360);
    const totalYears = totalDays / 360;

    const formatNpcForPrompt = (npc: NPC | Wife | Slave | Prisoner) => {
        return `- ${npc.name} (ID: ${npc.id}, Thọ nguyên còn lại: ${npc.stats?.thoNguyen || 'Không rõ'})`;
    };
    
    const formatTopNpcForPrompt = (npc: NPC | Wife | Slave | Prisoner) => {
        return `- ${npc.name} (Thiện cảm: ${npc.affinity}, Thân phận: ${'entityType' in npc ? (npc as any).entityType : 'NPC'}, Mô tả: ${npc.description})`;
    };

    return `
Bạn là một AI kể chuyện chuyên nghiệp, có nhiệm vụ tóm tắt lại một khoảng thời gian dài đã trôi qua trong thế giới game.

**BỐI CẢNH:**
- Nhân vật chính "${kb.worldConfig?.playerName}" đã bế quan tu luyện.
- **Tổng thời gian đã trôi qua:** ${totalDays} ngày (${duration.years} năm, ${duration.months} tháng, ${duration.days} ngày).
- **Tình hình thế giới trước khi bế quan:**
  - Chủ đề: ${kb.worldConfig?.theme}
  - Tóm tắt các sự kiện gần đây: ${(Object.values(kb.pageSummaries).slice(-2).join('\n')) || 'Không có.'}

**DANH SÁCH CÁC NHÂN VẬT TRONG THẾ GIỚI VÀ TUỔI THỌ CỦA HỌ:**
${allNpcs.map(formatNpcForPrompt).join('\n')}

**TOP 3 NHÂN VẬT THÂN THIẾT NHẤT VỚI NGƯỜI CHƠI:**
${top3Npcs.map(formatTopNpcForPrompt).join('\n')}

**NHIỆM VỤ CỦA BẠN:**
Viết một đoạn văn tường thuật (narration) hoàn chỉnh, mô tả những gì đã xảy ra trong ${totalDays} ngày người chơi vắng mặt. Đoạn văn phải bao gồm 4 phần sau, được lồng ghép một cách tự nhiên:

1.  **Lời Dẫn Truyện:** Mở đầu bằng cách mô tả sự trôi qua của thời gian, cảnh vật thay đổi, và cảm giác của người chơi khi xuất quan.

2.  **Sinh Ly Tử Biệt (BẮT BUỘC KIỂM TRA):**
    *   Với mỗi NPC trong danh sách trên, hãy kiểm tra xem **"Thọ nguyên còn lại"** của họ có nhỏ hơn **${totalYears.toFixed(2)} năm** hay không.
    *   Nếu có, hãy kể một đoạn văn ngắn về sự ra đi của họ do hết tuổi thọ.
    *   Đồng thời, tạo tag **[NPC_REMOVE: name="Tên NPC đã chết"]** cho mỗi người.

3.  **Tình Cảm Vắng Mặt (QUAN TRỌNG):**
    *   Với **mỗi người** trong **TOP 3 NHÂN VẬT THÂN THIẾT NHẤT**, hãy viết một đoạn văn ngắn (khoảng 500 từ cho mỗi người) mô tả cuộc sống và cảm xúc của họ khi người chơi vắng mặt.
    *   **Toàn quyền sáng tạo:** Bạn có thể kể về việc họ tu luyện ra sao, có gặp khó khăn gì không, và họ cảm thấy nhớ nhung, lo lắng, hay có những suy nghĩ gì về người chơi.
    *   Hãy làm cho câu chuyện của họ trở nên sống động và có chiều sâu.

4.  **Thế Sự Biến Đổi:**
    *   Kể vắn tắt 1-2 sự kiện lớn đã xảy ra trên thế giới (ví dụ: một cuộc chiến giữa các phe phái, một bí cảnh mới xuất hiện, một nhân vật quan trọng mới nổi lên).
    *   Tạo các tag tương ứng như \`[FACTION_UPDATE: ...]\`, \`[NPC_UPDATE: ...]\` để phản ánh những thay đổi này.

**QUY TẮC CUỐI CÙNG:**
- **KHÔNG** tạo tag \`[CHANGE_TIME]\`. Hệ thống sẽ tự xử lý.
- **KHÔNG** tạo tag \`[CHOICE]\`.
- Kết hợp tất cả các phần trên thành một lời kể duy nhất, liền mạch. Bắt đầu ngay bằng lời kể, không có lời dẫn.
`;
};