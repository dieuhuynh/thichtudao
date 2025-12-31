
import React, { useState, useEffect, useCallback } from 'react';
import { GameScreen } from '../types'; 
import Button from './ui/Button';
import Modal from './ui/Modal'; 
import Spinner from './ui/Spinner'; 
import { VIETNAMESE, GAME_TITLE, APP_VERSION, USER_MANUAL_TEXT } from '../constants';
import { useGame } from '../hooks/useGame';

interface InitialScreenProps {
  setCurrentScreen: (screen: GameScreen) => void;
  onSignOut: () => void; 
  isFirebaseLoading: boolean; 
}

// Function to parse simple Markdown to HTML, now with image support
function markdownToHtml(markdownText: string): string {
    if (!markdownText) return '';
  
    let text = markdownText;
    
    // Normalize line endings
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    
    // Pre-process special elements that should be on their own line
    const urlRegex = /^(https?:\/\/[^\s]+(\.png|\.jpg|\.jpeg|\.gif|\.webp))$/i;
    text = text.split('\n').map(line => {
      const trimmedLine = line.trim();
      if (trimmedLine.match(urlRegex)) {
          return `<img src="${trimmedLine}" alt="Hướng dẫn" class="my-4 rounded-lg shadow-md max-w-full h-auto mx-auto border-2 border-gray-700" />`;
      }
      return line;
    }).join('\n');
  
    // Handle block elements
    // Headers (###)
    text = text.replace(/^### (.*)$/gm, '<h3 class="text-xl font-semibold text-sky-400 mt-6 mb-2">$1</h3>');
  
    // Horizontal Rule (---)
    text = text.replace(/^---$/gm, '<hr class="my-6 border-gray-700" />');
  
    // Pre-process bold within lines before list/paragraph logic
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-yellow-400">$1</strong>');
    
    // Lists (* item)
    let lines = text.split('\n');
    let newLines: string[] = [];
    let inListScope = false;
  
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      const listItemMatch = line.match(/^(\s*)\* (.*)/);
      if (listItemMatch) {
        if (!inListScope) {
          newLines.push('<ul class="list-disc list-outside pl-6 my-3 space-y-1.5 text-gray-300">');
          inListScope = true;
        }
        newLines.push(`<li>${listItemMatch[2]}</li>`);
      } else {
        if (inListScope) {
          newLines.push('</ul>');
          inListScope = false;
        }
        newLines.push(line);
      }
    }
    if (inListScope) { 
      newLines.push('</ul>');
    }
    text = newLines.join('\n');
  
    // Paragraphs
    lines = text.split('\n');
    newLines = [];
    let paragraphBuffer: string[] = [];
  
    const flushParagraph = () => {
      if (paragraphBuffer.length > 0) {
        newLines.push(`<p class="my-2 text-gray-300 leading-relaxed">${paragraphBuffer.join('<br />')}</p>`);
        paragraphBuffer = [];
      }
    };
  
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (trimmedLine.startsWith('<h3') || trimmedLine.startsWith('<hr') || 
          trimmedLine.startsWith('<ul') || trimmedLine.startsWith('</ul') || 
          trimmedLine.startsWith('<li') || trimmedLine.startsWith('<img')) {
        flushParagraph(); 
        newLines.push(line);
      } else if (trimmedLine === '') {
        flushParagraph(); 
      } else {
        paragraphBuffer.push(line); 
      }
    }
    flushParagraph(); 
  
    return newLines.join('\n').replace(/(\n\s*){2,}/g, '\n').trim();
}

