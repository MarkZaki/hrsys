import React from 'react';
import { useTranslation } from 'react-i18next';
import AddRounded from '@mui/icons-material/AddRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Button, InputAdornment, Stack, TextField } from '@mui/material';
import SectionCard from './SectionCard';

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
    <SectionCard sx={{ mb: 2 }} contentSx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
    <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
      <TextField
        placeholder={t('searchPlaceholder', { item: item.toLowerCase() })}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        sx={{ maxWidth: { sm: 360 } }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" color="action" /></InputAdornment> } }}
      />
      {onCreate && <Button onClick={onCreate} variant="contained" startIcon={<AddRounded />} sx={{ alignSelf: { sm: 'center' }, px: 2.2 }}>{createLabel}</Button>}
    </Stack>
    </SectionCard>
  );
};

export default RecordToolbar;
