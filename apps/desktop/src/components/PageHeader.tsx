import React from 'react';
import { Box, Stack, Typography } from '@mui/material';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, action }) => (
  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={2} sx={{ mb: 3 }}>
    <Box>
      <Typography variant="h4" sx={{ fontSize: { xs: 27, sm: 32 } }}>{title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.7 }}>{subtitle}</Typography>
    </Box>
    {action}
  </Stack>
);

export default PageHeader;
