/**
 * Plan 96 stage 5 (pipeline pages, agent B): setup chips that open the folded drawer under them.
 * Wraps SetupChips from the calm parts; a click on a chip opens the drawer, so no setting is more than one click away.
 */
import React, { useRef } from 'react';
import { SetupChips, type SetupChip } from '../../components/calm/CalmParts';
import './pipelineB.css';

export const PipelineSetup: React.FC<{
  chips: SetupChip[];
  drawerTitle?: string;
  drawerSummary?: string;
  children?: React.ReactNode;
}> = ({ chips, drawerTitle, drawerSummary, children }) => {
  const host = useRef<HTMLDivElement>(null);
  const openDrawer = () => {
    const drawer = host.current?.querySelector('details.ck-setup__drawer') as HTMLDetailsElement | null;
    if (drawer) drawer.open = !drawer.open;
  };
  return (
    <div ref={host}>
      <SetupChips chips={chips} onChip={openDrawer} drawerTitle={drawerTitle} drawerSummary={drawerSummary}>{children}</SetupChips>
    </div>
  );
};

export default PipelineSetup;
