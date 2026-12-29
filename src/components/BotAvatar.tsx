import React, { useEffect, useState } from 'react';
import { BotProfile } from '../types/chess';

interface BotAvatarProps {
  bot: BotProfile;
  size?: 'sm' | 'md' | 'lg';
}

export const BotAvatar: React.FC<BotAvatarProps> = ({ bot, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [bot.avatarUrl]);

  const dims =
    size === 'lg'
      ? 'w-16 h-16 text-xl'
      : size === 'sm'
      ? 'w-9 h-9 text-sm'
      : 'w-11 h-11 text-base';

  if (bot.avatarUrl && !imgError) {
    return (
      <img
        src={bot.avatarUrl}
        alt={bot.nameEn}
        loading="lazy"
        onError={() => setImgError(true)}
        className={`${dims} rounded-md object-cover object-top shrink-0 bg-[#0d0d12] border border-white/10`}
      />
    );
  }

  return (
    <div
      style={{
        backgroundColor: '#09090d',
        borderColor: `${bot.accentHex}66`,
        color: bot.accentHex,
      }}
      className={`${dims} rounded-md border flex items-center justify-center font-extrabold shrink-0`}
    >
      {bot.initials}
    </div>
  );
};
