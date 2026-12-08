export const designTokens = {
  light: {
    primary: '#5B5BF0', primaryContrast: '#FFFFFF', page: '#F4F2FB', surface: '#FFFFFF',
    sidebar: '#FFFFFF', border: '#E6E3F2', text: '#1B1B2F', muted: '#6B6B85',
    success: '#16834A', warning: '#B85C00', danger: '#C23D4B', info: '#3574C4',
    neutral: '#737383', teal: '#167D8D', shadow: '0 8px 24px rgb(40 35 80 / 5%)',
  },
  dark: {
    primary: '#7777FF', primaryContrast: '#FFFFFF', page: '#0E0E16', surface: '#16161F',
    sidebar: '#12121B', border: '#26263A', text: '#F2F2F7', muted: '#A1A1B7',
    success: '#55D68B', warning: '#FFB15C', danger: '#FF7C88', info: '#79B7FF',
    neutral: '#A1A1B7', teal: '#5ED6E5', shadow: 'none',
  },
} as const;

export const layoutTokens = {
  sidebar: '248px', sidebarCollapsed: '76px', header: '64px', contentMax: '1600px',
  radiusSm: '8px', radiusMd: '12px', radiusLg: '16px', radiusPill: '999px',
  space1: '4px', space2: '8px', space3: '12px', space4: '16px', space5: '20px', space6: '24px',
  space7: '28px', space8: '32px', controlHeight: '40px', compactActionHeight: '32px', tableRowHeight: '52px', tableHeadHeight: '42px',
  focus: '0 0 0 3px rgb(91 91 240 / 28%)', transition: '160ms ease',
} as const;
