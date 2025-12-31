import React, { useState } from 'react';
import { WorldSettings, StartingItem, Item } from '../../../../types';
import * as GameTemplates from '../../../../templates';
import { VIETNAMESE, STAT_POINT_VALUES, SPECIAL_EFFECT_KEYWORDS } from '../../../../constants';
import { calculateItemValue } from '../../../../utils/statsCalculationUtils';
import InputField from '../../../ui/InputField';
import Button from '../../../ui/Button';

interface ItemsSectionProps {
    settings: WorldSettings;
    handleStartingItemChange: (index: number, field: any, value: any) => void;
    addStartingItem: () => void;
    removeStartingItem: (index: number) => void;
}

const EquipmentEffectEditor: React.FC<{
    item: StartingItem;
    itemIndex: number;
    handleStartingItemChange: (index: number, field: any, value: any) => void;
}> = ({ item, itemIndex, handleStartingItemChange }) => {
    const [newStatBonus, setNewStatBonus] = useState({ stat: 'sucTanCong', value: '' });
    const [newEffect, setNewEffect] = useState({ type: 'hút máu', value: '', unit: '%', customText: '' });
    const [isCustomEffect, setIsCustomEffect] = useState(false);

    const statBonusOptions = Object.keys(STAT_POINT_VALUES);
    const effectOptions = Object.keys(SPECIAL_EFFECT_KEYWORDS);

    const handleAddStatBonus = () => {
        if (!newStatBonus.value || isNaN(Number(newStatBonus.value))) return;
        const currentBonuses = item.equipmentDetails?.statBonuses || {};
        const updatedBonuses = {
            ...currentBonuses,
            [newStatBonus.stat]: Number(newStatBonus.value)
        };
        handleStartingItemChange(itemIndex, 'equipmentDetails.statBonuses', updatedBonuses);
        setNewStatBonus({ stat: 'sucTanCong', value: '' });
    };

    const handleRemoveStatBonus = (statToRemove: string) => {
        const currentBonuses = { ...item.equipmentDetails?.statBonuses };
        delete (currentBonuses as any)[statToRemove];
        handleStartingItemChange(itemIndex, 'equipmentDetails.statBonuses', currentBonuses);
    };

    const handleAddEffect = () => {
        let effectString = '';
        if (isCustomEffect) {
            effectString = newEffect.customText.trim();
        } else {
            effectString = `${newEffect.type} ${newEffect.value}${newEffect.unit}`;
        }
        if (!effectString) return;

        const currentEffects = item.equipmentDetails?.uniqueEffects || [];
        const updatedEffects = [...currentEffects, effectString];
        handleStartingItemChange(itemIndex, 'equipmentDetails.uniqueEffects', updatedEffects);
        setNewEffect({ type: 'hút máu', value: '', unit: '%', customText: '' });
        setIsCustomEffect(false);
    };

    const handleRemoveEffect = (effectIndex: number) => {
        const currentEffects = [...(item.equipmentDetails?.uniqueEffects || [])];
        currentEffects.splice(effectIndex, 1);
        handleStartingItemChange(itemIndex, 'equipmentDetails.uniqueEffects', currentEffects);
    };

    return (
        <div className="space-y-4 mt-2 p-3 border border-gray-600 rounded-md bg-gray-800/50">
            {/* Stat Bonuses Editor */}
            <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2">Chỉ Số Cộng Thêm</h4>
                <div className="space-y-2 mb-2">
                    {item.equipmentDetails?.statBonuses && Object.entries(item.equipmentDetails.statBonuses).map(([stat, value]) => (
                        <div key={stat} className="flex items-center justify-between bg-gray-700/50 p-1.5 rounded-md text-xs">
                            {/* @FIX: Cast value to Number before comparison to resolve type error. */}
                            <span>{stat}: <span className="font-bold text-green-400">{Number(value) > 0 ? `+${value}` : value}</span></span>
                            <Button size="sm" variant="danger" className="!p-1 !text-xs" onClick={() => handleRemoveStatBonus(stat)}>Xóa</Button>
                        </div>
                    ))}
                </div>
                <div className="flex gap-2 items-end p-2 border-t border-gray-700/50">
                    <InputField label="" id={`new-stat-type-${itemIndex}`} type="select" options={statBonusOptions} value={newStatBonus.stat} onChange={e => setNewStatBonus(prev => ({ ...prev, stat: e.target.value }))} className="!mb-0 flex-grow" />
                    <InputField label="" id={`new-stat-value-${itemIndex}`} type="number" value={newStatBonus.value} onChange={e => setNewStatBonus(prev => ({ ...prev, value: e.target.value }))} placeholder="Giá trị" className="!mb-0 w-24" />
                    <Button size="sm" variant="secondary" onClick={handleAddStatBonus} className="h-9">+ Thêm</Button>
                </div>
            </div>

            {/* Unique Effects Editor */}
            <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2">Hiệu Ứng Đặc Biệt</h4>
                <div className="space-y-2 mb-2">
                    {(item.equipmentDetails?.uniqueEffects