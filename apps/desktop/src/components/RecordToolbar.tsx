import React from 'react';
import { useTranslation } from 'react-i18next';
import AddRounded from '@mui/icons-material/AddRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Button, InputAdornment, Stack, TextField } from '@mui/material';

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
    <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5} justifyContent="space-between" sx={{ mb: 2 }}>
      <TextField
        placeholder={t('searchPlaceholder', { item: item.toLowerCase() })}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        sx={{ maxWidth: { sm: 360 } }}
        InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" color="action" /></InputAdornment> }}
      />
      {onCreate && <Button onClick={onCreate} variant="contained" startIcon={<AddRounded />} sx={{ alignSelf: { sm: 'center' }, px: 2.2 }}>{createLabel}</Button>}
    </Stack>
  );
};

export default RecordToolbar;
