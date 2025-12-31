import React, { useState, useEffect, useRef } from 'react';
import Modal from '../../ui/Modal';
import { GameEntity, GameEntityType } from '../../../hooks/useGameplayModals';
import { KnowledgeBase, NPC, Wife, Slave, Prisoner, PlayerStats, Quest, Item, Skill, GameLocation, Faction, WorldLoreEntry, YeuThu, Companion } from '../../../types';
import { VIETNAMESE } from '../../../constants';
import Button from '../../ui/Button';
import { getDeterministicAvatarSrc } from '../../../utils/avatarUtils';
import * as GameTemplates from '../../../templates';
import { useGame } from '../../../hooks/useGame';
import InputField from '../../ui/InputField';

interface EntityDetailModalProps {
    selectedEntity: { type: GameEntityType; entity: GameEntity } | null;
    isOpen: boolean;
    onClose: () => void;
    knowledgeBase: KnowledgeBase;
}

const StatField: React.FC<{ label: string, value: React.ReactNode, valueClassName?: string }> = ({ label, value, valueClassName }) => {
    if (value === undefined || value === null || value === "") return null;
    return (
        <div>
            <span className="text-gray-400 text-xs sm:text-sm">{label}:</span>
            <span className={`ml-2 font-semibold text-sm ${valueClassName || 'text-gray-100'}`}>{value}</span>
        </div>
    );
};

const StatRow = ({ label, value, valueClassName }: { label: string, value: React.ReactNode, valueClassName?: string }) => (
    <div className="flex justify-between border-b border-gray-700/50 py-1.5 text-sm">
        <span className="text-gray-400 font-medium">{label}:</span>
        <span className={`text-right ml-2 ${valueClassName || 'text-gray-200'}`}>{value}</span>
    </div>
);

const getRelationshipStyle = (type: string) => {
    const t = type.toLowerCase();
    if (t.includes('kẻ thù') || t.includes('đối thủ') || t.includes('cừu nhân') || t.includes('giết')) {
        return 'border-red-500 bg-red-900/20 text-red-200';
    }
    if (t.includes('vợ') || t.includes('chồng') || t.includes('đạo lữ') || t.includes('yêu') || t.includes('tình')) {
        return 'border-pink-500 bg-pink-900/20 text-pink-200';
    }
    if (t.includes('cha') || t.includes('mẹ') || t.includes('sư') || t.includes('huynh') || t.includes('đệ') || t.includes('tỷ') || t.includes('muội') || t.includes('con')) {
        return 'border-blue-500 bg-blue-900/20 text-blue-200';
    }
    if (t.includes('bằng hữu') || t.includes('bạn') || t.includes('đồng minh')) {
        return 'border-green-500 bg-green-900/20 text-green-200';
    }
    return 'border-gray-500 bg-gray-800 text-gray-300';
};

