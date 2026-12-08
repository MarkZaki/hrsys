import React from 'react';
import { useTranslation } from 'react-i18next';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Box, Button, InputAdornment, TextField } from '@mui/material';

interface Props {
  item: string;
  createLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  onCreate?: () => void;
}

const RecordToolbar: React.FC<Props> = ({ item, createLabel, query, onQueryChange, onCreate }) => {
  const { t } = useTranslation();
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(240px, 360px) 1fr auto' }, alignItems: 'center', gap: 1.5, width: '100%', mb: 2 }}>
      <TextField
        placeholder={t('searchPlaceholder', { item: item.toLowerCase() })}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        sx={{ maxWidth: { sm: 360 }, gridColumn: 1 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" color="action" /></InputAdornment> } }}
      />
      {onCreate && <Button onClick={onCreate} variant="contained" startIcon={<AddOutlined />} sx={{ gridColumn: { sm: 3 }, justifySelf: { sm: 'end' }, px: 2.2 }}>{createLabel}</Button>}
    </Box>
  );
};

export default RecordToolbar;
