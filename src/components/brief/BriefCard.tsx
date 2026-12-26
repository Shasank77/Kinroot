import { AppText, Card, CardTitle, Disclosure } from '@/components/ui';
import type { Brief } from '@/domain/brief';

import { BriefLines } from './BriefLines';

/** The brief for another day or a whole week, picked under the greeting. */
export function BriefCard({ title, brief }: { title: string; brief: Brief | undefined }) {
  return (
    <Card>
      <AppText variant="caption" muted>
        {title}
      </AppText>
      {brief ? <CardTitle>{brief.headline}</CardTitle> : <AppText muted>Getting the brief ready…</AppText>}
      {brief?.sections.length ? (
        <Disclosure label="Full brief">
          <BriefLines brief={brief} />
        </Disclosure>
      ) : null}
    </Card>
  );
}
