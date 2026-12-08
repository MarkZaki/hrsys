import React from 'react';
import { Card, CardContent, Stack, Typography, Box, CircularProgress } from '@mui/material';
import { Link } from 'react-router-dom';

interface StatCardProps { label: string; value: number | string; detail: string; icon: React.ReactNode; tone?: string; href?: string; loading?: boolean; }
const StatCard: React.FC<StatCardProps> = ({ label, value, detail, icon, tone = 'primary', href, loading = false }) => {
  const content = <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
      <Box sx={{ minWidth: 0 }}><Typography variant="body2" color="text.secondary" noWrap>{label}</Typography><Typography variant="h4" sx={{ mt: 1, fontSize: 30, fontWeight: 750, fontFamily: 'monospace', fontVariantNumeric: 'tabular-nums' }}>{loading ? <CircularProgress size={22} /> : typeof value === 'number' ? value.toLocaleString() : value}</Typography><Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: .75 }}>{detail}</Typography></Box>
      <Box sx={{ width: 42, height: 42, borderRadius: '50%', display: 'grid', placeItems: 'center', color: `${tone}.main`, bgcolor: `${tone}.light`, '& svg': { color: `${tone}.main` } }}>{icon}</Box>
    </Stack>
  </CardContent>;
  const sx = { height: '100%', color: 'inherit', textDecoration: 'none', transition: 'transform var(--tickin-transition), border-color var(--tickin-transition)', '&:hover': { transform: 'translateY(-2px)', borderColor: 'primary.main' }, '&:focus-visible': { outline: 'none', boxShadow: 'var(--tickin-focus)' } };
  return href ? <Card component={Link} to={href} aria-label={`${label}: ${value}`} sx={sx}>{content}</Card> : <Card sx={sx}>{content}</Card>;
};
export default StatCard;
