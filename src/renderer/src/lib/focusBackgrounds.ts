export type FocusBackground = 'fern' | 'forest' | 'dusk'

export interface FocusBackgroundOption {
  id: FocusBackground
  label: string
  description: string
  backgroundImage: string
  swatch: string
}

export const FOCUS_BACKGROUNDS: Record<FocusBackground, FocusBackgroundOption> = {
  fern: {
    id: 'fern',
    label: '夜蕨',
    description: '参考图的深青蕨类氛围',
    backgroundImage:
      'radial-gradient(circle at 70% 18%, rgba(36,84,86,0.7), transparent 46%), radial-gradient(circle at 12% 85%, rgba(22,58,44,0.5), transparent 42%), linear-gradient(135deg, #111819 0%, #070a0a 70%)',
    swatch: '#245456',
  },
  forest: {
    id: 'forest',
    label: '深林',
    description: '偏暖的墨绿林地',
    backgroundImage:
      'radial-gradient(circle at 72% 20%, rgba(58,92,52,0.62), transparent 46%), radial-gradient(circle at 18% 82%, rgba(96,68,35,0.35), transparent 45%), linear-gradient(135deg, #131710 0%, #070907 72%)',
    swatch: '#4a6938',
  },
  dusk: {
    id: 'dusk',
    label: '暮蓝',
    description: '更安静的蓝紫夜色',
    backgroundImage:
      'radial-gradient(circle at 72% 18%, rgba(60,66,110,0.62), transparent 48%), radial-gradient(circle at 18% 84%, rgba(79,40,59,0.3), transparent 45%), linear-gradient(135deg, #11111a 0%, #07080b 72%)',
    swatch: '#3c426e',
  },
}

export function focusBackgroundOption(
  id: FocusBackground | undefined,
): FocusBackgroundOption {
  return FOCUS_BACKGROUNDS[id ?? 'fern'] ?? FOCUS_BACKGROUNDS.fern
}
