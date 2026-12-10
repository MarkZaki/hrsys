import React from 'react';
import { Card, CardContent, CardProps, SxProps, Theme } from '@mui/material';

interface SectionCardProps extends Omit<CardProps, 'children'> {
  children: React.ReactNode;
  contentSx?: SxProps<Theme>;
}

const SectionCard: React.FC<SectionCardProps> = ({ children, contentSx, sx, ...props }) => (
  <Card variant="outlined" sx={[{ overflow: 'hidden' }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} {...props}>
    <CardContent sx={[{ p: { xs: 2, sm: 3 }, '&:last-child': { pb: { xs: 2, sm: 3 } } }, ...(Array.isArray(contentSx) ? contentSx : contentSx ? [contentSx] : [])]}>
      {children}
    </CardContent>
  </Card>
);

export default SectionCard;
