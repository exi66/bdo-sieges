import { useTranslation } from 'react-i18next';
import { LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tip } from '@/components/tip';

function FollowButton({ following, onToggle }: { following: boolean; onToggle: () => void }) {
  const { t } = useTranslation();

  return (
    <Tip content={t('cloud.follow')} side="top">
      <Button
        size="icon-sm"
        variant={following ? 'default' : 'ghost'}
        aria-pressed={following}
        aria-label={t('cloud.follow')}
        onClick={onToggle}
      >
        <LocateFixed />
      </Button>
    </Tip>
  );
}

export { FollowButton };
