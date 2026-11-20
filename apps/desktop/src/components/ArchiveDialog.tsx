import React from 'react';
import { useTranslation } from 'react-i18next';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  busy?: boolean;
}

const ArchiveDialog: React.FC<Props> = ({ open, onClose, onConfirm, busy = false }) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{t('archiveTitle')}</DialogTitle>
      <DialogContent><Typography color="text.secondary">{t('archiveMessage')}</Typography></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit" disabled={busy}>{t('keepRecord')}</Button>
        <Button onClick={onConfirm} color="error" variant="contained" startIcon={<ArchiveOutlined />} disabled={busy}>{busy ? t('saving') : t('confirmArchive')}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ArchiveDialog;
