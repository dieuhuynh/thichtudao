import { VIETNAMESE } from '../constants';

export const generateSummarizeChapterPrompt = (
    summaries: string[],
    chapterNumber: number
): string => {
    const [summary1, summary2, summary3] = summaries;

    return `
Bạn là một AI biên tập viên, chuyên nghiệp trong việc gộp và chắt lọc các bản tóm tắt nhỏ thành một bản tóm tắt chương mạch lạc.

Dưới đây là 3 bản tóm tắt của 3 trang truyện liên tiếp.

**Tóm Tắt Trang ${chapterNumber * 3 - 2}:**
${summary1}

---
**Tóm Tắt Trang ${chapterNumber * 3 - 1}:**
${summary2}

---
**Tóm Tắt Trang ${chapterNumber}:**
${summary3}

---
**YÊU CẦU:**
Dựa trên 3 bản tóm tắt trên, hãy viết một đoạn văn **Tóm Tắt Chương ${chapterNumber}** duy nhất (khoảng 400-500 chữ). Bản tóm tắt này phải:
1.  Kết nối các sự kiện từ 3 trang thành một mạch truyện liền lạc.
2.  Tập trung vào các diễn biến chính, các bước ngoặt quan trọng, và sự phát triển của nhân vật hoặc cốt truyện trong cả chương.
3.  Lược bỏ các chi tiết phụ đã được tóm tắt ở cấp trang để bản tóm tắt chương cô đọng hơn.

**QUAN TRỌNG:** Chỉ viết đoạn văn tóm tắt. KHÔNG thêm bất kỳ lời dẫn hay tag nào khác.
`;
};
