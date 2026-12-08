import React, { ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ArchiveOutlined from "@mui/icons-material/ArchiveOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import SearchOffOutlined from "@mui/icons-material/SearchOffOutlined";
import Stack from "./LayoutStack";
import {
  Box,
  CircularProgress,
  IconButton,
  Paper,

  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";

export interface Column<T> {
  key: string;
  label: string;
  minWidth?: number;
  render: (row: T) => ReactNode;
  searchValue?: (row: T) => string;
}

interface Props<T extends { id: string }> {
  rows: T[];
  columns: Column<T>[];
  loading: boolean;
  query: string;
  emptyLabel: string;
  onEdit?: (row: T) => void;
  onArchive?: (row: T) => void;
}

function RecordTable<T extends { id: string }>({
  rows,
  columns,
  loading,
  query,
  emptyLabel,
  onEdit,
  onArchive,
}: Props<T>) {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return rows;
    return rows.filter((row) =>
      columns.some((column) => {
        const value =
          column.searchValue?.(row) ??
          (typeof column.render(row) === "string"
            ? (column.render(row) as string)
            : "");
        return value.toLocaleLowerCase().includes(normalized);
      }),
    );
  }, [columns, query, rows]);
  const visibleRows = filtered.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage,
  );
  const hasActions = Boolean(onEdit || onArchive);
  const tableMinWidth = Math.max(960, columns.reduce((total, column) => total + (column.minWidth ?? 144), 0) + (hasActions ? 88 : 0));

  React.useEffect(() => setPage(0), [query, rows.length]);

  return (
    <Paper
      variant="outlined"
      sx={{ overflow: "hidden", borderColor: "divider", borderRadius: 3 }}
    >
      <TableContainer>
        <Table sx={{ minWidth: tableMinWidth, tableLayout: 'auto' }}>
          <TableHead>
            <TableRow sx={{ bgcolor: "action.hover" }}>
              {columns.map((column, columnIndex) => (
                <TableCell
                  key={column.key}
                  sx={{
                    color: "text.secondary",
                    fontWeight: 700,
                    fontSize: 12,
                    whiteSpace: "nowrap",
                    minWidth: column.minWidth,
                    ...(columnIndex === 0 ? { position: 'sticky', insetInlineStart: 0, zIndex: 2, bgcolor: 'action.hover' } : {}),
                  }}
                >
                  {column.label}
                </TableCell>
              ))}
              {hasActions && (
                <TableCell
                  align="right"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 700,
                    fontSize: 12,
                    position: 'sticky',
                    insetInlineEnd: 0,
                    zIndex: 3,
                    // Keep the pinned cell opaque so scrolling columns cannot
                    // show through its label at the initial scroll position.
                    bgcolor: 'background.paper',
                  }}
                >
                  {t("actions")}
                </TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + Number(hasActions)}
                  sx={{ height: 200 }}
                >
                  <Stack
                    alignItems="center"
                    justifyContent="center"
                    spacing={1.5}
                  >
                    <CircularProgress size={28} />
                    <Typography color="text.secondary" variant="body2">
                      {t("loading")}
                    </Typography>
                  </Stack>
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + Number(hasActions)}
                  sx={{ height: 230 }}
                >
                  <Stack
                    alignItems="center"
                    justifyContent="center"
                    textAlign="center"
                    sx={{ textAlign: "center" }}
                    spacing={1}
                  >
                    <Box
                      sx={{
                        display: "grid",
                        placeItems: "center",
                        width: 48,
                        height: 48,
                        borderRadius: 3,
                        bgcolor: "action.hover",
                        color: "text.secondary",
                        margin: "0 auto",
                      }}
                    >
                      <SearchOffOutlined />
                    </Box>
                    <Typography fontWeight={700}>
                      {query ? t("noMatches") : t("noResults")}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      {query
                        ? t("noMatchesHint")
                        : t("noResultsHint", {
                            item: emptyLabel.toLowerCase(),
                          })}
                    </Typography>
                  </Stack>
                </TableCell>
              </TableRow>
            ) : (
              visibleRows.map((row) => (
                <TableRow key={row.id} hover>
                    {columns.map((column, columnIndex) => (
                    <TableCell key={column.key} sx={{ minWidth: column.minWidth, ...(columnIndex === 0 ? { position: 'sticky', insetInlineStart: 0, zIndex: 1, bgcolor: 'background.paper' } : {}) }}>
                      {column.render(row)}
                    </TableCell>
                  ))}
                  {hasActions && (
                    <TableCell align="right" sx={{ whiteSpace: "nowrap", position: 'sticky', insetInlineEnd: 0, zIndex: 2, bgcolor: 'background.paper' }}>
                      {onEdit && (
                        <Tooltip title={t("edit")}>
                          <IconButton
                            size="small"
                            aria-label={t("edit")}
                            onClick={() => onEdit(row)}
                          >
                            <EditOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {onArchive && (
                        <Tooltip title={t("archive")}>
                          <IconButton
                            size="small"
                            color="error"
                            aria-label={t("archive")}
                            onClick={() => onArchive(row)}
                          >
                            <ArchiveOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {!loading && filtered.length > 0 && (
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
          labelRowsPerPage={t("rowsPerPage")}
          labelDisplayedRows={(pagination) => t("pagination", pagination)}
        />
      )}
    </Paper>
  );
}

export default RecordTable;