const LOCAL_UPDATE_NOTES = `
### CẬP NHẬT LỚN: HỆ THỐNG CHIẾN ĐẤU OFFLINE & SỰ KIỆN

### 1. Hệ Thống Combat Client Offline
*   **Chiến đấu thời gian thực:** Chế độ mới hoạt động hoàn toàn trên trình duyệt, không cần chờ AI phản hồi từng lượt. Tốc độ cực nhanh và mượt mà.
*   **Cơ chế:** Dựa trên chỉ số (HP, MP, ATK) thực tế của nhân vật và đối thủ.
*   **AI Kẻ Địch:** NPC và Yêu Thú nay thông minh hơn, biết ưu tiên tấn công đồng minh yếu máu của bạn hoặc tấn công ngẫu nhiên để gây rối loạn.

### 2. Kỹ Năng & Vật Phẩm Chiến Đấu
*   **Linh Lực Bộc Phát:** Mọi kỹ năng tiêu tốn cố định **8% Max MP**. Lượng MP này được chuyển hóa trực tiếp thành sức mạnh cộng thêm cho đòn đánh.
*   **Sử dụng:** Chọn một kỹ năng (có tiền tố \`combat\`) hoặc đan dược, sau đó chọn mục tiêu (Địch hoặc Ta) để thi triển.

### 3. Cơ Chế "Hắc Thiểm" (Black Flash)
*   **Điều kiện:** Khi sinh lực (HP) của **MỤC TIÊU** xuống dưới **80%**.
*   **Kích hoạt:** Mỗi khi tấn công, có tỉ lệ ngẫu nhiên kích hoạt không gian Hắc Thiểm.
*   **Minigame:** Một vòng tròn đỏ sẽ thu nhỏ lại. Hãy căn thật chuẩn và nhấn khi nó khớp với vòng tròn trắng tâm điểm.
*   **Phần thưởng:** Nếu thành công, đòn đánh sẽ gây sát thương chí mạng (Gấp 4-10 lần bình thường tùy vào chuỗi combo)!

### 4. Cơ Chế "Phản Sát" (Counter)
*   **Kích hoạt:** Nút "Phản Sát" màu đỏ sẽ thỉnh thoảng sáng lên và rung động trong trận đấu.
*   **Minigame:** Bắt các điểm sáng xuất hiện nhanh trên màn hình radar trong thời gian giới hạn.
*   **Phần thưởng:** Tạo ra lớp giáp "Phản Sát Hộ Thể", giảm sát thương nhận vào và phản đòn lại kẻ địch dựa trên số điểm bạn bắt được.

### 5. Sự Kiện Thế Giới & Tái Ngộ NPC
*   **Sự Kiện Thế Giới:** Thế giới game giờ đây sống động hơn với các sự kiện ngẫu nhiên: Bí cảnh xuất hiện, Thiên tai, Xung đột phe phái... buộc bạn phải phản ứng.
*   **Tái Ngộ:** Các NPC cũ (Bạn bè, Kẻ thù, Người yêu) sẽ không biến mất mãi mãi. Họ sẽ chủ động tìm gặp lại bạn dựa trên duyên phận và độ thiện cảm, tạo nên những cuộc hội ngộ bất ngờ.
`;

