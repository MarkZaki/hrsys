import React from 'react';

interface Props { size?: number; className?: string }

const TickinLogo: React.FC<Props> = ({ size = 40, className }) => (
  <img src="/tickin-logo.svg" alt="" aria-hidden="true" className={className} width={size} height={size}
    style={{ display: 'block', width: size, height: size, flexShrink: 0 }} />
);

export default TickinLogo;
