import React from 'react';
import { Box, Stack, Typography } from '@mui/material';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, action }) => (
  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3, minWidth: 0, justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="h4" sx={{ fontSize: { xs: 27, sm: 32 } }}>{title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.7 }}>{subtitle}</Typography>
    </Box>
    {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
  </Stack>
);

export default PageHeader;