const EntityDetailModal: React.FC<EntityDetailModalProps> = ({
    selectedEntity,
    isOpen,
    onClose,
    knowledgeBase,
}) => {
    const { onGenerateAndUploadEntityAvatar, avatarGenerationState, apiError, onUpdateEntityAvatar } = useGame();
    const [showCoreMemories, setShowCoreMemories] = useState(false);
    const [showRelationships, setShowRelationships] = useState(false);
    
    const [aiAvatarPrompt, setAiAvatarPrompt] = useState('');
    const [aiAvatarError, setAiAvatarError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen && selectedEntity && (selectedEntity.type === 'npc' || selectedEntity.type === 'yeuThu')) {
            const person = selectedEntity.entity as NPC | YeuThu;
            const genderText = 'gender' in person ? (person as NPC).gender : 'Không xác định';
            const personalityText = 'personalityTraits' in person ? (person as NPC).personalityTraits?.join(', ') : 'Không xác định';

            const defaultPrompt = `Masterpiece anime character portrait in the dynamic and highly detailed art style of Yusuke Murata (One-Punch Man, VERSUS). Character: ${person.name}. Gender: ${genderText}. Personality: ${personalityText}. Appearance and key features: ${person.description}. Emphasize clean lines, intricate details, and expressive, dramatic lighting. Key visual, official art.`;
            setAiAvatarPrompt(defaultPrompt);
        } else {
            setAiAvatarPrompt('');
            setAiAvatarError(null);
        }
    }, [isOpen, selectedEntity]);

    useEffect(() => {
        if (apiError && avatarGenerationState !== 'idle') {
            setAiAvatarError(apiError);
        } else {
            setAiAvatarError(null);
        }
    }, [apiError, avatarGenerationState]);

    const handleGenerateAvatar = async () => {
        if (!selectedEntity || !aiAvatarPrompt.trim() || !(selectedEntity.type === 'npc' || selectedEntity.type === 'yeuThu')) return;
        setAiAvatarError(null);
        await onGenerateAndUploadEntityAvatar(selectedEntity.type as 'npc' | 'yeuThu', (selectedEntity.entity as any).id, aiAvatarPrompt);
    };

    if (!selectedEntity) return null;

    const { type, entity } = selectedEntity;
    
    let title = "Chi Tiết";
    let content: React.ReactNode = null;

    if ('name' in entity && entity.name) title = entity.name;
    if ('title' in entity && entity.title && type !== 'npc' && type !== 'lore') title = entity.title;


    switch(type) {
        case 'npc':
        case 'wife':
        case 'slave':
        case 'prisoner': {
            const person = entity as NPC | Wife | Slave | Prisoner;
            const entityMemories = knowledgeBase.coreMemories.filter(m => m.entityId === person.id);
            const relationships = person.relationships || [];
            const skills = person.skills || [];
            
            const combatSkills = skills.filter(s => 
                s.skillType === GameTemplates.SkillType.LINH_KI ||
                s.skillType === GameTemplates.SkillType.THAN_THONG ||
                s.skillType === GameTemplates.SkillType.CAM_THUAT
            );
            
            content = (
                <div className="space-y-4">
                    <div className="text-center">
                        <img src={getDeterministicAvatarSrc(person)} alt={person.name} className="w-32 h-32 rounded-lg object-cover mx-auto mb-3 border-2 border-pink-500 shadow-md" />
                        <h3 className="text-2xl font-bold">{person.name}</h3>
                        <p className="text-md text-gray-400">{person.race || 'Không rõ'}</p>
                        {person.title && <p className="text-sm text-gray-500">{person.title}</p>}
                    </div>
                    
                    <div className="bg-gray-900/40 p-3 rounded-lg">
                        <h4 className="font-semibold text-lg text-indigo-300 border-b border-gray-600 pb-2 mb-3">Thông Tin Cơ Bản & Tu Luyện</h4>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                            <StatField label="Giới tính" value={person.gender} />
                            <StatField label="Chủng tộc" value={person.race} />
                            {person.personalityTraits && person.personalityTraits.length > 0 && (<div className="col-span-2"><StatField label="Tính cách" value={person.personalityTraits.join(', ')} /></div>)}
                            <div className="col-span-2 border-t border-gray-700/50 my-1"></div>
                            <StatField label="Cảnh giới" value={person.realm} valueClassName="text-amber-400 font-bold"/>
                            <StatField label="Tư chất" value={person.tuChat} />
                            <StatField label="Linh Căn" value={person.spiritualRoot} />
                            <div className="col-span-2"><StatField label="Thể Chất" value={person.specialPhysique} /></div>
                        </div>
                    </div>

                    <div className="bg-gray-900/40 p-3 rounded-lg">
                        <div className="flex justify-between items-center border-b border-gray-600 pb-2 mb-3">
                            <h4 className="font-semibold text-lg text-indigo-300">Trạng thái quan hệ</h4>
                            <Button
                                onClick={() => setShowRelationships(!showRelationships)}
                                variant="ghost"
                                size="sm"
                                className="text-[10px] sm:text-xs !py-1 !px-2 border border-gray-600 hover:bg-gray-700 text-gray-300"
                            >
                                {showRelationships ? 'Ẩn Người Quen' : `Người Quen (${relationships.length})`}
                            </Button>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                            <StatField label="Thiện cảm" value={person.affinity} valueClassName={person.affinity >= 0 ? "text-green-400" : "text-red-400"}/>
                            {('willpower' in person) && <StatField label="Ý chí" value={(person as any).willpower} />}
                            {('obedience' in person) && <StatField label="Phục tùng" value={(person as any).obedience} />}
                            {('resistance' in person) && <StatField label="Phản kháng" value={(person as Prisoner).resistance} />}
                        </div>

                        {showRelationships && (
                            <div className="mt-3 pt-3 border-t border-gray-700 space-y-2 animate-fade-in">
                                {relationships.length > 0 ? (
                                    relationships.map((rel, idx) => {
                                        const styleClass = getRelationshipStyle(rel.type);
                                        return (
                                            <div key={idx} className={`p-2 rounded border-l-4 text-xs flex flex-col gap-1 ${styleClass}`}>
                                                <div className="flex justify-between items-center">
                                                    <span className="font-bold uppercase opacity-80 tracking-wide">{rel.type}</span>
                                                    <span className="font-semibold text-white bg-black/30 px-2 py-0.5 rounded">{rel.targetName}</span>
                                                </div>
                                                {rel.note && <span className="italic opacity-70 border-t border-white/10 pt-1 mt-1 block">"{rel.note}"</span>}
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="text-gray-500 italic text-xs text-center">Chưa có thông tin về người thân quen.</p>
                                )}
                            </div>
                        )}
                    </div>

                    {person.stats && (person.stats.maxSinhLuc != null || person.stats.sucTanCong != null) && (
                        <div className="bg-gray-900/40 p-3 rounded-lg">
                            <h4 className="font-semibold text-lg text-indigo-300 border-b border-gray-600 pb-2 mb-3">Chỉ số chiến đấu</h4>
                            <ul className="text-sm space-y-1.5">
                                {person.stats.maxSinhLuc != null && <li><strong className="text-gray-400">Sinh Lực:</strong> {person.stats.sinhLuc ?? '??'} / {person.stats.maxSinhLuc}</li>}
                                {person.stats.maxLinhLuc != null && person.stats.maxLinhLuc > 0 && <li><strong className="text-gray-400">Linh Lực:</strong> {person.stats.linhLuc ?? '??'} / {person.stats.maxLinhLuc}</li>}
                                {person.stats.sucTanCong != null && <li><strong className="text-gray-400">Sức Tấn Công:</strong> {person.stats.sucTanCong}</li>}
                                {person.stats.maxKinhNghiem != null && person.stats.maxKinhNghiem > 0 && <li><strong className="text-gray-400">Kinh Nghiệm:</strong> {person.stats.kinhNghiem ?? '??'} / {person.stats.maxKinhNghiem}</li>}
                                {person.stats.thoNguyen !== undefined && <li className="col-span-2"><strong className="text-gray-400">Thọ Nguyên:</strong> {Math.floor(person.stats.thoNguyen)} / {person.stats.maxThoNguyen ?? '??'}</li>}
                            </ul>
                        </div>
                    )}
                    
                    <div className="bg-gray-900/40 p-3 rounded-lg border border-purple-900/30">
                        <h4 className="font-semibold text-lg text-purple-400 border-b border-gray-600 pb-2 mb-3">Kỹ Năng Chiến Đấu</h4>
                        {combatSkills.length > 0 ? (
                            <ul className="space-y-2">
                                {combatSkills.map((skill, idx) => (
                                    <li key={idx} className="bg-gray-800/60 p-2 rounded border border-gray-700">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="font-semibold text-indigo-200 text-sm">
                                                {skill.name.replace(/^combat\s+/i, '')}
                                            </span>
                                            {skill.skillType && <span className="text-[10px] text-gray-500 uppercase bg-black/20 px-1 rounded">{skill.skillType}</span>}
                                        </div>
                                        <p className="text-xs text-gray-400 italic">{skill.description}</p>
                                        {(skill.baseDamage || skill.healingAmount) ? (
                                            <p className="text-[10px] text-gray-500 mt-1">
                                                {skill.baseDamage ? `Sát thương: ${skill.baseDamage}` : ''}
                                                {skill.baseDamage && skill.healingAmount ? ' | ' : ''}
                                                {skill.healingAmount ? `Hồi phục: ${skill.healingAmount}` : ''}
                                                {skill.manaCost ? ` | MP: ${skill.manaCost}` : ''}
                                            </p>
                                        ) : null}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-gray-500 italic text-xs text-center">Chưa có kỹ năng chiến đấu.</p>
                        )}
                    </div>
                    
                    <div className="pt-3 border-t border-gray-700/50">
                        <p className="text-sm italic text-gray-400">{person.description}</p>
                        {person.history && person.history.length > 0 && (
                            <details className="mt-2 group">
                                <summary className="text-xs font-medium text-indigo-400 cursor-pointer hover:text-indigo-300 select-none">
                                    Xem Lịch Sử Mô Tả ({person.history.length})
                                </summary>
                                <div className="mt-2 pl-2 border-l-2 border-gray-700 space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                                    {[...person.history].reverse().map((desc, i) => (
                                        <p key={i} className="text-xs text-gray-500 italic border-b border-gray-800/50 pb-1">
                                            {desc}
                                        </p>
                                    ))}
                                </div>
                            </details>
                        )}
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-gray-700 space-y-2">
                        <Button onClick={() => setShowCoreMemories(!showCoreMemories)} variant="secondary" className="w-full flex justify-between items-center">
                            <span>Ký Ức Cốt Lõi ({entityMemories.length})</span>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-4 h-4 transition-transform ${showCoreMemories ? 'rotate-180' : ''}`}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                            </svg>
                        </Button>
                        {showCoreMemories && (
                            <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar bg-gray-800 p-2 rounded-md border border-gray-700">
                                {entityMemories.length > 0 ? (
                                    entityMemories.sort((a, b) => b.strength - a.strength).map(mem => (
                                        <div key={mem.id} className="p-2 bg-gray-700/50 rounded border-l-2 border-indigo-400 text-xs">
                                            <p className="text-gray-200">{mem.text}</p>
                                            <p className="text-right text-[10px] text-indigo-300 mt-1">Độ mạnh: {mem.strength}</p>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-xs text-gray-500 italic text-center">Chưa có ký ức nào.</p>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            );
            break;
        }
        case 'item': {
            const item = entity as Item;
            title = item.name;
            content = (
                <div className="space-y-4">
                    <p className="text-sm italic text-gray-400">{item.description}</p>
                    <div className="space-y-1.5 bg-gray-900/40 p-3 rounded-lg">
                        <StatRow label="Loại" value={VIETNAMESE[`itemCategory_${item.category}` as keyof typeof VIETNAMESE] || item.category} />
                        <StatRow label="Độ hiếm" value={item.rarity} />
                        <StatRow label="Số lượng" value={item.quantity} />
                        <StatRow label="Giá trị" value={`${item.value?.toLocaleString() || 0} ${knowledgeBase.worldConfig?.currencyName || ''}`} />
                        {item.itemRealm && <StatRow label="Cảnh giới vật phẩm" value={item.itemRealm} />}
                    </div>
                    
                    {item.category === GameTemplates.ItemCategory.EQUIPMENT && (
                        <div className="space-y-2 bg-gray-900/40 p-3 rounded-lg">
                             <h4 className="font-semibold text-indigo-300 text-base mb-2">Thuộc tính trang bị</h4>
                             <StatRow label="Loại trang bị" value={(item as GameTemplates.EquipmentTemplate).equipmentType} />
                             {(item as GameTemplates.EquipmentTemplate).slot && <StatRow label="Vị trí" value={(item as GameTemplates.EquipmentTemplate).slot} />}
                             {(item as GameTemplates.EquipmentTemplate).statBonuses && Object.keys((item as GameTemplates.EquipmentTemplate).statBonuses).length > 0 && (
                                <div className="pt-2">
                                    <h5 className="text-sm font-semibold text-gray-300 mb-1">Chỉ số cộng thêm:</h5>
                                    <ul className="list-disc list-inside pl-2 text-sm space-y-1">
                                        {Object.entries((item as GameTemplates.EquipmentTemplate).statBonuses).map(([stat, value]) => (
                                            <li key={stat}>{stat}: <span className="font-bold text-green-400">+{value}</span></li>
                                        ))}
                                    </ul>
                                </div>
                             )}
                             {(item as GameTemplates.EquipmentTemplate).uniqueEffects && (item as GameTemplates.EquipmentTemplate).uniqueEffects.length > 0 && (
                                <div className="pt-2">
                                    <h5 className="text-sm font-semibold text-gray-300 mb-1">Hiệu ứng đặc biệt:</h5>
                                    <ul className="list-disc list-inside pl-2 text-sm space-y-1">
                                        {(item as GameTemplates.EquipmentTemplate).uniqueEffects.map((effect, i) => <li key={i}>{effect}</li>)}
                                    </ul>
                                </div>
                             )}
                        </div>
                    )}
                    {item.category === GameTemplates.ItemCategory.POTION && (
                         <div className="space-y-2 bg-gray-900/40 p-3 rounded-lg">
                            <h4 className="font-semibold text-indigo-300 text-base mb-2">Công dụng đan dược</h4>
                            <StatRow label="Loại đan dược" value={(item as GameTemplates.PotionTemplate).potionType} />
                            {(item as GameTemplates.PotionTemplate).effects && (item as GameTemplates.PotionTemplate).effects.length > 0 && (
                                <div className="pt-2">
                                    <h5 className="text-sm font-semibold text-gray-300 mb-1">Hiệu ứng:</h5>
                                    <ul className="list-disc list-inside pl-2 text-sm space-y-1">
                                        {(item as GameTemplates.PotionTemplate).effects.map((effect, i) => <li key={i}>{effect}</li>)}
                                    </ul>
                                </div>
                             )}
                             {(item as GameTemplates.PotionTemplate).durationTurns ? <StatRow label="Thời gian hiệu lực" value={`${(item as GameTemplates.PotionTemplate).durationTurns} lượt`} /> : null}
                             {(item as GameTemplates.PotionTemplate).cooldownTurns ? <StatRow label="Thời gian hồi" value={`${(item as GameTemplates.PotionTemplate).cooldownTurns} lượt`} /> : null}
                         </div>
                    )}
                </div>
            );
            break;
        }
        case 'skill': {
            const skill = entity as Skill;
            title = skill.name;
            content = (
                 <div className="space-y-4">
                    <p className="text-sm italic text-gray-400">{skill.description}</p>
                    <div className="space-y-1.5 bg-gray-900/40 p-3 rounded-lg">
                        <StatRow label="Loại" value={skill.skillType} />
                        <StatRow label="Độ thuần thục" value={`${skill.proficiencyTier || 'Sơ Nhập'} (${skill.proficiency || 0}/${skill.maxProficiency || 100} EXP)`} />
                    </div>
                    <div className="space-y-1.5 bg-gray-900/40 p-3 rounded-lg">
                        <h4 className="font-semibold text-indigo-300 text-base mb-2">Thuộc tính chiến đấu</h4>
                        <StatRow label="Tiêu hao" value={`${skill.manaCost || 0} MP`} />
                        <StatRow label="Hồi chiêu" value={`${skill.cooldown || 0} lượt`} />
                        {skill.baseDamage > 0 && <StatRow label="Sát thương cơ bản" value={skill.baseDamage} />}
                        {skill.healingAmount > 0 && <StatRow label="Hồi phục cơ bản" value={skill.healingAmount} />}
                        {skill.damageMultiplier > 0 && <StatRow label="Sát thương theo % ATK" value={`${skill.damageMultiplier * 100}%`} />}
                        {skill.healingMultiplier > 0 && <StatRow label="Hồi phục theo % ATK" value={`${skill.healingMultiplier * 100}%`} />}
                    </div>
                     {skill.detailedEffect && (
                        <div className="space-y-1 bg-gray-900/40 p-3 rounded-lg">
                            <h4 className="font-semibold text-indigo-300 text-base mb-2">Hiệu ứng chi tiết</h4>
                            <p className="text-sm text-gray-300">{skill.detailedEffect}</p>
                        </div>
                     )}
                 </div>
            );
            break;
        }
        case 'quest': {
            const quest = entity as Quest;
            title = quest.title;
            content = (
                 <div className="space-y-4">
                    <p className="text-sm italic text-gray-400">{quest.description}</p>
                    
                    <div className="bg-gray-900/40 p-3 rounded-lg">
                        <h4 className="font-semibold text-lg text-indigo-300 border-b border-gray-600 pb-2 mb-3">Mục tiêu</h4>
                        <ul className="space-y-2">
                            {quest.objectives.map(obj => (
                                <li key={obj.id} className={`flex items-center text-sm ${obj.completed ? 'text-gray-500 line-through' : 'text-gray-200'}`}>
                                    {obj.completed ? 
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2 text-green-400 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg> :
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2 text-gray-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" /></svg>
                                    }
                                    <span>{obj.text}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {quest.rewardText && (
                        <div className="bg-green-900/20 p-3 rounded-lg border border-green-700/50">
                            <h4 className="font-semibold text-green-300">{VIETNAMESE.questRewardLabel}</h4>
                            <p className="text-sm text-gray-300">{quest.rewardText}</p>
                        </div>
                    )}

                    {quest.punishmentText && (
                        <div className="bg-red-900/20 p-3 rounded-lg border border-red-700/50">
                            <h4 className="font-semibold text-red-300">{VIETNAMESE.questPunishmentLabel}</h4>
                            <p className="text-sm text-gray-300">{quest.punishmentText}</p>
                        </div>
                    )}

                     {quest.deadlineTurn && (
                         <div className="text-center text-xs text-red-400 mt-2">
                            {VIETNAMESE.questDeadlineLabel}: Lượt {quest.deadlineTurn}
                         </div>
                     )}
                 </div>
            );
            break;
        }
        case 'yeuThu': {
            const yt = entity as YeuThu;
            content = (
                <div className="space-y-3">
                    <div className="text-center">
                        <img src={getDeterministicAvatarSrc(yt)} alt={yt.name} className="w-32 h-32 rounded-lg object-cover mx-auto mb-2 border-2 border-red-500" />
                        <h3 className="text-xl font-bold text-red-400">{yt.name}</h3>
                        <p className="text-xs text-gray-400">{yt.species}</p>
                    </div>
                    <p className="text-gray-300 text-sm italic">{yt.description}</p>
                    <div className="bg-gray-900/30 p-2 rounded text-xs">
                        <StatRow label="Cảnh giới" value={yt.realm || 'Không rõ'} />
                        <StatRow label="Thái độ" value={yt.isHostile ? 'Thù địch' : 'Trung lập'} valueClassName={yt.isHostile ? 'text-red-400' : 'text-green-400'} />
                    </div>
                    
                    {yt.stats && (yt.stats.maxSinhLuc != null || yt.stats.sucTanCong != null) && (
                        <div className="bg-gray-900/40 p-3 rounded-lg">
                            <h4 className="font-semibold text-sm text-red-300 border-b border-gray-600 pb-1 mb-2">Chỉ số chiến đấu</h4>
                            <ul className="text-xs space-y-1">
                                {yt.stats.maxSinhLuc != null && <li><strong className="text-gray-400">Sinh Lực:</strong> {yt.stats.sinhLuc ?? '??'} / {yt.stats.maxSinhLuc}</li>}
                                {yt.stats.maxLinhLuc != null && yt.stats.maxLinhLuc > 0 && <li><strong className="text-gray-400">Linh Lực:</strong> {yt.stats.linhLuc ?? '??'} / {yt.stats.maxLinhLuc}</li>}
                                {yt.stats.sucTanCong != null && <li><strong className="text-gray-400">Sức Tấn Công:</strong> {yt.stats.sucTanCong}</li>}
                            </ul>
                        </div>
                    )}
                </div>
            )
            break;
        }
        default:
            content = <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(entity, null, 2)}</pre>
            break;
    }


    const isLoading = avatarGenerationState === 'generating' || avatarGenerationState === 'uploading';
    let loadingText = "Đang tải...";
    if (avatarGenerationState === 'generating') loadingText = "Đang tạo ảnh...";
    if (avatarGenerationState === 'uploading') loadingText = "Đang tải lên...";

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title}>
            <div className="text-gray-200">
                {content}
                
                {(type === 'npc' || type === 'yeuThu') && (
                    <div className="mt-6 pt-4 border-t border-gray-700 space-y-4">
                        <fieldset className="border border-indigo-700 p-3 rounded-md">
                            <legend className="text-sm font-semibold text-indigo-300 px-1">Tạo Ảnh Bằng AI</legend>
                            <div className="space-y-2 mt-1">
                                <InputField
                                    label="Mô tả ảnh (Prompt)"
                                    id="npc-avatar-prompt"
                                    value={aiAvatarPrompt}
                                    onChange={(e) => setAiAvatarPrompt(e.target.value)}
                                    textarea
                                    rows={4}
                                    disabled={isLoading}
                                />
                                <Button
                                    variant="primary"
                                    className="w-full bg-indigo-600 hover:bg-indigo-700"
                                    onClick={handleGenerateAvatar}
                                    isLoading={isLoading}
                                    loadingText={loadingText}
                                    disabled={!aiAvatarPrompt.trim() || isLoading}
                                >
                                    Tạo & Tải Lên Ảnh Mới
                                </Button>
                                {aiAvatarError && <p className="text-xs text-red-400 text-center">{aiAvatarError}</p>}
                            </div>
                        </fieldset>

                        <div className="text-center text-xs text-gray-500">hoặc</div>
                        
                        <label className={`w-full text-center cursor-pointer font-bold py-2 px-4 rounded text-sm ${isLoading ? 'bg-gray-600 text-gray-400 cursor-not-allowed' : 'bg-gray-600 hover:bg-gray-700 text-white'} block`}>
                            {isLoading ? 'Đang xử lý...' : VIETNAMESE.uploadNpcAvatarLabel}
                            <input 
                                type="file" 
                                ref={fileInputRef}
                                className="hidden" 
                                accept="image/*"
                                onChange={(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                        const reader = new FileReader();
                                        reader.onload = (ev) => {
                                            if (ev.target?.result) {
                                                onUpdateEntityAvatar(type as 'npc' | 'yeuThu', (entity as any).id, ev.target.result as string);
                                            }
                                        };
                                        reader.readAsDataURL(e.target.files[0]);
                                        if (fileInputRef.current) fileInputRef.current.value = "";
                                    }
                                }}
                                disabled={isLoading}
                            />
                        </label>
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default EntityDetailModal;
