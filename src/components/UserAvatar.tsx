import React from 'react';
import { User } from 'lucide-react';

export async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Invalid image file'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const size = 220;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface UserAvatarProps {
  avatarUrl?: string;
  username?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatarUrl,
  username,
  size = 'md',
  className = '',
}) => {
  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-xs rounded-full'
      : size === 'sm'
      ? 'w-10 h-10 text-lg rounded-full'
      : size === 'lg'
      ? 'w-20 h-20 text-3xl rounded-2xl'
      : 'w-16 h-16 text-2xl rounded-2xl';

  const iconSize =
    size === 'xs' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-9 h-9' : 'w-8 h-8';

  // Only allow real uploaded / external photo URLs (legacy preset:* values fall back to clean initial monogram)
  if (
    avatarUrl &&
    (avatarUrl.startsWith('data:image/') ||
      avatarUrl.startsWith('https://') ||
      avatarUrl.startsWith('http://'))
  ) {
    return (
      <img
        src={avatarUrl}
        alt={username || 'User avatar'}
        className={`${sizeClass} shrink-0 object-cover bg-[#17161d] border border-[#e4e4e7]/30 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 bg-gradient-to-br from-[#1a1a21] to-[#0e0d0a] border border-[#e4e4e7]/35 flex items-center justify-center font-black text-[#ffffff] select-none ${className}`}
    >
      {username ? username.slice(0, 1).toUpperCase() : <User className={iconSize} />}
    </div>
  );
};
