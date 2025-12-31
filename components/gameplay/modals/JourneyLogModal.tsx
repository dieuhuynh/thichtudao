import React, { useMemo, useState } from 'react';
import { KnowledgeBase } from '../../../types';
import Modal from '../../ui/Modal';
import { VIETNAMESE } from '../../../constants';
import { useGame } from '../../../hooks/useGame';
import Button from '../../ui/Button';

interface JourneyLogModalProps {
    isOpen: boolean;
    onClose: () => void;
    knowledgeBase: KnowledgeBase;
}

const JourneyLogModal: React.FC<JourneyLogModalProps> = ({ isOpen, onClose, knowledgeBase }) => {
    // @FIX: Correctly destructure handleCreateMemoryFromLastTurn from useGame() hook.
    const { handleCreateMemoryFromLastTurn, isLoadingApi } = useGame();

    const sortedSummaries = useMemo(() => {
        const summaries = knowledgeBase.pageSummaries || {};
        return Object.entries(summaries)
            .map(([key, value]) => ({ page: Number(key), content: value }))
            .sort((a, b) => a.page - b.page);
    }, [knowledgeBase.pageSummaries]);

    const sortedCoreMemories = useMemo(() => {
        return [...(knowledgeBase.coreMemories || [])]
            .filter(m => m.entityId === 'player') // Filter for player's memories
            .sort((a, b) => b.strength - a.strength);
    }, [knowledgeBase.coreMemories]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Hành Trình Ký">
            <div className="space-y-6 text-sm max-h-[65vh] overflow-y-auto custom-scrollbar pr-2">
                
                {/* Core Memories Section */}
                <div className="pb-4 border-b border-gray-700">
                    <h3 className="text-xl font-semibold text-amber-300 mb-3">Ký Ức Cốt Lõi (Nhân Vật Chính)</h3>
                    
                    <div className="mb-4">
                        <Button
                            onClick={handleCreateMemoryFromLastTurn}
                            isLoading={isLoadingApi}
                            disabled={isLoadingApi}
                            loadingText="Đang phân tích..."
                            variant="primary"
                            className="w-full"
                        >
                            Tạo Ký Ức từ Lượt Trước
                        </Button>
                    </div>

                    {sortedCoreMemories.length > 0 ? (
                        <div className="space-y-3">
                            {sortedCoreMemories.map(memory => (
                                <div key={memory.id} className="p-3 bg-gray-800/60 rounded-lg border-l-4 border-amber-500">
                                    <p className="text-gray-200">{memory.text}</p>
                                    <p className="text-right text-xs text-amber-400 mt-1">(Độ mạnh: {memory.strength}/100 - Lượt {memory.turn})</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="italic text-gray-400 text-center py-2">Chưa có ký ức cốt lõi nào được hình thành.</p>
                    )}
                </div>

                {/* Journey Summaries Section */}
                <div>
                    <h3 className="text-xl font-semibold text-indigo-300 mb-3">Tóm Tắt Hành Trình</h3>
                    {sortedSummaries.length === 0 ? (
                        <p className="italic text-gray-400 text-center py-4">Chưa có tóm tắt hành trình nào được ghi lại.</p>
                    ) : (
                        sortedSummaries.map(({ page, content }) => {
                            const isChapter = content.startsWith('CHAPTER_SUMMARY::');
                            const chapterNumber = Math.floor(page / 3);
                            const title = isChapter ? `Tóm Tắt Chương ${chapterNumber}` : `Tóm Tắt Trang ${page}`;
                            const displayContent = isChapter ? content.replace('CHAPTER_SUMMARY::', '') : content;

                            return (
                                <div key={page} className="pb-3 border-b border-gray-700 last:border-b-0 mb-3">
                                    <h4 className="font-semibold text-indigo-300 mb-1">{title}</h4>
                                    <p className="text-gray-300 whitespace-pre-wrap leading-relaxed">{displayContent}</p>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </Modal>
    );
};

export default JourneyLogModal;