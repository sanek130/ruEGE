import { useState } from 'react';
import type { User } from '../lib/types';
import { cn } from '../lib/utils';

const roles = new Set(['student', 'teacher', 'admin']);

export function Avatar({ user, size = 32 }: { user: User | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const name = (user?.name || user?.email || 'Гость').trim();
  const role = user && roles.has(user.role) ? user.role : 'guest';
  if (failed) {
    return <span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
  }
  return (
    <span className={cn('workspace-avatar')} aria-hidden="true">
      <img
        src={`/avatars/${role}.png`}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
      />
    </span>
  );
}
