import React from 'react';
import MaterialStack, { type StackProps } from '@mui/material/Stack';
import type { SystemProps } from '@mui/system';

type LayoutProps = StackProps & SystemProps;

const LayoutStack = React.forwardRef<HTMLDivElement, LayoutProps>(function LayoutStack(props, ref) {
  const {
    sx,
    alignContent, alignItems, alignSelf,
    bottom, display, flex, flexBasis, flexDirection, flexGrow, flexShrink, flexWrap,
    gap, height, justifyContent, justifyItems, left, maxHeight, maxWidth, minHeight, minWidth,
    order, overflow, overflowX, overflowY, position, right, rowGap, columnGap, textAlign, top, width, zIndex,
    ...stackProps
  } = props;
  const layoutSx = {
    alignContent, alignItems, alignSelf, bottom, display, flex, flexBasis, flexDirection, flexGrow, flexShrink,
    flexWrap, gap, height, justifyContent, justifyItems, left, maxHeight, maxWidth, minHeight, minWidth,
    order, overflow, overflowX, overflowY, position, right, rowGap, columnGap, textAlign, top, width, zIndex,
  };
  return <MaterialStack {...stackProps} ref={ref} sx={[layoutSx, ...(Array.isArray(sx) ? sx : [sx])]} />;
});

export default LayoutStack;
