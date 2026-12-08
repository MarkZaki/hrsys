import React from 'react';
import Stack from './LayoutStack';
import { Box, Typography } from '@mui/material';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, action }) => (
  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={2} sx={{ mb: 2 }}>
    <Box>
      <Typography component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: 0, m: -1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0 }}>{title}</Typography>
      <Typography color="text.secondary" variant="body2">{subtitle}</Typography>
    </Box>
    {action}
  </Stack>
);

export default PageHeader;
