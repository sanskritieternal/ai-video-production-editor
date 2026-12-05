import { useModelPrefs } from '../../components/ModelPicker';
import { isModelOptionVisible } from '../../services/modelPrefs';
import type React from 'react';
import { type OutfitImageModel, OUTFIT_MODEL_OPTIONS, type AngleImageModel, ANGLE_MODEL_OPTIONS } from './outfitAngleModels';

export function EditModelSelect<T extends string>({ value, onChange, options, sameLabel, title, className }: {
    value: T;
    onChange: (model: T) => void;
    options: Array<{ id: T; label: string; group: 'Cloud' | 'Local' | '' }>;
    sameLabel: string;
    title: string;
    className?: string;
}) {
    useModelPrefs();
    return (
        <select
            value={value}
            onChange={(e) => onChange(e.target.value as T)}
            className={className || 'bg-card text-fg text-xs px-2 py-1.5 rounded border border-line max-w-[15rem]'}
            title={title}
        >
            <option value="same">{sameLabel}</option>
            {(['Cloud', 'Local'] as const).map((group) => (
                <optgroup key={group} label={group === 'Local' ? 'Local (download in Local AI)' : 'Cloud'}>
                    {options.filter((option) => option.group === group && isModelOptionVisible(option.id, 'project-hub', value)).map((option) => (
                        <option key={option.id} value={option.id}>{option.label}</option>
                    ))}
                </optgroup>
            ))}
        </select>
    );
}

export const OutfitModelSelect: React.FC<{
    value: OutfitImageModel;
    onChange: (model: OutfitImageModel) => void;
    sameLabel: string;
    className?: string;
}> = (props) => <EditModelSelect {...props} options={OUTFIT_MODEL_OPTIONS} title="Model used for outfits and garment pieces" />;

export const AngleModelSelect: React.FC<{
    value: AngleImageModel;
    onChange: (model: AngleImageModel) => void;
    sameLabel: string;
    className?: string;
}> = (props) => <EditModelSelect {...props} options={ANGLE_MODEL_OPTIONS} title="Model used for angles and coverage" />;