const InitialScreen: React.FC<InitialScreenProps> = ({ setCurrentScreen }) => {
  const [showUpdateNotesModal, setShowUpdateNotesModal] = useState(false);
  const [updateNotes, setUpdateNotes] = useState<string | null>(null);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [errorNotes, setErrorNotes] = useState<string | null>(null);
  const { onStartDebugCombat } = useGame();

  const [showUserManualModal, setShowUserManualModal] = useState(false);

  const fetchUpdateNotes = useCallback(async () => {
    setIsLoadingNotes(true);
    setErrorNotes(null);
    
    // Instead of fetching from GitHub, we use the local constant for the requested update info.
    // Simulating a short delay for smooth UI transition.
    setTimeout(() => {
        setUpdateNotes(LOCAL_UPDATE_NOTES);
        setIsLoadingNotes(false);
    }, 300);
    
  }, []);
  
  const handleShowUpdateNotes = () => {
    if (!updateNotes && !errorNotes && !isLoadingNotes) {
      fetchUpdateNotes();
    }
    setShowUpdateNotesModal(true);
  };
  
  const handleShowUserManual = () => {
    setShowUserManualModal(true);
  };

  const handleLoadGameClick = () => {
    setCurrentScreen(GameScreen.LoadGameSelection);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-900 p-6 text-center">
      <h1 className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 mb-6">
        {GAME_TITLE}
      </h1>
      <p className="text-xl text-gray-300 mb-12 max-w-2xl">{VIETNAMESE.welcomeMessage(GAME_TITLE)}</p>
      
      <div className="space-y-4 w-full max-w-sm">
        <Button 
          variant="primary" 
          size="lg" 
          className="w-full"
          onClick={() => setCurrentScreen(GameScreen.GameSetup)}
        >
          {VIETNAMESE.newGame}
        </Button>
        <Button 
          variant="secondary" 
          size="lg" 
          className="w-full" 
          onClick={handleLoadGameClick}
        >
          {VIETNAMESE.loadGame}
        </Button>
         <Button 
            variant="ghost" 
            size="md" 
            className="w-full" 
            onClick={() => setCurrentScreen(GameScreen.ImportExport)}
          >
          {VIETNAMESE.importExportData}
        </Button>
        <Button 
          variant="ghost" 
          size="md" 
          className="w-full"
          onClick={handleShowUpdateNotes}
        >
          {VIETNAMESE.updateNotesButton || "Thông Tin Cập Nhật"}
        </Button>
        <Button 
          variant="ghost" 
          size="md" 
          className="w-full"
          onClick={handleShowUserManual}
        >
          Hướng Dẫn Sử Dụng
        </Button>
         <Button 
            variant="ghost" 
            size="md" 
            className="w-full" 
            onClick={() => setCurrentScreen(GameScreen.ApiSettings)}
          >
          {VIETNAMESE.apiSettings}
        </Button>
        <Button 
            variant="ghost" 
            size="md" 
            className="w-full" 
            onClick={() => setCurrentScreen(GameScreen.StorageSettings)}
          >
          {VIETNAMESE.storageSettings} 
        </Button>
        <Button 
            variant="ghost" 
            size="md" 
            className="w-full border-red-500 text-red-300 hover:bg-red-700/50" 
            onClick={onStartDebugCombat}
          >
          battle 3.0
        </Button>
      </div>
      <p className="mt-12 text-sm text-gray-500">Phiên bản {APP_VERSION}</p>

      {showUpdateNotesModal && (
        <Modal
          isOpen={showUpdateNotesModal}
          onClose={() => setShowUpdateNotesModal(false)}
          title={VIETNAMESE.updateNotesModalTitle || "Thông Tin Cập Nhật Game"}
        >
          {isLoadingNotes && <Spinner text={VIETNAMESE.loadingUpdateNotes || "Đang tải..."} className="my-4" />}
          {errorNotes && <p className="text-red-400 bg-red-900/30 p-3 rounded-md border border-red-600 my-4">{errorNotes}</p>}
          {updateNotes && !isLoadingNotes && !errorNotes && (
            <div 
              className="text-sm text-gray-200 max-h-[60vh] overflow-y-auto custom-scrollbar p-1 bg-gray-800/50 rounded"
              dangerouslySetInnerHTML={{ __html: markdownToHtml(updateNotes) }}
            />
          )}
          {!updateNotes && !isLoadingNotes && !errorNotes && (
            <p className="text-gray-400 italic my-4">{VIETNAMESE.noUpdateNotesAvailable || "Chưa có thông tin cập nhật."}</p>
          )}
        </Modal>
      )}

      {showUserManualModal && (
        <Modal
            isOpen={showUserManualModal}
            onClose={() => setShowUserManualModal(false)}
            title="Hướng Dẫn Sử Dụng"
        >
          <div 
            className="text-sm text-gray-200 max-h-[60vh] overflow-y-auto custom-scrollbar p-2 bg-gray-800/50 rounded"
            dangerouslySetInnerHTML={{ __html: markdownToHtml(USER_MANUAL_TEXT) }}
          />
        </Modal>
      )}
    </div>
  );
};

export default InitialScreen;
