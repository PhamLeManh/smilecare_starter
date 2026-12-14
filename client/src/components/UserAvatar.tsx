import React, { useState, useEffect } from 'react';

interface UserAvatarProps {
  name?: string | null;
  src?: string | null;
  size?: number;
  borderRadius?: string;
  fontSize?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  src,
  size = 38,
  borderRadius = '50%',
  fontSize = '0.9rem',
}) => {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const initial = (name || 'S').trim().split(/\s+/).slice(-1)[0]?.charAt(0).toUpperCase() || 'S';

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius,
        background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize,
        fontWeight: 700,
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {src && !broken ? (
        <img
          src={src}
          alt={name || 'Avatar'}
          onError={() => setBroken(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        initial
      )}
    </div>
  );
};
